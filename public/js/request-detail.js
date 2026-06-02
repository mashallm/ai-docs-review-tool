function userCanApply(user) {
  if (!user || !Array.isArray(user.roles)) return false;
  return user.roles.includes('Admin') || user.roles.includes('Document Owner');
}

const STATUS_META = {
  'Pending':        { label: 'Pending Review', cls: 'badge-pending'  },
  'Pending Review': { label: 'Pending Review', cls: 'badge-pending'  },
  'Changes Needed': { label: 'Changes Needed', cls: 'badge-changes'  },
  'Approved':       { label: 'Approved',        cls: 'badge-approved' },
  'Rejected':       { label: 'Rejected',        cls: 'badge-rejected' },
  'Draft':          { label: 'Draft',           cls: 'badge-draft'    },
  'Applied':        { label: 'Applied',         cls: 'badge-approved' },
};

const DECISION_META = {
  'Approved':       { cls: 'approved', icon: '✓' },
  'Changes Needed': { cls: 'changes',  icon: '↻' },
  'Rejected':       { cls: 'rejected', icon: '✗' },
  'Pending':        { cls: 'pending',  icon: '…' },
};

let currentRequest = null;
let currentUser = null;
const requestId = window.location.pathname.split('/').pop();

function esc(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function initials(name) {
  return name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);
}

function badge(status) {
  const meta = STATUS_META[status] || { label: status, cls: 'badge-draft' };
  return `<span class="badge ${meta.cls}">${meta.label}</span>`;
}

function showToast(msg, type = 'error') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `show ${type}`;
  setTimeout(() => { t.className = ''; }, 4500);
}

function renderDiff(text) {
  if (!text) return '<em style="color:var(--muted)">Not generated.</em>';
  return text.split('\n').map(line => {
    const safe = esc(line);
    if (line.startsWith('+')) return `<span class="diff-add">${safe}</span>`;
    if (line.startsWith('-')) return `<span class="diff-remove">${safe}</span>`;
    return safe;
  }).join('\n');
}

function renderMeta(req) {
  document.getElementById('metaGrid').innerHTML = `
    <div class="meta-item">
      <div class="meta-label">Submitted By</div>
      <div class="meta-value">${esc(req.requester)}</div>
    </div>
    <div class="meta-item">
      <div class="meta-label">Date Submitted</div>
      <div class="meta-value">${fmtDate(req.submittedAt)}</div>
    </div>
    <div class="meta-item">
      <div class="meta-label">Folder</div>
      <div class="meta-value">${esc(req.folder)}</div>
    </div>
    <div class="meta-item">
      <div class="meta-label">Document</div>
      <div class="meta-value">${esc(req.document)}</div>
    </div>
    <div class="meta-item">
      <div class="meta-label">Request ID</div>
      <div class="meta-value" style="font-size:0.8rem;color:var(--muted);">${esc(req.id)}</div>
    </div>
    ${req.appliedAt ? `
    <div class="meta-item">
      <div class="meta-label">Applied At</div>
      <div class="meta-value">${fmtDate(req.appliedAt)}</div>
    </div>` : ''}
  `;
}

function renderTimeline(req) {
  const events = [];
  events.push({ event: `Submitted by ${req.requester}`, detail: '', at: req.submittedAt, cls: '' });

  if (req.suggestedUpdate) {
    events.push({ event: 'Claude AI preview generated', detail: 'Suggested update, summary, and risks attached.', at: req.submittedAt, cls: '' });
  }

  const storedTimeline = req.timeline || [];
  const decisionEvents = storedTimeline.filter(e =>
    e.event.includes('Approved') || e.event.includes('Changes Needed') || e.event.includes('Rejected') || e.event.includes('Applied')
  );

  if (decisionEvents.length > 0) {
    decisionEvents.forEach(te => {
      const lower = te.event.toLowerCase();
      let cls = '';
      if (lower.includes('approved')) cls = 'event-approved';
      else if (lower.includes('rejected')) cls = 'event-rejected';
      else if (lower.includes('changes')) cls = 'event-changes';
      events.push({ event: te.event, detail: te.detail, at: te.at, cls });
    });
  } else {
    Object.entries(req.reviewDecisions || {}).forEach(([reviewer, d]) => {
      let cls = '';
      if (d.decision === 'Approved') cls = 'event-approved';
      else if (d.decision === 'Rejected') cls = 'event-rejected';
      else if (d.decision === 'Changes Needed') cls = 'event-changes';
      events.push({ event: `${reviewer} — ${d.decision}`, detail: d.comment || '', at: d.decidedAt, cls });
    });
  }

  if (req.appliedAt) {
    events.push({ event: `Applied by ${req.appliedBy || 'Admin'}`, detail: 'Change marked as applied to the document.', at: req.appliedAt, cls: 'event-approved' });
  }

  events.sort((a, b) => new Date(a.at) - new Date(b.at));

  document.getElementById('timeline').innerHTML = events.map(e => `
    <div class="timeline-item ${esc(e.cls)}">
      <div class="timeline-event">${esc(e.event)}</div>
      ${e.detail ? `<div class="timeline-detail">${esc(e.detail)}</div>` : ''}
      <div class="timeline-time">${fmtDate(e.at)}</div>
    </div>
  `).join('');
}

function renderReviewerCards(req) {
  const cards = req.reviewers.map(reviewer => {
    const d = (req.reviewDecisions || {})[reviewer];
    const decided = !!d;
    const decision = decided ? d.decision : 'Pending';
    const meta = DECISION_META[decision] || DECISION_META['Pending'];

    return `
      <div class="reviewer-card ${decided ? 'decided' : ''}">
        <div class="avatar ${meta.cls}">${esc(initials(reviewer))}</div>
        <div class="reviewer-info">
          <div class="reviewer-name">${esc(reviewer)}</div>
          ${badge(decision)}
          ${decided && d.comment ? `<div class="reviewer-comment">"${esc(d.comment)}"</div>` : ''}
          ${decided ? `<div class="reviewer-time">${fmtDate(d.decidedAt)}</div>` : ''}
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('reviewerCards').innerHTML = cards;
}

function renderStatusBanner(req) {
  const banner = document.getElementById('statusBanner');
  const banners = {
    'Approved': { cls: 'banner-approved', icon: '✓', title: 'Request Approved', text: 'All required reviewers have approved this request. An Admin or Document Owner can now apply the change.' },
    'Rejected': { cls: 'banner-rejected', icon: '✗', title: 'Request Rejected', text: 'This request was rejected by a reviewer. The requester should submit a new request addressing the feedback.' },
    'Changes Needed': { cls: 'banner-changes', icon: '↻', title: 'Changes Requested', text: 'A reviewer has requested changes. Review the comments below and submit a revised request if needed.' },
    'Applied': { cls: 'banner-applied', icon: '✔', title: 'Change Applied', text: `This approved change was applied to the document on ${fmtDate(req.appliedAt)}.` }
  };
  const b = banners[req.status];
  if (!b) { banner.style.display = 'none'; return; }
  banner.innerHTML = `
    <div class="status-banner ${b.cls}">
      <span class="banner-icon">${b.icon}</span>
      <div><strong>${b.title}</strong>${b.text}</div>
    </div>
  `;
  banner.style.display = 'block';
}

function renderActionPanel(req, user) {
  const panel = document.getElementById('actionPanel');
  if (!user) { panel.style.display = 'none'; return; }
  const userName = user.name || user;
  const isReviewer     = req.reviewers.includes(userName);
  const isRequester    = req.requester === userName;
  const alreadyDecided = !!(req.reviewDecisions || {})[userName];
  const isClosed       = ['Approved', 'Rejected', 'Applied'].includes(req.status);
  panel.style.display = (isReviewer && !isRequester && !alreadyDecided && !isClosed) ? 'block' : 'none';
}

function renderApplyPanel(req, user) {
  const panel = document.getElementById('applyPanel');
  panel.style.display = (userCanApply(user) && req.status === 'Approved' && !req.appliedAt) ? 'block' : 'none';
}

function renderProposedPreview(req, sharePointUrl) {
  const container = document.getElementById('proposedPreviewContent');
  const hasClaude = req.suggestedUpdate || req.summary || req.risks;

  if (!hasClaude) {
    container.innerHTML = `
      <div class="no-preview-notice">
        <span class="npi-icon">&#128196;</span>
        <span>Claude preview not available — add your <code>ANTHROPIC_API_KEY</code> in Admin Settings to enable AI-generated previews. Reviewers will see only the raw change description.</span>
      </div>`;
    return;
  }

  const originalText = req.originalSection || req.description || '—';
  const proposedText = req.suggestedUpdate || '—';

  const spLink = sharePointUrl
    ? `<a href="${esc(sharePointUrl)}" target="_blank" rel="noopener" class="pane-ext-link">&#x2197; View original document</a>`
    : `<span class="pane-ext-link" style="opacity:0.4;cursor:default;">&#x2197; Document link unavailable</span>`;

  container.innerHTML = `
    <p style="font-size:0.85rem;color:var(--muted);margin-bottom:1rem;">
      Compare the original section against Claude's proposed update.
      <span style="background:#D4EDDA;color:#155724;padding:0 4px;border-radius:3px;font-size:0.78rem;">Green</span> = additions &nbsp;
      <span style="background:#FDECEA;color:#721c24;text-decoration:line-through;padding:0 4px;border-radius:3px;font-size:0.78rem;">Red</span> = removals.
    </p>
    <div class="diff-compare">
      <div class="diff-pane">
        <div class="diff-pane-label-row">
          <span class="diff-pane-label"><span class="dot dot-original"></span> Original Section</span>
          ${spLink}
        </div>
        <div class="diff-pane-content">${esc(originalText)}</div>
      </div>
      <div class="diff-pane">
        <div class="diff-pane-label-row">
          <span class="diff-pane-label"><span class="dot dot-proposed"></span> Proposed Update (Claude)</span>
          <button class="pane-ext-link" onclick="toggleFullText()" id="fullTextToggle">&#x26F6; View full proposed text</button>
        </div>
        <div class="diff-pane-content proposed">${renderDiff(proposedText)}</div>
      </div>
    </div>
    <div id="fullTextPanel" class="full-text-panel" style="display:none;">
      <div class="full-text-panel-header">
        <span>Full Proposed Document Text</span>
        <button class="full-text-close" onclick="toggleFullText()" title="Close">&#10005;</button>
      </div>
      <div class="full-text-panel-body">${renderDiff(proposedText)}</div>
    </div>
    <div class="diff-summary-row">
      <div class="diff-summary-block dsb-summary">
        <div class="dsb-label">&#128221; Plain-English Summary</div>
        ${esc(req.summary || 'No summary generated.')}
      </div>
      <div class="diff-summary-block dsb-risks">
        <div class="dsb-label">&#9888; Risks &amp; Notes</div>
        ${esc(req.risks || 'No risks identified.')}
      </div>
    </div>
  `;
}

function toggleFullText() {
  const panel = document.getElementById('fullTextPanel');
  const btn   = document.getElementById('fullTextToggle');
  const open  = panel.style.display === 'none';
  panel.style.display = open ? 'block' : 'none';
  btn.innerHTML = open ? '&#10005; Close full text' : '&#x26F6; View full proposed text';
  if (open) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderPage(req, user, sharePointUrl) {
  currentRequest = req;
  document.title = `${req.title} — AI Docs Review`;
  document.getElementById('detailTitle').textContent = req.title;
  document.getElementById('detailBadge').innerHTML = badge(req.status);
  document.getElementById('detailSubtitle').innerHTML =
    `<span style="font-size:0.85rem;color:var(--muted);">ID: ${esc(req.id)}</span>`;

  renderStatusBanner(req);
  renderMeta(req);
  document.getElementById('changeDescription').textContent = req.description || '—';
  renderProposedPreview(req, sharePointUrl);
  renderTimeline(req);
  renderReviewerCards(req);
  renderActionPanel(req, user);
  renderApplyPanel(req, user);

  document.getElementById('loadingState').style.display = 'none';
  document.getElementById('pageWrapper').style.display = 'block';
}

async function submitDecision(decision) {
  const comment = document.getElementById('reviewComment').value.trim();
  if (!currentUser) return showToast('Not signed in. Please sign in again.');

  const btns = document.querySelectorAll('.decision-buttons .btn');
  btns.forEach(b => b.disabled = true);

  try {
    const res = await fetch(`/api/requests/${requestId}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, comment })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Submission failed.');
    showToast(`Decision submitted: ${decision}`, 'success');
    setTimeout(() => location.reload(), 1200);
  } catch (err) {
    showToast(err.message);
    btns.forEach(b => b.disabled = false);
  }
}

async function applyChange() {
  const btn = document.getElementById('applyBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Applying…';

  try {
    const res = await fetch(`/api/requests/${requestId}/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Apply failed.');
    showToast('Change applied successfully.', 'success');
    setTimeout(() => location.reload(), 1200);
  } catch (err) {
    showToast(err.message);
    btn.disabled = false;
    btn.innerHTML = '&#9654; Apply Approved Change';
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const meRes = await fetch('/api/me');
    if (meRes.ok) currentUser = await meRes.json();
  } catch { /* ignore */ }

  try {
    const [reqRes, docsRes] = await Promise.all([
      fetch(`/api/requests/${requestId}`),
      fetch('/api/documents')
    ]);
    if (!reqRes.ok) throw new Error('Request not found.');
    const req  = await reqRes.json();
    const docs = docsRes.ok ? await docsRes.json() : [];
    const match = docs.find(d => d.name === req.document);
    renderPage(req, currentUser, match ? match.sharePointUrl : null);
  } catch (err) {
    document.getElementById('loadingState').innerHTML = `
      <div class="card" style="text-align:center;padding:3rem;">
        <div style="font-size:2rem;margin-bottom:0.75rem;opacity:0.3;">&#128196;</div>
        <h3 style="color:var(--brand);">Request not found</h3>
        <p style="color:var(--muted);margin:0.5rem 0 1.2rem;">${esc(err.message)}</p>
        <a href="/my-requests" class="btn btn-primary" style="text-decoration:none;">Back to My Requests</a>
      </div>
    `;
  }
});
