const COURSE_FALLBACK = `id,titre,matiere,cursus,duree,description,notions_file
math-remise-niveau,Mathématiques - fondamentaux,Mathématiques,École ingénieur,10h,Reprendre les fondamentaux mathématiques pour homogénéiser les niveaux avant l'entrée en cursus.,math-remise-niveau.md
phy-remise-niveau,Physique - fondamentaux,Physique,École ingénieur,10h,Reprendre les fondamentaux de la physique pour homogénéiser les niveaux avant l'entrée en cursus.,phy-remise-niveau.md
python-initiation,Python - Initiation,Informatique,Bachelor|École d'ingénieur|Master,10h,Découvrir la programmation Python avec des exercices progressifs et des applications concrètes.,python-initiation.md
math-fonda-commerce,Mathématiques - fondamentaux,Mathématiques,"École de commerce|BTS comptabilité/gestion",10h,Reprendre les fondamentaux mathématiques pour homogénéiser les niveaux avant l'entrée en cursus.,math-fonda-commerce.md
finance-fonda,Finance - fondamentaux,Finance,École de commerce|Bachelor|Master,8h,Comprendre les principaux états financiers et les indicateurs de base avant les cours avancés.,finance-fonda.md
compta-fonda,Comptabilité - fondamentaux,Comptabilité,École de commerce|Bachelor|Master,8h,Comprendre les principes de base de la comptabilité avant les cours avancés.,compta-fonda.md
excel-deb,Excel - débutant,Excel,École de commerce|Bachelor|Master|École ingénieur,6h,Découvrir le langage et le format Excel.,excel-deb.md
excel-av,Excel avancé,Excel,École de commerce|Bachelor|Master|École ingénieur,6h,Approfondir le langage et le format Excel.,excel-av.md
anglais-pro,Anglais,Anglais,École de commerce|Bachelor|Master|École ingénieur,6h,Acquérir un niveau d'anglais satisfaisant pour les études et le monde professionnel.,anglais-pro.md
fr-pro,Français - professionnel,Français,École de commerce|Bachelor|Master|École ingénieur,6h,Acquérir un niveau de français oral et écrit pour les études et le monde professionnel.,fr-pro.md
anglais-TOIEC-prepa,Anglais TOEIC,Anglais,École de commerce|Bachelor|Master|École ingénieur,8h,S'entraîner au passage de l'examen du TOEIC.,anglais-TOIEC-prepa.md`;

const state = { courses: [], filtered: [], cart: [], activeCourse: null, access: null };
const $ = (selector) => document.querySelector(selector);

function getKeyFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return String(params.get('key') || params.get('access') || '').trim().toLowerCase();
}
async function validateAccessKey(key) {
  if (!/^[0-9a-f]{16}$/i.test(key)) return null;
  try {
    const response = await fetch('/api/validate-key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.ok ? data.access : null;
  } catch (_) {
    return null;
  }
}
function showAccessDenied() {
  document.body.classList.add('locked');
  $('#accessDenied').classList.add('visible');
}
function unlockPage() {
  document.body.classList.remove('locked');
  document.body.classList.add('unlocked');
  $('#accessDenied').classList.remove('visible');
}
async function logInteraction(eventName, metadata = {}) {
  if (!state.access) return;
  await fetch('/api/logs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accessKey: state.access.key, event: eventName, path: window.location.pathname, query: window.location.search, metadata }),
  }).catch(() => {});
}

function parseCsv(text) {
  const rows = [];
  let row = [], value = '', inQuotes = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index], next = text[index + 1];
    if (char === '"' && inQuotes && next === '"') { value += '"'; index++; }
    else if (char === '"') inQuotes = !inQuotes;
    else if (char === ',' && !inQuotes) { row.push(value); value = ''; }
    else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (value || row.length) { row.push(value); rows.push(row); row = []; value = ''; }
      if (char === '\r' && next === '\n') index++;
    } else value += char;
  }
  if (value || row.length) { row.push(value); rows.push(row); }
  const headers = rows.shift();
  return rows.filter(row => row.length === headers.length).map(row => Object.fromEntries(headers.map((header, index) => [header, row[index]])));
}
function splitValues(value = '') { return value.split('|').map(item => item.trim()).filter(Boolean); }
async function loadText(path, fallback = '') {
  try {
    const response = await fetch(path);
    if (!response.ok) throw new Error('unavailable');
    return await response.text();
  } catch (_) { return fallback; }
}
async function loadCourses() {
  const csv = await loadText('data/parcours.csv', COURSE_FALLBACK);
  state.courses = parseCsv(csv);
  await Promise.all(state.courses.map(async course => {
    course.notionsText = await loadText(`data/notions/${course.notions_file}`, '');
    course.searchText = `${course.titre} ${course.description} ${course.notions_file} ${course.notionsText}`.toLowerCase();
  }));
  state.filtered = state.courses;
  $('#metricCourses').textContent = state.courses.length;
  hydrateFilters();
  renderCourses();
  renderCart();
  logInteraction('page_access', { courseCount: state.courses.length });
}
function fillSelect(selector, values) {
  const select = $(selector);
  values.forEach(value => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    select.appendChild(option);
  });
}
function hydrateFilters() {
  fillSelect('#matiereFilter', [...new Set(state.courses.map(course => course.matiere))].sort());
  fillSelect('#cursusFilter', [...new Set(state.courses.flatMap(course => splitValues(course.cursus)))].sort());
}
function applyFilters(source = 'filter') {
  const query = $('#searchInput').value.trim().toLowerCase();
  const matiere = $('#matiereFilter').value;
  const cursus = $('#cursusFilter').value;
  state.filtered = state.courses.filter(course => (!query || course.searchText.includes(query)) && (!matiere || course.matiere === matiere) && (!cursus || splitValues(course.cursus).includes(cursus)));
  renderCourses();
  logInteraction(source, { query, matiere, cursus, resultCount: state.filtered.length });
}
function renderCourses() {
  $('#resultCount').textContent = `${state.filtered.length} parcours affiché${state.filtered.length > 1 ? 's' : ''}`;
  $('#cardsGrid').innerHTML = state.filtered.map(course => {
    const selected = state.cart.includes(course.id);
    return `<article class="course-card glass-panel ${selected ? 'selected' : ''}">
      <div class="course-top"><div><span class="tag">${course.matiere}</span><h3>${course.titre}</h3></div><span class="tag">${course.duree}</span></div>
      <p class="course-desc">${course.description}</p>
      <div class="course-meta">${splitValues(course.cursus).slice(0, 4).map(value => `<span class="tag">${value}</span>`).join('')}</div>
      <div class="course-actions">
        <button class="btn btn-secondary" type="button" data-preview="${course.id}"><i class="fa-solid fa-eye"></i>Aperçu notions</button>
        <button class="btn ${selected ? 'btn-selected' : 'btn-primary'}" type="button" data-toggle="${course.id}"><i class="fa-solid ${selected ? 'fa-check' : 'fa-cart-plus'}"></i>${selected ? 'Retirer' : 'Ajouter'}</button>
      </div>
    </article>`;
  }).join('') || '<div class="empty-state glass-panel">Aucun parcours ne correspond aux filtres.</div>';
}
function renderCart() {
  const items = state.cart.map(id => state.courses.find(course => course.id === id)).filter(Boolean);
  $('#cartCountTop').textContent = `${items.length} parcours`;
  $('#cartItems').innerHTML = items.length ? items.map(course => `<div class="cart-item"><strong>${course.titre}</strong><button type="button" data-remove="${course.id}" aria-label="Retirer">×</button></div>`).join('') : '<div class="empty-state">Aucun parcours sélectionné.</div>';
}
function toggleCart(id) {
  const selected = state.cart.includes(id);
  if (selected) state.cart = state.cart.filter(item => item !== id);
  else state.cart.push(id);
  renderCart(); renderCourses(); updateModalButton();
  logInteraction(selected ? 'cart_remove' : 'cart_add', { courseId: id });
}
function removeFromCart(id) {
  state.cart = state.cart.filter(item => item !== id);
  renderCart(); renderCourses(); updateModalButton();
  logInteraction('cart_remove', { courseId: id, source: 'cart' });
}
function markdownToHtml(markdown) {
  const lines = markdown.trim().split('\n');
  let html = '', inList = false;
  for (const line of lines) {
    if (!line.trim()) continue;
    if (line.startsWith('# ')) { if (inList) { html += '</ul>'; inList = false; } html += `<h1>${line.slice(2)}</h1>`; }
    else if (line.startsWith('## ')) { if (inList) { html += '</ul>'; inList = false; } html += `<h2>${line.slice(3)}</h2>`; }
    else if (line.startsWith('- ')) { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${line.slice(2)}</li>`; }
    else { if (inList) { html += '</ul>'; inList = false; } html += `<p>${line}</p>`; }
  }
  if (inList) html += '</ul>';
  return html;
}
async function openModal(id) {
  const course = state.courses.find(item => item.id === id);
  if (!course) return;
  state.activeCourse = course;
  $('#modalTitle').textContent = course.titre;
  $('#modalDescription').textContent = course.description;
  $('#modalMeta').innerHTML = [course.matiere, course.duree, ...splitValues(course.cursus)].map(value => `<span class="tag">${value}</span>`).join('');
  $('#modalNotions').innerHTML = course.notionsText ? markdownToHtml(course.notionsText) : '<p>Aperçu des notions disponible après chargement des contenus du parcours.</p>';
  $('#courseModal').classList.add('visible');
  $('#courseModal').setAttribute('aria-hidden', 'false');
  updateModalButton();
  logInteraction('preview_open', { courseId: id });
}
function closeModal() {
  if (state.activeCourse) logInteraction('preview_close', { courseId: state.activeCourse.id });
  $('#courseModal').classList.remove('visible');
  $('#courseModal').setAttribute('aria-hidden', 'true');
}
function updateModalButton() {
  if (!state.activeCourse || !$('#modalAdd')) return;
  const selected = state.cart.includes(state.activeCourse.id);
  $('#modalAdd').className = `btn ${selected ? 'btn-selected' : 'btn-primary'}`;
  $('#modalAdd').innerHTML = `<i class="fa-solid ${selected ? 'fa-check' : 'fa-cart-plus'}"></i><span>${selected ? 'Retirer de ma demande' : 'Ajouter à ma demande'}</span>`;
}
async function saveRequest(event) {
  event.preventDefault();
  if (!state.cart.length) { alert('Ajoutez au moins un parcours à votre demande.'); return; }
  const form = new FormData(event.currentTarget);
  const courses = state.cart.map(id => state.courses.find(course => course.id === id)?.titre).filter(Boolean);
  const payload = { accessKey: state.access.key, name: form.get('name'), phone: form.get('phone'), school: form.get('school'), students: form.get('students'), message: form.get('message'), courses };
  const response = await fetch('/api/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  if (!response.ok) { alert('Erreur lors de l’envoi de la demande.'); return; }
  const data = await response.json();
  logInteraction('request_submit', { requestId: data.request?.id, courses, students: payload.students });
  state.cart = [];
  event.currentTarget.reset();
  renderCart(); renderCourses();
  $('#formNotice').classList.add('visible');
}
function bindEvents() {
  let searchTimer;
  $('#searchInput').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => applyFilters('search'), 250); });
  document.addEventListener('change', event => { if (event.target.matches('select')) applyFilters('filter_change'); });
  document.addEventListener('click', event => {
    const buttonOrLink = event.target.closest('button, a');
    if (buttonOrLink) logInteraction('click', { text: buttonOrLink.textContent.trim(), href: buttonOrLink.getAttribute('href'), action: [...buttonOrLink.attributes].filter(attr => attr.name.startsWith('data-')).map(attr => `${attr.name}=${attr.value}`).join(';') });
    const toggle = event.target.closest('[data-toggle]');
    const preview = event.target.closest('[data-preview]');
    const remove = event.target.closest('[data-remove]');
    if (toggle) toggleCart(toggle.dataset.toggle);
    if (preview) openModal(preview.dataset.preview);
    if (remove) removeFromCart(remove.dataset.remove);
  });
  $('#resetFilters').addEventListener('click', () => { ['#searchInput','#matiereFilter','#cursusFilter'].forEach(selector => $(selector).value = ''); applyFilters('filters_reset'); });
  $('#requestForm').addEventListener('submit', saveRequest);
  $('#closeModal').addEventListener('click', closeModal);
  $('#courseModal').addEventListener('click', event => { if (event.target.id === 'courseModal') closeModal(); });
  $('#modalAdd').addEventListener('click', () => { if (state.activeCourse) toggleCart(state.activeCourse.id); });
}
async function startWithKey(key) {
  const access = await validateAccessKey(key);
  if (!access) { showAccessDenied(); return; }
  state.access = access;
  unlockPage(); bindEvents(); loadCourses();
}
$('#accessKeyForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const key = $('#manualAccessKey').value.trim().toLowerCase();
  const access = await validateAccessKey(key);
  if (!access) { $('#accessKeyNotice').classList.add('visible'); return; }
  const url = new URL(window.location.href);
  url.searchParams.set('key', key);
  window.location.href = url.href;
});
const initialKey = getKeyFromUrl();
if (initialKey) startWithKey(initialKey);
else showAccessDenied();
