let allDocs = [];

const FILE_TYPE_CLASS = { md: 'ft-md', pdf: 'ft-pdf', csv: 'ft-csv', docx: 'ft-docx' };
const STATUS_CLASS     = { Active: 'status-active', Draft: 'status-draft', Archived: 'status-archived' };

function esc(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function filetypeBadge(ft) {
  const cls = FILE_TYPE_CLASS[ft] || 'ft-md';
  return `<span class="filetype-badge ${cls}">${esc(ft)}</span>`;
}

function statusCell(status) {
  const cls = STATUS_CLASS[status] || '';
  return `<span class="${cls}">${esc(status)}</span>`;
}

function renderRows(docs) {
  const tbody = document.getElementById('docTableBody');
  const empty = document.getElementById('emptyDocs');
  const wrap  = document.getElementById('tableWrap');

  document.getElementById('filterCount').textContent =
    docs.length === allDocs.length
      ? `${docs.length} documents`
      : `${docs.length} of ${allDocs.length} documents`;

  if (docs.length === 0) {
    wrap.style.display  = 'none';
    empty.style.display = 'block';
    return;
  }

  wrap.style.display  = 'block';
  empty.style.display = 'none';

  tbody.innerHTML = docs.map(d => `
    <tr>
      <td style="font-weight:600;color:var(--brand);">${esc(d.name)}</td>
      <td class="td-muted">${esc(d.folder)}</td>
      <td>${filetypeBadge(d.fileType)}</td>
      <td class="td-muted">${esc(d.version)}</td>
      <td class="td-muted">${esc(d.owner)}</td>
      <td>${statusCell(d.status)}</td>
      <td class="td-muted">${fmtDate(d.lastUpdated)}</td>
      <td>
        <a href="${esc(d.sharePointUrl)}" target="_blank" rel="noopener" class="btn-view">View</a>
      </td>
    </tr>
  `).join('');
}

function applyFilters() {
  const folder = document.getElementById('filterFolder').value;
  const status = document.getElementById('filterStatus').value;
  const search = document.getElementById('filterSearch').value.toLowerCase().trim();

  const filtered = allDocs.filter(d => {
    if (folder && d.folder !== folder) return false;
    if (status && d.status !== status) return false;
    if (search && !d.name.toLowerCase().includes(search) && !d.owner.toLowerCase().includes(search)) return false;
    return true;
  });

  renderRows(filtered);
}

function populateFolderFilter(docs) {
  const sel = document.getElementById('filterFolder');
  const folders = [...new Set(docs.map(d => d.folder))].sort();
  folders.forEach(f => {
    const opt = document.createElement('option');
    opt.value = f; opt.textContent = f;
    sel.appendChild(opt);
  });
}

function updateStats(docs) {
  document.getElementById('statTotal').textContent    = docs.length;
  document.getElementById('statActive').textContent   = docs.filter(d => d.status === 'Active').length;
  document.getElementById('statDraft').textContent    = docs.filter(d => d.status === 'Draft').length;
  document.getElementById('statArchived').textContent = docs.filter(d => d.status === 'Archived').length;
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await fetch('/api/documents');
    if (!res.ok) throw new Error('Failed to load documents.');
    allDocs = await res.json();
    updateStats(allDocs);
    populateFolderFilter(allDocs);
    renderRows(allDocs);
  } catch (err) {
    document.getElementById('tableWrap').style.display = 'none';
    document.getElementById('emptyDocs').style.display = 'block';
    document.getElementById('emptyDocs').querySelector('h3').textContent = 'Could not load documents';
    document.getElementById('emptyDocs').querySelector('p').textContent = err.message;
  }
});
