/* ============================================================
   FRAME — a personal cinema log
   All data lives in localStorage. No backend required.
   ============================================================ */

const STORAGE_KEY = 'frame.entries.v1';

/** @typedef {{id:string,title:string,year:string,genre:string,poster:string,date:string,rating:number,review:string,rewatch:boolean}} Entry */

const store = {
  /** @returns {Entry[]} */
  all(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    }catch(e){
      console.error('Could not read entries', e);
      return [];
    }
  },
  save(entries){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  },
  upsert(entry){
    const entries = store.all();
    const idx = entries.findIndex(e => e.id === entry.id);
    if(idx >= 0) entries[idx] = entry;
    else entries.unshift(entry);
    store.save(entries);
  },
  remove(id){
    store.save(store.all().filter(e => e.id !== id));
  }
};

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/* ============================================================
   NAVIGATION
   ============================================================ */
const views = ['home', 'diary', 'films', 'stats'];

function navigate(view){
  views.forEach(v => {
    document.getElementById(`view-${v}`).hidden = (v !== view);
  });
  document.querySelectorAll('.nav-link').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.nav === view);
  });
  window.location.hash = view;
  renderAll();
}

document.querySelectorAll('[data-nav]').forEach(el => {
  el.addEventListener('click', (e) => {
    e.preventDefault();
    navigate(el.dataset.nav);
  });
});

window.addEventListener('hashchange', () => {
  const v = window.location.hash.replace('#', '');
  if(views.includes(v)) navigate(v);
});

/* ============================================================
   SPROCKET RATING WIDGET (signature element)
   Ratings run 0–5 in half-frame steps.
   ============================================================ */
let currentRating = 0;

function buildSprocketInput(){
  const container = document.getElementById('sprocketInput');
  container.innerHTML = '';
  for(let i = 1; i <= 5; i++){
    const frame = document.createElement('div');
    frame.className = 'sprocket-frame';
    frame.dataset.value = String(i);
    frame.addEventListener('click', (e) => {
      const rect = frame.getBoundingClientRect();
      const clickedLeftHalf = (e.clientX - rect.left) < rect.width / 2;
      currentRating = clickedLeftHalf ? i - 0.5 : i;
      renderSprocketInput();
    });
    container.appendChild(frame);
  }
  renderSprocketInput();
}

function renderSprocketInput(){
  const frames = document.querySelectorAll('#sprocketInput .sprocket-frame');
  frames.forEach(frame => {
    const v = Number(frame.dataset.value);
    frame.classList.remove('filled', 'half');
    if(currentRating >= v) frame.classList.add('filled');
    else if(currentRating >= v - 0.5) frame.classList.add('half');
  });
  const label = document.getElementById('sprocketValueText');
  label.textContent = currentRating > 0 ? `${currentRating.toFixed(1)} / 5` : 'Not rated';
}

/** Read-only sprocket strip for display, e.g. in stub cards */
function sprocketDisplay(rating){
  let html = '<div class="sprocket">';
  for(let i = 1; i <= 5; i++){
    let cls = 'sprocket-frame';
    if(rating >= i) cls += ' filled';
    else if(rating >= i - 0.5) cls += ' half';
    html += `<div class="${cls}"></div>`;
  }
  html += '</div>';
  return html;
}

/* ============================================================
   LOG / EDIT MODAL
   ============================================================ */
const logModal = document.getElementById('logModal');
const logForm = document.getElementById('logForm');

function openLogModal(entry = null){
  logForm.reset();
  currentRating = entry ? entry.rating : 0;
  document.getElementById('entryId').value = entry ? entry.id : '';
  document.getElementById('fTitle').value = entry ? entry.title : '';
  document.getElementById('fYear').value = entry ? entry.year : '';
  document.getElementById('fGenre').value = entry ? entry.genre : '';
  document.getElementById('fPoster').value = entry ? entry.poster : '';
  document.getElementById('fDate').value = entry ? entry.date : new Date().toISOString().slice(0, 10);
  document.getElementById('fReview').value = entry ? entry.review : '';
  document.getElementById('fRewatch').checked = entry ? !!entry.rewatch : false;
  document.getElementById('modalTitle').textContent = entry ? 'Edit entry' : 'Log a film';
  document.getElementById('modalEyebrow').textContent = entry ? 'Editing Stub' : 'Admit One';
  document.getElementById('deleteEntryBtn').hidden = !entry;
  buildSprocketInput();
  logModal.hidden = false;
  document.getElementById('fTitle').focus();
}

function closeLogModal(){ logModal.hidden = true; }

document.getElementById('openLogBtn').addEventListener('click', () => openLogModal());
document.getElementById('heroLogBtn').addEventListener('click', () => openLogModal());
document.getElementById('closeLogBtn').addEventListener('click', closeLogModal);
document.getElementById('cancelLogBtn').addEventListener('click', closeLogModal);
logModal.addEventListener('click', (e) => { if(e.target === logModal) closeLogModal(); });

logForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = document.getElementById('fTitle').value.trim();
  if(!title) return;

  const entry = {
    id: document.getElementById('entryId').value || uid(),
    title,
    year: document.getElementById('fYear').value.trim(),
    genre: document.getElementById('fGenre').value.trim(),
    poster: document.getElementById('fPoster').value.trim(),
    date: document.getElementById('fDate').value,
    rating: currentRating,
    review: document.getElementById('fReview').value.trim(),
    rewatch: document.getElementById('fRewatch').checked
  };
  store.upsert(entry);
  closeLogModal();
  renderAll();
});

document.getElementById('deleteEntryBtn').addEventListener('click', () => {
  const id = document.getElementById('entryId').value;
  if(id && confirm('Delete this entry? This cannot be undone.')){
    store.remove(id);
    closeLogModal();
    renderAll();
  }
});

/* ============================================================
   FILM DETAIL MODAL — groups all entries for one title
   ============================================================ */
const filmModal = document.getElementById('filmModal');
document.getElementById('closeFilmBtn').addEventListener('click', () => filmModal.hidden = true);
filmModal.addEventListener('click', (e) => { if(e.target === filmModal) filmModal.hidden = true; });

function openFilmModal(title, year){
  const entries = store.all()
    .filter(e => e.title === title && e.year === year)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  if(entries.length === 0) return;

  const poster = entries.find(e => e.poster)?.poster;
  const posterHtml = poster
    ? `<img class="fd-poster" src="${escapeAttr(poster)}" alt="">`
    : `<div class="fd-poster stub-poster-fallback" style="width:120px;height:168px;">🎬</div>`;

  let entriesHtml = '';
  entries.forEach(e => {
    entriesHtml += `
      <div class="fd-entry">
        <div class="fd-entry-head">
          <span class="fd-entry-date">${formatDate(e.date)}${e.rewatch ? ' · rewatch' : ''}</span>
          <button class="fd-entry-edit" data-edit-id="${e.id}">Edit</button>
        </div>
        ${sprocketDisplay(e.rating)}
        ${e.review ? `<p class="fd-entry-review">${escapeHtml(e.review)}</p>` : ''}
      </div>`;
  });

  document.getElementById('filmModalBody').innerHTML = `
    <div class="fd-header">
      ${posterHtml}
      <div>
        <h2 class="fd-title">${escapeHtml(title)}</h2>
        <p class="fd-year">${escapeHtml(year || 'Year unknown')}${entries[0].genre ? ' · ' + escapeHtml(entries[0].genre) : ''}</p>
      </div>
    </div>
    ${entriesHtml}
  `;

  document.querySelectorAll('[data-edit-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const entry = store.all().find(x => x.id === btn.dataset.editId);
      filmModal.hidden = true;
      if(entry) openLogModal(entry);
    });
  });

  filmModal.hidden = false;
}

/* ============================================================
   RENDERING
   ============================================================ */
function escapeHtml(str){
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}
function escapeAttr(str){
  return (str || '').replace(/"/g, '&quot;');
}
function formatDate(iso){
  if(!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function stubCardHtml(e){
  const posterHtml = e.poster
    ? `<img class="stub-poster" src="${escapeAttr(e.poster)}" alt="">`
    : `<div class="stub-poster-fallback">🎬</div>`;
  return `
    <div class="stub" data-title="${escapeAttr(e.title)}" data-year="${escapeAttr(e.year)}">
      ${posterHtml}
      <div class="stub-main">
        <div class="stub-title-row">
          <p class="stub-title">${escapeHtml(e.title)}</p>
          <span class="stub-year">${escapeHtml(e.year)}</span>
          ${e.rewatch ? '<span class="stub-rewatch">rewatch</span>' : ''}
        </div>
        ${e.review ? `<p class="stub-review-preview">${escapeHtml(e.review)}</p>` : ''}
      </div>
      <div class="stub-meta">
        <span class="stub-date">${formatDate(e.date)}</span>
        ${sprocketDisplay(e.rating)}
      </div>
    </div>`;
}

function attachStubClicks(container){
  container.querySelectorAll('.stub').forEach(el => {
    el.addEventListener('click', () => openFilmModal(el.dataset.title, el.dataset.year));
  });
}

function renderHome(){
  const entries = store.all();
  document.getElementById('heroTotal').textContent = entries.length;
  document.getElementById('heroReelNo').textContent = String(entries.length + 1).padStart(3, '0');

  const thisYear = new Date().getFullYear();
  document.getElementById('statYearLabel').textContent = thisYear;
  document.getElementById('statThisYear').textContent =
    entries.filter(e => (e.date || '').startsWith(String(thisYear))).length;

  const rated = entries.filter(e => e.rating > 0);
  document.getElementById('statAvg').textContent =
    rated.length ? (rated.reduce((s, e) => s + e.rating, 0) / rated.length).toFixed(1) : '—';

  document.getElementById('statRewatch').textContent = entries.filter(e => e.rewatch).length;

  const recent = [...entries].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5);
  const recentList = document.getElementById('recentList');
  recentList.innerHTML = recent.map(stubCardHtml).join('') ||
    `<div class="empty-state"><p>No films logged yet.</p><p class="empty-sub">Log the last thing you watched to start your reel.</p></div>`;
  attachStubClicks(recentList);
}

function renderDiary(){
  const entries = store.all();
  const search = (document.getElementById('diarySearch').value || '').toLowerCase();
  const sort = document.getElementById('diarySort').value;

  let filtered = entries.filter(e => e.title.toLowerCase().includes(search));
  filtered.sort((a, b) => {
    if(sort === 'watched-desc') return (b.date || '').localeCompare(a.date || '');
    if(sort === 'watched-asc') return (a.date || '').localeCompare(b.date || '');
    if(sort === 'rating-desc') return b.rating - a.rating;
    if(sort === 'rating-asc') return a.rating - b.rating;
    return 0;
  });

  const list = document.getElementById('diaryList');
  const empty = document.getElementById('diaryEmpty');
  if(filtered.length === 0){
    list.innerHTML = '';
    empty.hidden = false;
  }else{
    empty.hidden = true;
    list.innerHTML = filtered.map(stubCardHtml).join('');
    attachStubClicks(list);
  }
}

function renderFilms(){
  const entries = store.all();
  const search = (document.getElementById('filmsSearch').value || '').toLowerCase();

  const byFilm = new Map();
  entries.forEach(e => {
    const key = `${e.title}::${e.year}`;
    if(!byFilm.has(key)) byFilm.set(key, []);
    byFilm.get(key).push(e);
  });

  let films = [...byFilm.entries()]
    .map(([key, list]) => {
      const latest = list.sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
      return { title: latest.title, year: latest.year, poster: list.find(e => e.poster)?.poster, count: list.length };
    })
    .filter(f => f.title.toLowerCase().includes(search));

  const grid = document.getElementById('filmsGrid');
  const empty = document.getElementById('filmsEmpty');
  if(films.length === 0){
    grid.innerHTML = '';
    empty.hidden = false;
  }else{
    empty.hidden = true;
    grid.innerHTML = films.map(f => `
      <div class="film-card" data-title="${escapeAttr(f.title)}" data-year="${escapeAttr(f.year)}">
        ${f.poster
          ? `<img class="film-card-poster" src="${escapeAttr(f.poster)}" alt="">`
          : `<div class="film-card-poster-fallback">${escapeHtml(f.title)}</div>`}
        <div class="film-card-body">
          <p class="film-card-title">${escapeHtml(f.title)}${f.count > 1 ? ` <span class="film-card-year">×${f.count}</span>` : ''}</p>
          <p class="film-card-year">${escapeHtml(f.year)}</p>
        </div>
      </div>`).join('');
    grid.querySelectorAll('.film-card').forEach(el => {
      el.addEventListener('click', () => openFilmModal(el.dataset.title, el.dataset.year));
    });
  }
}

function renderStats(){
  const entries = store.all();

  // rating distribution across 0.5 – 5.0
  const dist = document.getElementById('ratingDist');
  const buckets = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5];
  const rated = entries.filter(e => e.rating > 0);
  const max = Math.max(1, ...buckets.map(b => rated.filter(e => e.rating === b).length));
  dist.innerHTML = buckets.map(b => {
    const count = rated.filter(e => e.rating === b).length;
    const pct = (count / max) * 100;
    return `
      <div class="rating-dist-row">
        <span class="rating-dist-label">${b.toFixed(1)} ★</span>
        <div class="rating-dist-bar-track"><div class="rating-dist-bar" style="width:${pct}%"></div></div>
        <span class="rating-dist-count">${count}</span>
      </div>`;
  }).join('');

  // top rated
  const top = [...rated].sort((a, b) => b.rating - a.rating).slice(0, 6);
  document.getElementById('topRated').innerHTML = top.length
    ? top.map(e => `
        <div class="top-rated-item">
          <span class="top-rated-name">${escapeHtml(e.title)} <span class="top-rated-year">${escapeHtml(e.year)}</span></span>
          ${sprocketDisplay(e.rating)}
        </div>`).join('')
    : `<p class="empty-sub" style="color:var(--text-muted)">Rate a few films to see your favorites here.</p>`;

  // by year
  const byYear = {};
  entries.forEach(e => {
    const y = (e.date || '').slice(0, 4);
    if(!y) return;
    byYear[y] = (byYear[y] || 0) + 1;
  });
  const years = Object.keys(byYear).sort();
  const yearMax = Math.max(1, ...years.map(y => byYear[y]));
  document.getElementById('yearBreakdown').innerHTML = years.length
    ? years.map(y => `
        <div class="year-col">
          <span class="year-bar-count">${byYear[y]}</span>
          <div class="year-bar" style="height:${(byYear[y] / yearMax) * 120}px"></div>
          <span class="year-bar-label">${y}</span>
        </div>`).join('')
    : `<p class="empty-sub" style="color:var(--text-muted)">No dated entries yet.</p>`;
}

function renderAll(){
  renderHome();
  renderDiary();
  renderFilms();
  renderStats();
}

document.getElementById('diarySearch').addEventListener('input', renderDiary);
document.getElementById('diarySort').addEventListener('change', renderDiary);
document.getElementById('filmsSearch').addEventListener('input', renderFilms);

/* ============================================================
   INIT
   ============================================================ */
(function init(){
  const startView = views.includes(window.location.hash.replace('#', ''))
    ? window.location.hash.replace('#', '')
    : 'home';
  navigate(startView);

  // Seed a couple of example entries on first-ever visit so the UI isn't empty.
  if(store.all().length === 0 && !localStorage.getItem('frame.seeded')){
    localStorage.setItem('frame.seeded', '1');
  }
})();
