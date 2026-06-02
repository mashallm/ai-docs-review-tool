const STATUS_META = {
  'Pending':        { label: 'Pending Review', cls: 'badge-pending'  },
  'Pending Review': { label: 'Pending Review', cls: 'badge-pending'  },
  'Changes Needed': { label: 'Changes Needed', cls: 'badge-changes'  },
  'Approved':       { label: 'Approved',        cls: 'badge-approved' },
  'Rejected':       { label: 'Rejected',        cls: 'badge-rejected' },
  'Applied':        { label: 'Applied',         cls: 'badge-approved' },
  'Draft':          { label: 'Draft',           cls: 'badge-draft'    },
};

const DECISION_DOT = {
  'Approved':       'dot-approved',
  'Changes Needed': 'dot-changes',
  'Rejected':       'dot-rejected',
};

function badge(status) {
  const m = STATUS_META[status] || { label: status, cls: 'badge-draft' };
  return `<span class="badge ${m.cls}">${m.label}</span>`;
}

function myDecisionBadge(decision) {
  const map = { 'Approved': 'badge-approved', 'Changes Needed': 'badge-changes', 'Rejected': 'badge-rejected' };
  return `<span class="badge ${map[decision] || 'badge-draft'}">${decision}</span>`;
}

function esc(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function fmtDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function coReviewerChips(req, currentUser) {
  return req.reviewers
    .filter(r => r !== currentUser)
    .map(r => {
      const d = (req.reviewDecisions || {})[r];
      const decision = d ? d.decision : 'Pending';
      const dotCls = DECISION_DOT[decision] || 'dot-pending';
      return `<span class="co-reviewer-chip"><span class="mini-dot ${dotCls}"></span>${esc(r)}</span>`;
    }).join('');
}

function buildRow(req, currentUser, isAwaiting) {
  const myDecision = (req.reviewDecisions || {})[currentUser];
  const myDecisionValue = myDecision ? myDecision.decision : null;
  const rowReviewedCls = myDecisionValue === 'Approved' ? 'approved-row' : myDecisionValue === 'Changes Needed' ? 'changes-row' : myDecisionValue === 'Rejected' ? 'rejected-row' : '';
  const rowCls = isAwaiting ? 'awaiting' : `reviewed ${rowReviewedCls}`;
  const co = coReviewerChips(req, currentUser);

  return `
    <div class="request-row ${rowCls}">
      <div>
        <div class="row-title">${esc(req.title)}</div>
        <div class="row-meta">
          <span>&#128100; ${esc(req.requester)}</span>
          <span>&#128193; ${esc(req.folder)}</span>
          <span>&#128196; ${esc(req.document)}</span>
          <span>&#128197; ${fmtDate(req.submittedAt)}</span>
        </div>
        ${co ? `<div class="row-co-reviewers"><span style="font-size:0.75rem;color:var(--muted);margin-right:0.2rem;">Other reviewers:</span>${co}</div>` : ''}
        ${!isAwaiting && myDecision ? `
          <div class="row-decision-tag">
            My decision: ${myDecisionBadge(myDecisionValue)}
            <span style="color:var(--muted);font-size:0.75rem;">${fmtDateTime(myDecision.decidedAt)}</span>
          </div>` : ''}
      </div>
      <div class="row-actions">
        ${badge(req.status)}
        <a href="/request/${esc(req.id)}" class="btn-view">${isAwaiting ? 'Review' : 'View'}</a>
      </div>
    </div>
  `;
}

let currentUser = null;

async function load(user) {
  document.getElementById('bannerName').textContent = user;

  let requests;
  try {
    const res = await fetch(`/api/requests?reviewer=${encodeURIComponent(user)}`);
    if (!res.ok) throw new Error('Failed to load.');
    requests = await res.json();
  } catch (err) {
    document.getElementById('awaitingList').innerHTML = `<div class="dashboard-empty">Could not load requests.</div>`;
    return;
  }

  const closedStatuses = ['Approved', 'Rejected', 'Applied'];

  const awaiting = requests.filter(r => {
    const decided = !!(r.reviewDecisions || {})[user];
    return !decided && !closedStatuses.includes(r.status);
  });

  const reviewed = requests.filter(r => !!(r.reviewDecisions || {})[user]);

  document.getElementById('awaitingCount').textContent = awaiting.length;
  document.getElementById('reviewedCount').textContent = reviewed.length;
  document.getElementById('statAwaiting').textContent = awaiting.length;
  document.getElementById('statApproved').textContent =
    reviewed.filter(r => (r.reviewDecisions || {})[user]?.decision === 'Approved').length;
  document.getElementById('statChanges').textContent =
    reviewed.filter(r => (r.reviewDecisions || {})[user]?.decision === 'Changes Needed').length;

  awaiting.sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt));
  reviewed.sort((a, b) => {
    const da = new Date((b.reviewDecisions[user] || {}).decidedAt || 0);
    const db = new Date((a.reviewDecisions[user] || {}).decidedAt || 0);
    return da - db;
  });

  document.getElementById('awaitingList').innerHTML = awaiting.length
    ? awaiting.map(r => buildRow(r, user, true)).join('')
    : '<div class="dashboard-empty">Nothing awaiting your review. Nice work!</div>';

  document.getElementById('reviewedList').innerHTML = reviewed.length
    ? reviewed.map(r => buildRow(r, user, false)).join('')
    : '<div class="dashboard-empty">No reviewed requests yet.</div>';
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await fetch('/api/me');
    if (res.ok) { const data = await res.json(); currentUser = data.name; }
  } catch { /* ignore */ }

  if (!currentUser) {
    document.getElementById('userBanner').innerHTML =
      '<span>Could not identify user. Please <a href="/logout" style="color:var(--brand-light);">sign in again</a>.</span>';
    return;
  }

  load(currentUser);
});
