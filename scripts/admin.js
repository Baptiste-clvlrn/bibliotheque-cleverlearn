const $ = (selector) => document.querySelector(selector);
let adminCode = sessionStorage.getItem('cleverlearn_admin_code') || '';

function formatDate(value) { return value ? new Date(value).toLocaleString('fr-FR') : '—'; }
function makeAccessUrl(key) {
  const base = new URL('index.html', window.location.href);
  base.searchParams.set('key', key);
  return base.href;
}
async function api(path, options = {}) {
  const response = await fetch(path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.ok === false) throw new Error(data.error || 'api_error');
  return data;
}
async function copyToClipboard(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    const previous = button.innerHTML;
    button.innerHTML = '<i class="fa-solid fa-check"></i>Copié';
    setTimeout(() => { button.innerHTML = previous; }, 1200);
  } catch (_) { window.prompt('Copiez le lien :', text); }
}
async function showAdmin() {
  $('#adminLock').style.display = 'none';
  $('#adminContent').classList.add('visible');
  await renderAll();
}
async function loadKeys() {
  const data = await api('/api/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ adminCode, action: 'list' }) });
  return data.keys || [];
}
async function loadRequests() {
  const data = await api('/api/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ adminCode, action: 'list' }) });
  return data.requests || [];
}
async function loadLogs() {
  const filter = $('#logKeyFilter')?.value || '';
  const data = await api('/api/logs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ adminCode, action: 'list', filter }) });
  return data.logs || [];
}
async function renderKeys() {
  const keys = (await loadKeys()).slice().reverse();
  $('#keysBody').innerHTML = keys.map(item => {
    const url = makeAccessUrl(item.key);
    return `<tr>
      <td>${formatDate(item.createdAt)}</td>
      <td>${item.accessId}</td>
      <td><code>${item.key}</code></td>
      <td>${item.accessCount || 0}</td>
      <td>${formatDate(item.lastInteraction)}</td>
      <td><button class="btn btn-secondary table-btn" type="button" data-copy-link="${url}"><i class="fa-solid fa-copy"></i>Copier</button></td>
    </tr>`;
  }).join('') || '<tr><td colspan="6" class="empty-state">Aucune clé générée.</td></tr>';
}
async function renderRequests() {
  const requests = (await loadRequests()).slice().reverse();
  window.__cleverRequests = requests;
  $('#emptyRequests').style.display = requests.length ? 'none' : 'block';
  $('#requestsBody').innerHTML = requests.map(request => `
    <tr class="clickable-row" data-request-id="${request.id}">
      <td>${formatDate(request.createdAt)}</td>
      <td>${request.accessId || '—'}</td>
      <td>${request.school || request.name || '—'}</td>
      <td>${(request.courses || []).length}</td>
    </tr>`).join('');
}
async function renderLogs() {
  const logs = (await loadLogs()).slice().reverse();
  $('#emptyLogs').style.display = logs.length ? 'none' : 'block';
  $('#logsBody').innerHTML = logs.map(log => `
    <tr>
      <td>${formatDate(log.timestamp)}</td>
      <td><code>${log.accessKey || ''}</code></td>
      <td>${log.accessId || ''}</td>
      <td>${log.event || ''}</td>
      <td><code>${JSON.stringify(log.metadata || {})}</code></td>
    </tr>`).join('');
}
async function renderAll() { await Promise.all([renderKeys(), renderRequests(), renderLogs()]); }
function openRequestModal(requestId) {
  const request = (window.__cleverRequests || []).find(item => item.id === requestId);
  if (!request) return;
  $('#requestModalTitle').textContent = request.school || request.name || 'Demande parcours';
  $('#requestModalBody').innerHTML = `
    <div class="detail-grid">
      <div><span>Date</span><strong>${formatDate(request.createdAt)}</strong></div>
      <div><span>ID</span><strong>${request.accessId || '—'}</strong></div>
      <div><span>Clé</span><strong><code>${request.accessKey || '—'}</code></strong></div>
      <div><span>Nom</span><strong>${request.name || '—'}</strong></div>
      <div><span>Téléphone</span><strong>${request.phone || '—'}</strong></div>
      <div><span>École</span><strong>${request.school || '—'}</strong></div>
      <div><span>Nombre d’étudiants</span><strong>${request.students || '—'}</strong></div>
    </div>
    <div class="detail-block"><span>Parcours demandés</span><ul>${(request.courses || []).map(course => `<li>${course}</li>`).join('') || '<li>—</li>'}</ul></div>
    <div class="detail-block"><span>Message</span><p>${request.message || '—'}</p></div>`;
  $('#requestModal').classList.add('visible');
  $('#requestModal').setAttribute('aria-hidden', 'false');
}
function closeRequestModal() {
  $('#requestModal').classList.remove('visible');
  $('#requestModal').setAttribute('aria-hidden', 'true');
}
function exportCsv(filename, rows, headers) {
  const csv = [headers.join(',')].concat(rows.map(row => headers.map(key => {
    const value = Array.isArray(row[key]) ? row[key].join(' | ') : (typeof row[key] === 'object' && row[key] ? JSON.stringify(row[key]) : row[key] || '');
    return `"${String(value).replaceAll('"','""')}"`;
  }).join(','))).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach(button => button.classList.toggle('active', button.dataset.tab === tabName));
  document.querySelectorAll('.tab-panel').forEach(panel => panel.classList.toggle('active', panel.id === `tab-${tabName}`));
}

$('#loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  adminCode = $('#adminCode').value;
  try {
    await loadKeys();
    sessionStorage.setItem('cleverlearn_admin_code', adminCode);
    await showAdmin();
  } catch (_) { $('#loginNotice').classList.add('visible'); }
});
$('#keyForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const accessId = $('#accessIdInput').value.trim();
  if (!accessId) return;
  const data = await api('/api/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ adminCode, accessId }) });
  const url = makeAccessUrl(data.key.key);
  $('#generatedLink').classList.add('visible');
  $('#generatedLink').innerHTML = `<strong>Lien généré :</strong><br><a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a><br><button class="btn btn-secondary" type="button" data-copy-link="${url}" style="margin-top:.8rem"><i class="fa-solid fa-copy"></i>Copier le lien</button>`;
  event.currentTarget.reset();
  await renderKeys();
});
document.addEventListener('click', async (event) => {
  const tab = event.target.closest('[data-tab]');
  const copy = event.target.closest('[data-copy-link]');
  const requestRow = event.target.closest('[data-request-id]');
  if (tab) switchTab(tab.dataset.tab);
  if (copy) copyToClipboard(copy.dataset.copyLink, copy);
  if (requestRow) openRequestModal(requestRow.dataset.requestId);
});
$('#logKeyFilter').addEventListener('input', () => renderLogs().catch(() => {}));
$('#exportRequestsCsv').addEventListener('click', async () => exportCsv(`demandes-parcours-${new Date().toISOString().slice(0,10)}.csv`, await loadRequests(), ['createdAt','accessKey','accessId','name','phone','school','students','courses','message']));
$('#exportLogsCsv').addEventListener('click', async () => exportCsv(`interactions-parcours-${new Date().toISOString().slice(0,10)}.csv`, await loadLogs(), ['timestamp','accessKey','accessId','event','path','query','metadata']));
$('#clearRequests').style.display = 'none';
$('#clearLogs').style.display = 'none';
$('#clearKeys').style.display = 'none';
$('#closeRequestModal').addEventListener('click', closeRequestModal);
$('#requestModal').addEventListener('click', event => { if (event.target.id === 'requestModal') closeRequestModal(); });
if (adminCode) showAdmin().catch(() => sessionStorage.removeItem('cleverlearn_admin_code'));
