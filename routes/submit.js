const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();

const REQUESTS_FILE = path.join(__dirname, '../data/requests.json');

function getFolders() {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '../data/folders.json'), 'utf8'));
}

function getTeam() {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '../data/team.json'), 'utf8'));
}

router.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../views/submit.html'));
});

router.get('/data/folders', (req, res) => {
  res.json(getFolders());
});

router.get('/data/team', (req, res) => {
  res.json(getTeam());
});

router.post('/submit', (req, res) => {
  const { folder, document, description, suggestedUpdate, summary, risks, originalSection, reviewers, wasManuallyEdited, revisionCount } = req.body;

  const requester = req.session.user?.name;
  if (!requester) return res.status(401).json({ error: 'Not authenticated.' });

  if (!folder || !document || !description) {
    return res.status(400).json({ error: 'Missing required fields.' });
  }

  const reviewerList = Array.isArray(reviewers) ? reviewers : [reviewers].filter(Boolean);

  if (reviewerList.length < 2) {
    return res.status(400).json({ error: 'At least 2 reviewers are required.' });
  }

  if (reviewerList.includes(requester)) {
    return res.status(400).json({ error: 'Requester cannot be a reviewer.' });
  }

  const uniqueReviewers = new Set(reviewerList);
  if (uniqueReviewers.size !== reviewerList.length) {
    return res.status(400).json({ error: 'Duplicate reviewers are not allowed.' });
  }

  const requests = JSON.parse(fs.readFileSync(REQUESTS_FILE, 'utf8'));

  const newRequest = {
    id: `REQ-${Date.now()}`,
    title: `[${folder}] Update ${document}`,
    requester,
    folder,
    document,
    description,
    suggestedUpdate: suggestedUpdate || '',
    summary: summary || '',
    risks: risks || '',
    originalSection: originalSection || '',
    wasManuallyEdited: wasManuallyEdited === 'true',
    revisionCount: parseInt(revisionCount, 10) || 0,
    reviewers: reviewerList,
    status: 'Pending',
    reviewDecisions: {},
    submittedAt: new Date().toISOString(),
    appliedAt: null
  };

  requests.push(newRequest);
  fs.writeFileSync(REQUESTS_FILE, JSON.stringify(requests, null, 2));

  res.json({ success: true, requestId: newRequest.id });
});

module.exports = router;
