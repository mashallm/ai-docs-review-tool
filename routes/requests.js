const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();

const REQUESTS_FILE  = path.join(__dirname, '../data/requests.json');
const CHANGELOG_FILE = path.join(__dirname, '../data/change-log.json');

function isAdmin(user) {
  return user && Array.isArray(user.roles) && user.roles.includes('Admin');
}

function isDocOwner(user) {
  return user && Array.isArray(user.roles) && user.roles.includes('Document Owner');
}

function readRequests() {
  return JSON.parse(fs.readFileSync(REQUESTS_FILE, 'utf8'));
}

function writeRequests(requests) {
  fs.writeFileSync(REQUESTS_FILE, JSON.stringify(requests, null, 2));
}

function appendChangeLog(entry) {
  const log = JSON.parse(fs.readFileSync(CHANGELOG_FILE, 'utf8'));
  log.push(entry);
  fs.writeFileSync(CHANGELOG_FILE, JSON.stringify(log, null, 2));
}

function recalcStatus(request) {
  const decisions = Object.values(request.reviewDecisions);

  if (decisions.some(d => d.decision === 'Rejected')) {
    request.status = 'Rejected';
  } else if (decisions.some(d => d.decision === 'Changes Needed')) {
    request.status = 'Changes Needed';
  } else {
    const approvals = decisions.filter(d => d.decision === 'Approved').length;
    if (approvals >= 2) {
      request.status = 'Approved';
    } else {
      request.status = 'Pending Review';
    }
  }
}

router.get('/api/me', (req, res) => {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }
  res.json(req.session.user);
});

router.get('/my-requests', (req, res) => {
  res.sendFile(path.join(__dirname, '../views/my-requests.html'));
});

router.get('/reviewer-dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '../views/reviewer-dashboard.html'));
});

router.get('/documents', (req, res) => {
  res.sendFile(path.join(__dirname, '../views/documents.html'));
});

router.get('/api/documents', (req, res) => {
  const docs = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/documents.json'), 'utf8'));
  res.json(docs);
});

router.get('/request/:id', (req, res) => {
  res.sendFile(path.join(__dirname, '../views/request-detail.html'));
});

router.get('/api/requests', (req, res) => {
  const requests = readRequests();
  const { requester, reviewer } = req.query;
  if (requester) {
    return res.json(requests.filter(r => r.requester === requester));
  }
  if (reviewer) {
    return res.json(requests.filter(r => r.reviewers.includes(reviewer)));
  }
  res.json(requests);
});

router.get('/api/requests/:id', (req, res) => {
  const request = readRequests().find(r => r.id === req.params.id);
  if (!request) return res.status(404).json({ error: 'Request not found.' });
  res.json(request);
});

router.post('/api/requests/:id/decision', (req, res) => {
  const { decision, comment } = req.body;
  const reviewer = req.session.user?.name;

  if (!reviewer) return res.status(401).json({ error: 'Not authenticated.' });
  if (!decision) return res.status(400).json({ error: 'decision is required.' });

  const allowed = ['Approved', 'Changes Needed', 'Rejected'];
  if (!allowed.includes(decision)) {
    return res.status(400).json({ error: `decision must be one of: ${allowed.join(', ')}` });
  }

  const requests = readRequests();
  const idx = requests.findIndex(r => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Request not found.' });

  const request = requests[idx];

  if (request.requester === reviewer) {
    return res.status(403).json({ error: 'Requester cannot review their own request.' });
  }

  if (!request.reviewers.includes(reviewer)) {
    return res.status(403).json({ error: 'You are not an assigned reviewer for this request.' });
  }

  if (['Approved', 'Rejected'].includes(request.status)) {
    return res.status(409).json({ error: `Cannot submit a decision — request is already ${request.status}.` });
  }

  request.reviewDecisions[reviewer] = {
    decision,
    comment: comment || '',
    decidedAt: new Date().toISOString()
  };

  recalcStatus(request);

  if (!request.timeline) request.timeline = [];
  request.timeline.push({
    event: `${reviewer} — ${decision}`,
    detail: comment || '',
    at: new Date().toISOString()
  });

  requests[idx] = request;
  writeRequests(requests);
  res.json({ success: true, status: request.status, request });
});

router.post('/api/requests/:id/apply', (req, res) => {
  const sessionUser = req.session.user;
  const appliedBy   = sessionUser?.name;

  if (!appliedBy) return res.status(401).json({ error: 'Not authenticated.' });

  if (!isAdmin(sessionUser) && !isDocOwner(sessionUser)) {
    return res.status(403).json({ error: 'Only Admins or Document Owners can apply changes.' });
  }

  const requests = readRequests();
  const idx = requests.findIndex(r => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Request not found.' });

  const request = requests[idx];

  if (request.status !== 'Approved') {
    return res.status(409).json({ error: 'Request must be Approved before applying.' });
  }

  if (request.appliedAt) {
    return res.status(409).json({ error: 'Change has already been applied.' });
  }

  const appliedAt = new Date().toISOString();
  request.appliedAt = appliedAt;
  request.appliedBy = appliedBy;
  request.status = 'Applied';

  if (!request.timeline) request.timeline = [];
  request.timeline.push({
    event: `Applied by ${appliedBy}`,
    detail: 'Approved change marked as applied to the document.',
    at: appliedAt
  });

  requests[idx] = request;
  writeRequests(requests);

  const approvers = Object.entries(request.reviewDecisions || {})
    .filter(([, d]) => d.decision === 'Approved')
    .map(([name]) => name);

  const log = JSON.parse(fs.readFileSync(CHANGELOG_FILE, 'utf8'));
  const nextId = `CL-${String(log.length + 1).padStart(3, '0')}`;

  appendChangeLog({
    id: nextId,
    requestId: request.id,
    document: request.document,
    folder: request.folder,
    summary: request.summary || request.description,
    requestedBy: request.requester,
    approvedBy: approvers,
    appliedBy,
    appliedAt
  });

  res.json({ success: true, request });
});

router.get('/admin', (req, res) => {
  if (!isAdmin(req.session.user)) {
    return res.status(403).sendFile(path.join(__dirname, '../views/access-denied.html'));
  }
  res.sendFile(path.join(__dirname, '../views/admin.html'));
});

router.get('/api/admin/status', (req, res) => {
  const keySet = !!(process.env.ANTHROPIC_API_KEY &&
    process.env.ANTHROPIC_API_KEY.trim() !== '' &&
    process.env.ANTHROPIC_API_KEY !== 'your_api_key_here');
  res.json({ keyConfigured: keySet });
});

router.post('/api/admin/folders', (req, res) => {
  if (!isAdmin(req.session.user)) return res.status(403).json({ error: 'Admin only.' });
  const { name } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Folder name is required.' });

  const FOLDERS_FILE = path.join(__dirname, '../data/folders.json');
  const folders = JSON.parse(fs.readFileSync(FOLDERS_FILE, 'utf8'));
  const trimmed = name.trim();
  if (folders[trimmed]) return res.status(409).json({ error: 'Folder already exists.' });

  folders[trimmed] = [];
  fs.writeFileSync(FOLDERS_FILE, JSON.stringify(folders, null, 2));
  res.json({ success: true, folders });
});

router.get('/api/admin/team', (req, res) => {
  if (!isAdmin(req.session.user)) return res.status(403).json({ error: 'Admin only.' });
  const TEAM_FILE = path.join(__dirname, '../data/team.json');
  const team = JSON.parse(fs.readFileSync(TEAM_FILE, 'utf8'));
  res.json(team);
});

router.post('/api/admin/team/:email/roles', (req, res) => {
  if (!isAdmin(req.session.user)) return res.status(403).json({ error: 'Admin only.' });
  const TEAM_FILE = path.join(__dirname, '../data/team.json');
  const { roles } = req.body;
  if (!Array.isArray(roles) || roles.length === 0) {
    return res.status(400).json({ error: 'roles must be a non-empty array.' });
  }
  const team   = JSON.parse(fs.readFileSync(TEAM_FILE, 'utf8'));
  const member = team.find(m => m.email === req.params.email);
  if (!member) return res.status(404).json({ error: 'User not found.' });
  member.roles = roles;
  fs.writeFileSync(TEAM_FILE, JSON.stringify(team, null, 2));

  if (req.session.user?.email === req.params.email) {
    req.session.user.roles = roles;
  }

  res.json({ success: true, member });
});

router.post('/api/admin/api-key', (req, res) => {
  if (!isAdmin(req.session.user)) return res.status(403).json({ error: 'Admin only.' });
  const { key } = req.body;
  if (!key || !key.trim()) return res.status(400).json({ error: 'API key cannot be empty.' });

  const ENV_FILE = path.join(__dirname, '../.env');
  let content = '';
  try { content = fs.readFileSync(ENV_FILE, 'utf8'); } catch { /* .env may not exist yet */ }

  const trimmedKey = key.trim();

  if (content.match(/^ANTHROPIC_API_KEY=.*/m)) {
    content = content.replace(/^ANTHROPIC_API_KEY=.*/m, `ANTHROPIC_API_KEY=${trimmedKey}`);
  } else {
    content = content.trimEnd() + (content ? '\n' : '') + `ANTHROPIC_API_KEY=${trimmedKey}\n`;
  }

  fs.writeFileSync(ENV_FILE, content);
  process.env.ANTHROPIC_API_KEY = trimmedKey;
  res.json({ success: true });
});

router.get('/change-log', (req, res) => {
  res.sendFile(path.join(__dirname, '../views/change-log.html'));
});

router.get('/api/change-log', (req, res) => {
  const log = JSON.parse(fs.readFileSync(CHANGELOG_FILE, 'utf8'));
  res.json(log);
});

module.exports = router;
