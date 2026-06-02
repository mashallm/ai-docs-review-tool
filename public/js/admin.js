const ROLE_CLASS = { Admin: 'admin', 'Document Owner': 'owner' };

function esc(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `show ${type}`;
  setTimeout(() => { t.className = ''; }, 4000);
}

async function loadTeam() {
  const res = await fetch('/data/team');
  const team = await res.json();

  document.getElementById('teamBody').innerHTML = team.map(m => {
    const chips = m.roles.map(r => {
      const cls = ROLE_CLASS[r] || '';
      return `<span class="role-chip ${cls}">${esc(r)}</span>`;
    }).join('');
    return `
      <tr>
        <td style="font-weight:600;">${esc(m.name)}</td>
        <td>${chips}</td>
        <td><button class="btn-edit-sm" disabled title="Edit roles in team.json">Edit</button></td>
      </tr>`;
  }).join('');
}

async function loadFolders() {
  const res = await fetch('/data/folders');
  const folders = await res.json();
  renderFolders(folders);
}

function renderFolders(folders) {
  document.getElementById('folderList').innerHTML = Object.entries(folders).map(([name, docs]) =>
    `<div class="folder-chip">
      &#128193; ${esc(name)}
      <span class="doc-count">${docs.length} doc${docs.length !== 1 ? 's' : ''}</span>
    </div>`
  ).join('');
}

async function addFolder() {
  const input = document.getElementById('newFolderName');
  const name  = input.value.trim();
  if (!name) { showToast('Enter a folder name first.', 'error'); return; }

  const res = await fetch('/api/admin/folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name })
  });
  const data = await res.json();

  if (!res.ok) { showToast(data.error || 'Failed to add folder.', 'error'); return; }

  input.value = '';
  renderFolders(data.folders);
  showToast(`Folder "${name}" added.`);
}

async function checkKeyStatus() {
  const res  = await fetch('/api/admin/status');
  const data = await res.json();
  const el   = document.getElementById('keyStatus');
  if (data.keyConfigured) {
    el.className = 'key-status configured';
    el.innerHTML = '&#10003; API key is configured — Claude preview is active';
  } else {
    el.className = 'key-status missing';
    el.innerHTML = '&#10007; No API key set — Claude preview is disabled';
  }
}

function toggleKeyVisibility() {
  const input = document.getElementById('apiKeyInput');
  const btn   = document.getElementById('toggleKeyBtn');
  const show  = input.type === 'password';
  input.type  = show ? 'text' : 'password';
  btn.textContent = show ? 'Hide' : 'Show';
}

async function saveApiKey() {
  const key = document.getElementById('apiKeyInput').value.trim();
  if (!key) { showToast('Paste your API key first.', 'error'); return; }

  const btn = document.getElementById('saveKeyBtn');
  btn.disabled    = true;
  btn.textContent = 'Saving…';

  const res  = await fetch('/api/admin/api-key', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key })
  });
  const data = await res.json();
  btn.disabled    = false;
  btn.textContent = 'Save Key';

  if (!res.ok) { showToast(data.error || 'Failed to save.', 'error'); return; }

  document.getElementById('apiKeyInput').value = '';
  document.getElementById('apiKeyInput').type  = 'password';
  document.getElementById('toggleKeyBtn').textContent = 'Show';
  await checkKeyStatus();
  showToast('API key saved. Claude preview is now active.');
}

document.addEventListener('DOMContentLoaded', async () => {
  let user = null;
  try {
    const res = await fetch('/api/me');
    if (res.ok) user = await res.json();
  } catch { /* ignore */ }

  const isAdmin = user && Array.isArray(user.roles) && user.roles.includes('Admin');

  if (!isAdmin) {
    document.getElementById('accessDenied').style.display = 'block';
    return;
  }

  document.getElementById('adminContent').style.display = 'block';
  await Promise.all([loadTeam(), loadFolders(), checkKeyStatus()]);
});
