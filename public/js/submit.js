let folders = {};
let team = [];
let currentUser = null;

async function loadData() {
  const [fRes, tRes, meRes] = await Promise.all([
    fetch('/data/folders'),
    fetch('/data/team'),
    fetch('/api/me')
  ]);
  folders = await fRes.json();
  team    = await tRes.json();
  if (meRes.ok) currentUser = await meRes.json();

  populateFolders();
  renderRequesterDisplay();
}

function populateFolders() {
  const sel = document.getElementById('folder');
  Object.keys(folders).forEach(f => {
    const opt = document.createElement('option');
    opt.value = f;
    opt.textContent = f;
    sel.appendChild(opt);
  });
}

function renderRequesterDisplay() {
  const el = document.getElementById('requesterDisplay');
  if (!el) return;
  if (currentUser) {
    el.textContent = `${currentUser.name} (${currentUser.roles.join(', ')})`;
  } else {
    el.textContent = 'Unknown — please sign in again.';
  }
}

function onFolderChange() {
  const folder = document.getElementById('folder').value;
  const docSel = document.getElementById('document');
  docSel.innerHTML = '<option value="">— Select document —</option>';
  docSel.disabled = !folder;

  if (folder && folders[folder]) {
    folders[folder].forEach(doc => {
      const opt = document.createElement('option');
      opt.value = doc;
      opt.textContent = doc;
      docSel.appendChild(opt);
    });
  }
  updateTitle();
}

function onDocumentChange() { updateTitle(); }

function updateTitle() {
  const folder = document.getElementById('folder').value;
  const doc = document.getElementById('document').value;
  const titleEl = document.getElementById('requestTitle');
  titleEl.value = (folder && doc) ? `[${folder}] Update ${doc}` : '';
}

function buildReviewerSelect(index) {
  const row = document.createElement('div');
  row.className = 'reviewer-row';
  row.dataset.index = index;

  const sel = document.createElement('select');
  sel.name = 'reviewers';
  sel.id = `reviewer-${index}`;
  sel.required = true;
  sel.innerHTML = '<option value="">— Select reviewer —</option>';

  team.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.name;
    opt.textContent = `${m.name} (${m.roles.join(', ')})`;
    sel.appendChild(opt);
  });

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'btn-icon';
  removeBtn.title = 'Remove';
  removeBtn.innerHTML = '&times;';
  removeBtn.onclick = () => {
    if (document.querySelectorAll('.reviewer-row').length > 2) {
      row.remove();
    } else {
      showToast('A minimum of 2 reviewers is required.', 'error');
    }
  };

  row.appendChild(sel);
  row.appendChild(removeBtn);
  return row;
}

function initReviewers() {
  const container = document.getElementById('reviewerContainer');
  container.appendChild(buildReviewerSelect(1));
  container.appendChild(buildReviewerSelect(2));
}

document.getElementById('addReviewer').addEventListener('click', () => {
  const rows = document.querySelectorAll('.reviewer-row');
  const container = document.getElementById('reviewerContainer');
  container.appendChild(buildReviewerSelect(rows.length + 1));
});

let isEditing = false;
let wasEdited  = false;
let revisionCount = 0;

function applyPreviewData(data) {
  document.getElementById('previewSuggestedUpdate').textContent = data.suggestedUpdate || '';
  document.getElementById('previewSummary').textContent         = data.summary || '';
  document.getElementById('previewRisks').textContent           = data.risks || '';
  document.getElementById('hiddenSuggestedUpdate').value  = data.suggestedUpdate || '';
  document.getElementById('hiddenSummary').value          = data.summary || '';
  document.getElementById('hiddenRisks').value            = data.risks || '';
  document.getElementById('hiddenOriginalSection').value  = data.originalSection || '';
}

function showPreviewControls() {
  document.getElementById('editBtn').style.display   = '';
  document.getElementById('reviseBtn').style.display = '';
}

function syncEditedState() {
  document.getElementById('hiddenWasEdited').value     = wasEdited ? 'true' : 'false';
  document.getElementById('hiddenRevisionCount').value = String(revisionCount);
  const label = document.getElementById('editedLabel');
  label.style.display = wasEdited ? '' : 'none';
}

document.getElementById('previewBtn').addEventListener('click', async () => {
  const doc  = document.getElementById('document').value;
  const desc = document.getElementById('description').value.trim();

  if (!doc)  return showToast('Please select a document first.', 'error');
  if (!desc) return showToast('Please describe the change before generating a preview.', 'error');

  const btn = document.getElementById('previewBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Generating…';

  try {
    const folder = document.getElementById('folder').value;
    const res = await fetch('/api/claude-preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ document: doc, folder, description: desc })
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.error || 'Unknown error'); }
    const data = await res.json();

    applyPreviewData(data);
    wasEdited = false;
    revisionCount = 0;
    syncEditedState();
    document.getElementById('previewBox').classList.add('visible');
    showPreviewControls();
    showToast('Claude preview generated.', 'success');
  } catch (err) {
    showToast(`Preview failed: ${err.message}`, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '✦ Generate Claude Preview';
  }
});

function toggleEdit() {
  const btn      = document.getElementById('editBtn');
  const readDiv  = document.getElementById('previewSuggestedUpdate');
  const textarea = document.getElementById('editTextarea');

  if (!isEditing) {
    textarea.value = document.getElementById('hiddenSuggestedUpdate').value;
    readDiv.style.display  = 'none';
    textarea.style.display = '';
    textarea.focus();
    btn.innerHTML = '&#128274; Lock Edit';
    btn.classList.add('editing');
    isEditing = true;
  } else {
    const newVal = textarea.value;
    if (newVal !== document.getElementById('hiddenSuggestedUpdate').value) wasEdited = true;
    document.getElementById('hiddenSuggestedUpdate').value = newVal;
    readDiv.textContent   = newVal;
    readDiv.style.display = '';
    textarea.style.display = 'none';
    btn.innerHTML = '&#9998; Edit Manually';
    btn.classList.remove('editing');
    isEditing = false;
    syncEditedState();
    showToast('Edit saved.', 'success');
  }
}

function toggleRevisePanel() {
  const panel = document.getElementById('revisePanel');
  const btn   = document.getElementById('reviseBtn');
  const open  = panel.style.display === 'none';
  panel.style.display = open ? '' : 'none';
  btn.innerHTML = open ? '&#10005; Cancel' : '&#8635; Ask Claude to Revise';
  if (open) document.getElementById('reviseInstruction').focus();
}

async function submitRevision() {
  const instruction = document.getElementById('reviseInstruction').value.trim();
  if (!instruction) return showToast('Enter a revision instruction first.', 'error');

  const currentSuggestion = document.getElementById('hiddenSuggestedUpdate').value;
  if (!currentSuggestion) return showToast('Generate a Claude preview first.', 'error');

  const btn = document.getElementById('reviseSubmitBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Revising…';

  try {
    const doc    = document.getElementById('document').value;
    const folder = document.getElementById('folder').value;

    const res = await fetch('/api/claude-revise', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ document: doc, folder, currentSuggestion, instruction })
    });
    if (!res.ok) { const e = await res.json(); throw new Error(e.error || 'Unknown error'); }
    const data = await res.json();

    const readDiv = document.getElementById('previewSuggestedUpdate');
    readDiv.textContent = data.suggestedUpdate || '';
    document.getElementById('hiddenSuggestedUpdate').value = data.suggestedUpdate || '';

    if (isEditing) {
      document.getElementById('editTextarea').style.display = 'none';
      readDiv.style.display = '';
      document.getElementById('editBtn').innerHTML = '&#9998; Edit Manually';
      document.getElementById('editBtn').classList.remove('editing');
      isEditing = false;
    }

    revisionCount++;
    wasEdited = false;
    syncEditedState();

    const badge = document.getElementById('revisionBadge');
    badge.style.display = '';
    badge.textContent = `Rev ${revisionCount}: "${instruction}"`;

    document.getElementById('reviseInstruction').value = '';
    toggleRevisePanel();
    showToast(`Revision ${revisionCount} applied.`, 'success');
  } catch (err) {
    showToast(`Revision failed: ${err.message}`, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '✦ Revise';
  }
}

document.getElementById('submitForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const folder      = document.getElementById('folder').value;
  const document_   = document.getElementById('document').value;
  const description = document.getElementById('description').value.trim();

  const reviewerSelects = document.querySelectorAll('.reviewer-row select');
  const reviewers = Array.from(reviewerSelects).map(s => s.value).filter(Boolean);

  if (new Set(reviewers).size !== reviewers.length) {
    return showToast('Each reviewer can only be selected once.', 'error');
  }

  const myName = currentUser?.name;
  if (myName && reviewers.includes(myName)) {
    return showToast('You cannot select yourself as a reviewer.', 'error');
  }

  if (reviewers.length < 2) {
    return showToast('Please select at least 2 reviewers.', 'error');
  }

  const payload = {
    folder,
    document: document_,
    description,
    suggestedUpdate: document.getElementById('hiddenSuggestedUpdate').value,
    summary: document.getElementById('hiddenSummary').value,
    risks: document.getElementById('hiddenRisks').value,
    originalSection: document.getElementById('hiddenOriginalSection').value,
    wasManuallyEdited: document.getElementById('hiddenWasEdited').value,
    revisionCount: document.getElementById('hiddenRevisionCount').value,
    reviewers
  };

  const submitBtn = document.getElementById('submitBtn');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Submitting…';

  try {
    const res = await fetch('/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Submission failed.');

    showToast(`Request ${data.requestId} submitted successfully!`, 'success');
    setTimeout(() => { document.getElementById('submitForm').reset(); location.reload(); }, 2000);
  } catch (err) {
    showToast(err.message, 'error');
    submitBtn.disabled = false;
    submitBtn.textContent = 'Submit Request';
  }
});

function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `show ${type}`;
  setTimeout(() => { t.className = ''; }, 4000);
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadData();
  initReviewers();
});
