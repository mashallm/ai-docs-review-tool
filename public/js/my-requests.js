const STATUS_META = {
  'Pending':        { label: 'Pending Review', cls: 'badge-pending'  },
  'Pending Review': { label: 'Pending Review', cls: 'badge-pending'  },
  'Changes Needed': { label: 'Changes Needed', cls: 'badge-changes'  },
  'Approved':       { label: 'Approved',        cls: 'badge-approved' },
  'Rejected':       { label: 'Rejected',        cls: 'badge-rejected' },
  'Applied':        { label: 'Applied',         cls: 'badge-approved' },
  'Draft':          { label: 'Draft',           cls: 'badge-draft'    },
};

function badge(status) {
  const meta = STATUS_META[status] || { label: status, cls: 'badge-draft' };
  return `<span class="badge ${meta.cls}">${meta.label}</span>`;
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function reviewerChips(reviewers) {
  if (!reviewers || reviewers.length === 0) return '<span class="td-muted">None</span>';
  return `<div class="td-reviewers">${reviewers.map(r => `<span class="reviewer-chip">${r}</span>`).join('')}</div>`;
}

function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function renderTable(requests) {
  if (requests.length === 0) return renderEmpty();

  const rows = requests.map(r => `
    <tr>
      <td class="td-title">${escHtml(r.title)}</td>
      <td class="td-muted">${escHtml(r.folder)}</td>
      <td class="td-muted">${escHtml(r.document)}</td>
      <td class="td-muted">${formatDate(r.submittedAt)}</td>
      <td>${badge(r.status)}</td>
      <td>${reviewerChips(r.reviewers)}</td>
      <td><a href="/request/${escHtml(r.id)}" class="btn-view">View</a></td>
    </tr>
  `).join('');

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Request Title</th>
            <th>Folder</th>
            <th>Document</th>
            <th>Date Submitted</th>
            <th>Status</th>
            <th>Reviewers</th>
            <th></th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function renderEmpty() {
  return `
    <div class="empty-state">
      <div class="empty-icon">&#128196;</div>
      <h3>No requests yet</h3>
      <p>You haven't submitted any change requests. Start one and your submissions will appear here.</p>
      <a href="/" class="btn btn-primary" style="text-decoration:none;">Submit a Request</a>
    </div>
  `;
}

function updateStats(requests) {
  document.getElementById('statTotal').textContent    = requests.length;
  document.getElementById('statPending').textContent  = requests.filter(r => r.status === 'Pending' || r.status === 'Pending Review').length;
  document.getElementById('statApproved').textContent = requests.filter(r => r.status === 'Approved').length;
  document.getElementById('statChanges').textContent  = requests.filter(r => r.status === 'Changes Needed').length;
}

function showToast(msg, type = 'error') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `show ${type}`;
  setTimeout(() => { t.className = ''; }, 4000);
}

document.addEventListener('DOMContentLoaded', async () => {
  let user = null;
  try {
    const res = await fetch('/api/me');
    if (res.ok) { const data = await res.json(); user = data.name; }
  } catch { /* ignore */ }

  if (!user) {
    document.getElementById('userBanner').innerHTML =
      '<span>Could not identify user. Please <a href="/logout" style="color:var(--brand-light);">sign in again</a>.</span>';
    return;
  }

  document.getElementById('bannerName').textContent = user;

  try {
    const res = await fetch(`/api/requests?requester=${encodeURIComponent(user)}`);
    if (!res.ok) throw new Error('Failed to load requests.');
    const requests = await res.json();
    updateStats(requests);
    document.getElementById('content').innerHTML = renderTable(requests);
  } catch (err) {
    showToast(err.message);
  }
});
