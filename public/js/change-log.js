let allEntries = [];

function esc(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function fmtDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function approverChips(approvers) {
  if (!approvers || approvers.length === 0) return '<span style="color:var(--muted)">—</span>';
  return `<div class="approver-list">${approvers.map(a => `<span class="reviewer-chip">${esc(a)}</span>`).join('')}</div>`;
}

function truncate(str, max = 120) {
  if (!str) return '—';
  return str.length > max ? str.slice(0, max).trimEnd() + '…' : str;
}

function renderRows(entries) {
  const tbody = document.getElementById('logTableBody');
  const empty = document.getElementById('emptyLog');
  const wrap  = document.getElementById('tableWrap');
  const count = document.getElementById('filterCount');

  count.textContent = entries.length === allEntries.length
    ? `${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}`
    : `${entries.length} of ${allEntries.length} entries`;

  if (entries.length === 0) {
    wrap.style.display  = 'none';
    empty.style.display = 'block';
    return;
  }

  wrap.style.display  = 'block';
  empty.style.display = 'none';

  const sorted = [...entries].sort((a, b) => new Date(b.appliedAt) - new Date(a.appliedAt));

  tbody.innerHTML = sorted.map(e => `
    <tr>
      <td class="td-muted" style="white-space:nowrap;">${fmtDateTime(e.appliedAt)}</td>
      <td style="font-weight:600;color:var(--brand);">${esc(e.document)}</td>
      <td class="td-muted">${esc(e.folder)}</td>
      <td class="td-summary" title="${esc(e.summary)}">${esc(truncate(e.summary))}</td>
      <td class="td-muted">${esc(e.requestedBy)}</td>
      <td>${approverChips(e.approvedBy)}</td>
      <td class="td-muted">${esc(e.appliedBy)}</td>
      <td style="white-space:nowrap;">
        ${e.requestId && !e.requestId.startsWith('REQ-SAMPLE')
          ? `<a href="/request/${esc(e.requestId)}" class="btn-view">View Request</a>`
          : `<span style="font-size:0.78rem;color:var(--muted);">Sample entry</span>`}
      </td>
    </tr>
  `).join('');
}

function applyFilters() {
  const folder = document.getElementById('filterFolder').value;
  const from   = document.getElementById('filterFrom').value;
  const to     = document.getElementById('filterTo').value;

  const filtered = allEntries.filter(e => {
    if (folder && e.folder !== folder) return false;
    if (from && new Date(e.appliedAt) < new Date(from)) return false;
    if (to) {
      const toEnd = new Date(to);
      toEnd.setHours(23, 59, 59, 999);
      if (new Date(e.appliedAt) > toEnd) return false;
    }
    return true;
  });

  renderRows(filtered);
}

function clearFilters() {
  document.getElementById('filterFolder').value = '';
  document.getElementById('filterFrom').value   = '';
  document.getElementById('filterTo').value     = '';
  renderRows(allEntries);
}

function populateFolderFilter(entries) {
  const sel = document.getElementById('filterFolder');
  const folders = [...new Set(entries.map(e => e.folder).filter(Boolean))].sort();
  folders.forEach(f => {
    const opt = document.createElement('option');
    opt.value = f; opt.textContent = f;
    sel.appendChild(opt);
  });
}

function updateStats(entries) {
  const now   = new Date();
  const month = now.getMonth();
  const year  = now.getFullYear();

  document.getElementById('statTotal').textContent = entries.length;
  document.getElementById('statMonth').textContent = entries.filter(e => {
    const d = new Date(e.appliedAt);
    return d.getMonth() === month && d.getFullYear() === year;
  }).length;
  document.getElementById('statDocs').textContent =
    new Set(entries.map(e => e.document)).size;
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await fetch('/api/change-log');
    if (!res.ok) throw new Error('Failed to load change log.');
    allEntries = await res.json();
    updateStats(allEntries);
    populateFolderFilter(allEntries);
    renderRows(allEntries);
  } catch (err) {
    document.getElementById('tableWrap').style.display = 'none';
    document.getElementById('emptyLog').style.display  = 'block';
    document.getElementById('emptyTitle').textContent  = 'Could not load change log';
    document.getElementById('emptyMsg').textContent    = err.message;
  }
});
