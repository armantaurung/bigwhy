
// ——— SCORE BUTTONS ———
const scoreLabels = {1:'Gagal',2:'Kurang',3:'Cukup',4:'Baik',5:'Excellent'};
const scoreCls = {1:'color:var(--red);background:var(--red-bg)',2:'color:#a06020;background:#fff5e6',3:'color:var(--yellow);background:var(--yellow-bg)',4:'color:var(--blue);background:var(--blue-bg)',5:'color:var(--green);background:var(--green-bg)'};
const scores = {};

document.querySelectorAll('.score-btns').forEach(wrap => {
  const id = wrap.dataset.id;
  for(let i=1;i<=5;i++){
    const b = document.createElement('button');
    b.className = 'sb'; b.textContent = i; b.type = 'button';
    b.onclick = () => pickScore(id, i);
    wrap.appendChild(b);
  }
});

function pickScore(id, val) {
  scores[id] = val;
  const wrap = document.querySelector(`.score-btns[data-id="${id}"]`);
  if(!wrap) return;
  wrap.querySelectorAll('.sb').forEach((b,i) => { b.className = 'sb' + (i+1===val ? ` s${val}` : ''); });
  const tag = document.getElementById(id+'-tag');
  if(tag) { tag.textContent = scoreLabels[val]; tag.style.cssText = scoreCls[val]+';padding:2px 8px;border-radius:20px;'; }
  autoSave(); updateProgress();
}

// ——— STATUS PILLS (Q) ———
function setSt(id, btn, val) {
  document.getElementById(id).value = val;
  btn.parentElement.querySelectorAll('.spill').forEach(b => b.className = 'spill');
  btn.classList.add(val);
  autoSave();
}

// ——— HABIT TRACKER ———

// Semua habit (default + custom) disimpan dalam satu array
// Setiap item: { key, name, cat, isDefault }
const DEFAULT_HABITS = [
  {key:'sholat-subuh',  name:'Sholat Subuh',            cat:'spiritual'},
  {key:'sholat-duha',   name:'Sholat Duha',             cat:'spiritual'},
  {key:'sholat-dzuhur', name:'Sholat Dzuhur',           cat:'spiritual'},
  {key:'sholat-ashar',  name:'Sholat Ashar',            cat:'spiritual'},
  {key:'sholat-maghrib',name:'Sholat Maghrib',          cat:'spiritual'},
  {key:'sholat-isya',   name:'Sholat Isya',             cat:'spiritual'},
  {key:'baca-quran',    name:'Baca Quran',              cat:'spiritual'},
  {key:'dzikir-pagi',   name:'Dzikir Pagi',             cat:'spiritual'},
  {key:'dzikir-sore',   name:'Dzikir Sore',             cat:'spiritual'},
  {key:'dakwah',        name:'Dakwah / Konten Islami',  cat:'spiritual'},
  {key:'olahraga',      name:'Olahraga',                cat:'health'},
  {key:'air',           name:'Minum Air 8 Gelas',       cat:'health'},
  {key:'belajar',       name:'Belajar Skill Baru',      cat:'prod'},
  {key:'bisnis',        name:'Kerja Bisnis / Freelance',cat:'prod'},
  {key:'keuangan',      name:'Catat Keuangan',          cat:'prod'},
  {key:'keluarga',      name:'Quality Time Keluarga',   cat:'fam'},
  {key:'syukur',        name:'Jurnal Syukur',           cat:'fam'},
];

// allHabits = DEFAULT_HABITS yang belum dihapus + habit custom
// Disimpan di localStorage agar persistent
let allHabits = [];
let customHabits = []; // hanya untuk gatherAll compatibility
let habitState = {};

// Data historis: { 'YYYY-MM-DD': { habits: {key:bool,...}, pct: 0-100 } }
let habitHistory = {};

function todayKey() {
  return new Date().toISOString().slice(0,10);
}

function allHabitKeys() {
  return allHabits.map(h => h.key);
}

// ── Render semua habit ke DOM ──
const CAT_CONFIG = {
  spiritual: { label:'🕌 Ibadah & Spiritual',    id:'grp-spiritual' },
  health:    { label:'💪 Kesehatan & Fisik',      id:'grp-health'   },
  prod:      { label:'🚀 Produktivitas & Bisnis', id:'grp-prod'     },
  fam:       { label:'❤️ Keluarga & Jiwa',        id:'grp-fam'      },
  custom:    { label:'⭐ Lainnya',                id:'grp-custom'   },
};

function renderAllHabits() {
  const wrap = document.getElementById('tracker-all-habits');
  if(!wrap) return;
  wrap.innerHTML = '';

  const groups = {};
  allHabits.forEach(h => {
    const c = h.cat || 'custom';
    if(!groups[c]) groups[c] = [];
    groups[c].push(h);
  });

  const catOrder = ['spiritual','health','prod','fam','custom'];
  catOrder.forEach(cat => {
    const list = groups[cat];
    if(!list || list.length === 0) return;
    const cfg = CAT_CONFIG[cat];

    const head = document.createElement('div');
    head.className = 'tracker-section-head';
    head.innerHTML = `<span>${cfg.label}</span><span class="section-habit-count">${list.length} habit</span>`;
    wrap.appendChild(head);

    const grpDiv = document.createElement('div');
    grpDiv.id = cfg.id;
    grpDiv.dataset.cat = cat;
    list.forEach(h => grpDiv.appendChild(buildHabitRow(h)));
    wrap.appendChild(grpDiv);
    initDragDrop(grpDiv);
  });

  // Restore checked state
  Object.entries(habitState).forEach(([key, val]) => {
    if(!val) return;
    const chk = document.getElementById('chk-'+key);
    const name = document.getElementById('name-'+key);
    if(chk) chk.classList.add('done');
    if(name) name.classList.add('done');
  });
  updateAllStreaks();
}

function buildHabitRow(h) {
  const row = document.createElement('div');
  row.className = 'habit-row';
  row.id = 'row-' + h.key;
  row.dataset.key = h.key;
  row.draggable = true;

  // Checkbox
  const chk = document.createElement('div');
  chk.className = 'habit-check';
  chk.id = 'chk-' + h.key;
  chk.textContent = '✓';
  chk.onclick = (e) => { e.stopPropagation(); toggleHabit(h.key, row); };

  // Name span (normal mode)
  const nameEl = document.createElement('div');
  nameEl.className = 'habit-name';
  nameEl.id = 'name-' + h.key;
  nameEl.textContent = h.name;

  // Streak
  const streak = document.createElement('div');
  streak.className = 'habit-streak';
  streak.id = 'str-' + h.key;

  // Actions group (edit, delete)
  const actions = document.createElement('div');
  actions.className = 'habit-actions';

  const editBtn = document.createElement('button');
  editBtn.className = 'habit-action-btn edit';
  editBtn.title = 'Edit nama';
  editBtn.textContent = '✎';
  editBtn.onclick = (e) => { e.stopPropagation(); startEditHabit(h.key, row, nameEl, actions); };

  const delBtn = document.createElement('button');
  delBtn.className = 'habit-action-btn del';
  delBtn.title = 'Hapus habit';
  delBtn.textContent = '×';
  delBtn.onclick = (e) => { e.stopPropagation(); deleteHabit(h.key); };

  actions.appendChild(editBtn);
  actions.appendChild(delBtn);

  // Drag handle
  const handle = document.createElement('div');
  handle.className = 'drag-handle';
  handle.innerHTML = '⠿';
  handle.title = 'Drag untuk pindahkan';

  row.appendChild(handle);
  row.appendChild(chk);
  row.appendChild(nameEl);
  row.appendChild(streak);
  row.appendChild(actions);

  return row;
}

// ── Edit inline ──
function startEditHabit(key, row, nameEl, actions) {
  // Ganti nama span → input
  const oldName = nameEl.textContent;
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'habit-name-input';
  input.value = oldName;
  nameEl.replaceWith(input);
  input.focus();
  input.select();

  // Ganti tombol edit → save
  const saveBtn = document.createElement('button');
  saveBtn.className = 'habit-action-btn';
  saveBtn.title = 'Simpan';
  saveBtn.textContent = '✓';
  saveBtn.style.color = 'var(--green)';

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'habit-action-btn';
  cancelBtn.title = 'Batal';
  cancelBtn.textContent = '✕';

  const editBtn = actions.querySelector('.edit');
  editBtn.replaceWith(saveBtn);
  actions.style.opacity = '1';

  function saveEdit() {
    const newName = input.value.trim();
    if(newName) {
      const habit = allHabits.find(h => h.key === key);
      if(habit) habit.name = newName;
      saveHabitList(); autoSave();
    }
    const restored = document.createElement('div');
    restored.className = 'habit-name';
    restored.id = 'name-' + key;
    restored.textContent = newName || oldName;
    input.replaceWith(restored);
    saveBtn.replaceWith(editBtn);
    actions.style.opacity = '';
    showToast('✓ Habit diperbarui');
  }

  function cancelEdit() {
    const restored = document.createElement('div');
    restored.className = 'habit-name';
    restored.id = 'name-' + key;
    restored.textContent = oldName;
    input.replaceWith(restored);
    saveBtn.replaceWith(editBtn);
    actions.style.opacity = '';
  }

  saveBtn.onclick  = (e) => { e.stopPropagation(); saveEdit(); };
  cancelBtn.onclick = (e) => { e.stopPropagation(); cancelEdit(); };
  actions.appendChild(cancelBtn);

  input.onkeydown = (e) => {
    e.stopPropagation();
    if(e.key === 'Enter') saveEdit();
    if(e.key === 'Escape') cancelEdit();
  };
  input.onclick = (e) => e.stopPropagation();
}

// ── Drag & Drop (HTML5 + Touch) ──
let dragSrcKey = null;
let dragSrcGroup = null;

function initDragDrop(grpDiv) {
  grpDiv.addEventListener('dragstart', e => {
    const row = e.target.closest('.habit-row');
    if(!row) return;
    dragSrcKey = row.dataset.key;
    dragSrcGroup = grpDiv;
    row.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragSrcKey);
  });

  grpDiv.addEventListener('dragend', e => {
    grpDiv.querySelectorAll('.habit-row').forEach(r => {
      r.classList.remove('dragging','drag-over');
    });
  });

  grpDiv.addEventListener('dragover', e => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const row = e.target.closest('.habit-row');
    grpDiv.querySelectorAll('.habit-row').forEach(r => r.classList.remove('drag-over'));
    if(row && row.dataset.key !== dragSrcKey) row.classList.add('drag-over');
  });

  grpDiv.addEventListener('dragleave', e => {
    const row = e.target.closest('.habit-row');
    if(row) row.classList.remove('drag-over');
  });

  grpDiv.addEventListener('drop', e => {
    e.preventDefault();
    const targetRow = e.target.closest('.habit-row');
    if(!targetRow || !dragSrcKey || targetRow.dataset.key === dragSrcKey) return;

    const targetKey = targetRow.dataset.key;
    const srcIdx = allHabits.findIndex(h => h.key === dragSrcKey);
    const tgtIdx = allHabits.findIndex(h => h.key === targetKey);
    if(srcIdx < 0 || tgtIdx < 0) return;

    // Move in array
    const [moved] = allHabits.splice(srcIdx, 1);
    allHabits.splice(tgtIdx, 0, moved);

    saveHabitList();
    renderAllHabits();
    // Restore checked state
    Object.entries(habitState).forEach(([k,v])=>{
      if(!v) return;
      const chk = document.getElementById('chk-'+k);
      const nm  = document.getElementById('name-'+k);
      if(chk) chk.classList.add('done');
      if(nm)  nm.classList.add('done');
    });
    updateAllStreaks();
    autoSave();
  });

  // ── Touch drag support ──
  let touchSrcRow = null, touchClone = null, touchOffX = 0, touchOffY = 0;

  grpDiv.addEventListener('touchstart', e => {
    const handle = e.target.closest('.drag-handle');
    if(!handle) return;
    const row = handle.closest('.habit-row');
    if(!row) return;
    touchSrcRow = row;
    dragSrcKey = row.dataset.key;
    const rect = row.getBoundingClientRect();
    touchOffX = e.touches[0].clientX - rect.left;
    touchOffY = e.touches[0].clientY - rect.top;

    touchClone = row.cloneNode(true);
    touchClone.style.cssText = `position:fixed;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;
      pointer-events:none;z-index:9000;opacity:.85;box-shadow:0 8px 24px rgba(0,0,0,.2);
      background:white;border:1px solid var(--paper-border);border-radius:var(--rs);`;
    document.body.appendChild(touchClone);
    row.style.opacity = '.3';
    e.preventDefault();
  }, { passive: false });

  grpDiv.addEventListener('touchmove', e => {
    if(!touchClone) return;
    const t = e.touches[0];
    touchClone.style.left = (t.clientX - touchOffX) + 'px';
    touchClone.style.top  = (t.clientY - touchOffY) + 'px';

    // Highlight target
    grpDiv.querySelectorAll('.habit-row').forEach(r => r.classList.remove('drag-over'));
    const el = document.elementFromPoint(t.clientX, t.clientY);
    const targetRow = el?.closest('.habit-row');
    if(targetRow && targetRow !== touchSrcRow) targetRow.classList.add('drag-over');
    e.preventDefault();
  }, { passive: false });

  grpDiv.addEventListener('touchend', e => {
    if(!touchClone) return;
    const t = e.changedTouches[0];
    touchClone.remove(); touchClone = null;
    if(touchSrcRow) touchSrcRow.style.opacity = '';

    grpDiv.querySelectorAll('.habit-row').forEach(r => r.classList.remove('drag-over'));

    const el = document.elementFromPoint(t.clientX, t.clientY);
    const targetRow = el?.closest('.habit-row');
    if(targetRow && dragSrcKey && targetRow.dataset.key !== dragSrcKey) {
      const srcIdx = allHabits.findIndex(h => h.key === dragSrcKey);
      const tgtIdx = allHabits.findIndex(h => h.key === targetRow.dataset.key);
      if(srcIdx >= 0 && tgtIdx >= 0) {
        const [moved] = allHabits.splice(srcIdx, 1);
        allHabits.splice(tgtIdx, 0, moved);
        saveHabitList(); renderAllHabits();
        Object.entries(habitState).forEach(([k,v])=>{
          if(!v) return;
          const chk = document.getElementById('chk-'+k);
          const nm  = document.getElementById('name-'+k);
          if(chk) chk.classList.add('done');
          if(nm)  nm.classList.add('done');
        });
        updateAllStreaks();
        autoSave();
      }
    }
    touchSrcRow = null; dragSrcKey = null;
  });
}

// ── Tanggal yang sedang dilihat (offset dari hari ini) ──
let viewDateOffset = 0; // 0 = hari ini, -1 = kemarin, dst

function viewDateKey(offset) {
  offset = (offset === undefined) ? viewDateOffset : offset;
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0,10);
}

function isViewingToday() { return viewDateOffset === 0; }

function navDate(delta) {
  const newOffset = viewDateOffset + delta;
  if(newOffset > 0) return; // tidak bisa ke masa depan
  viewDateOffset = newOffset;
  loadDateState();
  renderDateNav();
  renderMiniCal();
  updateTrackerProgress();
}

function loadDateState() {
  const dk = viewDateKey();
  const dayData = habitHistory[dk];
  // Reset habitState ke data hari yang dipilih
  const keys = allHabitKeys();
  keys.forEach(k => { habitState[k] = !!(dayData?.habits?.[k]); });
  // Restore UI
  renderAllHabits();
  Object.entries(habitState).forEach(([k,v]) => {
    const chk = document.getElementById('chk-'+k);
    const nm  = document.getElementById('name-'+k);
    if(chk) v ? chk.classList.add('done') : chk.classList.remove('done');
    if(nm)  v ? nm.classList.add('done')  : nm.classList.remove('done');
  });
  // Tampilkan banner jika bukan hari ini
  renderPastBanner();
  // Load mood & catatan jika ada
  const mood = dayData?.mood || '';
  document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('active'));
  if(mood) {
    const moodBtn = document.querySelector(`.mood-btn[onclick*="${mood}"]`);
    if(moodBtn) moodBtn.classList.add('active');
    const moodEl = document.getElementById('tc-mood');
    if(moodEl) moodEl.value = mood;
  }
  const hiEl = document.getElementById('tc-highlight');
  const caEl = document.getElementById('tc-catatan');
  if(hiEl) hiEl.value = dayData?.highlight || '';
  if(caEl) caEl.value = dayData?.catatan   || '';
}

function renderPastBanner() {
  const existing = document.getElementById('past-day-banner');
  if(existing) existing.remove();
  if(isViewingToday()) return;
  const dk = viewDateKey();
  const dt = new Date(dk+'T00:00:00');
  const lbl = dt.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const banner = document.createElement('div');
  banner.id = 'past-day-banner';
  banner.className = 'past-day-banner';
  banner.innerHTML = `📅 Mengedit data hari: <strong>${lbl}</strong>`;
  const wrap = document.getElementById('tracker-all-habits');
  if(wrap?.parentNode) wrap.parentNode.insertBefore(banner, wrap);
}

function renderDateNav() {
  const dk = viewDateKey();
  const dt = new Date(dk+'T00:00:00');
  const lbl = isViewingToday() ? 'Hari Ini' :
    viewDateOffset === -1 ? 'Kemarin' :
    dt.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long'});
  const sub = isViewingToday() ?
    dt.toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'}) :
    `${Math.abs(viewDateOffset)} hari yang lalu`;
  const labelEl = document.getElementById('date-nav-label');
  const subEl   = document.getElementById('date-nav-sub');
  const nextBtn = document.getElementById('btn-nav-next');
  if(labelEl) labelEl.textContent = lbl;
  if(subEl)   subEl.textContent   = sub;
  if(nextBtn) nextBtn.disabled = isViewingToday();
  // Update subtitle halaman
  const mainSub = document.getElementById('tracker-date-label');
  if(mainSub) mainSub.textContent = dt.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
}

function renderMiniCal() {
  const wrap = document.getElementById('mini-cal');
  if(!wrap) return;
  const keys = allHabitKeys();
  const MAX_SHOW = 3; // max dots per hari
  wrap.innerHTML = '';
  for(let i=-13; i<=0; i++) {
    const d = new Date(); d.setDate(d.getDate()+i);
    const dk = d.toISOString().slice(0,10);
    const isToday = (i===0);
    const isActive = (i === viewDateOffset);
    const dayData = habitHistory[dk];
    const pct = dayData?.pct || 0;
    const doneKeys = keys.filter(k => dayData?.habits?.[k]);
    const missKeys = keys.filter(k => !dayData?.habits?.[k]);

    const dayEl = document.createElement('div');
    dayEl.className = 'mini-cal-day' + (isToday?' today-cal':'') + (isActive?' active':'');
    dayEl.onclick = () => { viewDateOffset = i; loadDateState(); renderDateNav(); renderMiniCal(); updateTrackerProgress(); };

    const dayName = d.toLocaleDateString('id-ID',{weekday:'short'}).slice(0,3);
    const dayNum  = d.getDate();

    // Dots (tunjukkan max 3 done + 3 miss)
    const showDone = Math.min(doneKeys.length, MAX_SHOW);
    const showMiss = dayData ? Math.min(missKeys.length, MAX_SHOW) : 0;
    let dotsHtml = '<div class="mcd-dots">';
    for(let x=0;x<showDone;x++) dotsHtml += '<div class="mcd-dot mcd-dot-done"></div>';
    for(let x=0;x<showMiss;x++) dotsHtml += '<div class="mcd-dot mcd-dot-miss"></div>';
    dotsHtml += '</div>';

    dayEl.innerHTML = `
      <div class="mcd-name">${dayName}</div>
      <div class="mcd-num">${dayNum}</div>
      ${dotsHtml}
      <div class="mcd-pct">${dayData ? pct+'%' : '—'}</div>
    `;
    wrap.appendChild(dayEl);
  }
  // Scroll ke active
  const active = wrap.querySelector('.active');
  if(active) active.scrollIntoView({block:'nearest',inline:'center'});
}

function toggleHabit(key, row) {
  habitState[key] = !habitState[key];
  const chk = document.getElementById('chk-'+key);
  const nameEl = row ? row.querySelector('.habit-name') : null;
  if(habitState[key]) {
    if(chk) chk.classList.add('done');
    if(nameEl) nameEl.classList.add('done');
  } else {
    if(chk) chk.classList.remove('done');
    if(nameEl) nameEl.classList.remove('done');
  }
  updateTrackerProgress();
  saveHistoryDate(viewDateKey());
  renderMiniCal();
  autoSave();
}

function deleteHabit(key) {
  if(allHabits.length <= 1) { showToast('Minimal 1 habit harus ada'); return; }
  const row = document.getElementById('row-'+key);
  if(row) {
    row.style.opacity = '0';
    row.style.transform = 'translateX(8px)';
    row.style.transition = 'all .2s';
    setTimeout(() => {
      allHabits = allHabits.filter(h => h.key !== key);
      delete habitState[key];
      renderAllHabits();
      updateTrackerProgress();
      saveHabitList();
      autoSave();
    }, 200);
  }
}

function updateTrackerProgress() {
  const keys = allHabitKeys();
  const done = keys.filter(k => habitState[k]).length;
  const total = keys.length;
  const pct = total > 0 ? Math.round((done/total)*100) : 0;
  const numEl = document.getElementById('tc-num');
  const totEl = document.getElementById('tc-total');
  const pctEl = document.getElementById('tc-pct');
  const barEl = document.getElementById('tc-bar');
  const msgEl = document.getElementById('tc-msg');
  if(numEl) numEl.textContent = done;
  if(totEl) totEl.textContent = total;
  if(pctEl) pctEl.textContent = pct+'%';
  if(barEl) barEl.style.width = pct+'%';
  const msgs = ['Mulai dengan Bismillah 🌙','Terus bergerak, jangan berhenti! 💪','Setengah perjalanan sudah lewat! 🔥','Hampir sempurna, pertahankan! ⚡','MasyaAllah! Hari yang luar biasa! 🌟'];
  if(msgEl) msgEl.textContent = msgs[pct<20?0:pct<40?1:pct<60?2:pct<90?3:4];
  const circle = document.querySelector('.tracker-circle');
  if(circle) circle.style.borderColor = pct<40?'var(--paper-border)':pct<80?'var(--accent)':'var(--green)';
  updateAllStreaks();
}

function saveHistoryToday() { saveHistoryDate(viewDateKey()); }

function saveHistoryDate(dk) {
  const keys = allHabitKeys();
  const done = keys.filter(k => habitState[k]).length;
  const pct  = keys.length > 0 ? Math.round((done/keys.length)*100) : 0;
  const existing = habitHistory[dk] || {};
  habitHistory[dk] = {
    ...existing,
    habits: {...habitState},
    pct,
    mood:      existing.mood      || '',
    highlight: existing.highlight || '',
    catatan:   existing.catatan   || '',
  };
  try { localStorage.setItem('habit-history-v1', JSON.stringify(habitHistory)); } catch(e){}
}

function loadHistory() {
  try {
    const raw = localStorage.getItem('habit-history-v1');
    if(raw) habitHistory = JSON.parse(raw);
  } catch(e) {}
}

// Simpan daftar habit (termasuk perubahan add/delete)
function saveHabitList() {
  try { localStorage.setItem('habit-list-v1', JSON.stringify(allHabits)); } catch(e){}
}

function loadHabitList() {
  try {
    const raw = localStorage.getItem('habit-list-v1');
    if(raw) {
      const saved = JSON.parse(raw);
      if(saved && saved.length > 0) { allHabits = saved; return; }
    }
  } catch(e) {}
  // Default: pakai DEFAULT_HABITS
  allHabits = DEFAULT_HABITS.map(h => ({...h, isDefault: true}));
}

// ── Streak ──
function calcStreak(key) {
  const d = new Date(); let streak = 0;
  for(let i=0; i<365; i++) {
    const k = d.toISOString().slice(0,10);
    const dayData = habitHistory[k];
    if(dayData && dayData.habits && dayData.habits[key]) { streak++; }
    else if(k !== todayKey()) { break; }
    d.setDate(d.getDate()-1);
  }
  return streak;
}

function updateAllStreaks() {
  allHabitKeys().forEach(key => {
    const el = document.getElementById('str-'+key);
    if(!el) return;
    const s = calcStreak(key);
    el.textContent = s > 0 ? `🔥${s}` : '';
  });
}

// ── Add habit modal ──
function closeAddHabitModal() {
  document.getElementById('add-habit-modal').style.display = 'none';
}

function openAddHabitModal() {
  document.getElementById('new-habit-name').value = '';
  document.getElementById('new-habit-cat').value = 'spiritual';
  document.getElementById('add-habit-modal').style.display = 'flex';
  setTimeout(() => document.getElementById('new-habit-name').focus(), 100);
}

function confirmAddHabit() {
  const name = document.getElementById('new-habit-name').value.trim();
  const cat  = document.getElementById('new-habit-cat').value;
  if(!name) { document.getElementById('new-habit-name').focus(); return; }
  const key = 'custom-' + Date.now();
  const newHabit = { key, name, cat, isDefault: false };
  allHabits.push(newHabit);
  customHabits.push(newHabit); // compatibility
  renderAllHabits();
  updateTrackerProgress();
  saveHabitList();
  document.getElementById('add-habit-modal').style.display = 'none';
  autoSave();
  showToast('✓ Habit "' + name + '" ditambahkan');
}

// ── Tracker sub-tabs ──
let currentPeriod = 'daily';

function switchTrackerTab(tab, btn) {
  document.querySelectorAll('.tracker-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('tpanel-today').style.display = tab==='today' ? 'block' : 'none';
  document.getElementById('tpanel-chart').style.display = tab==='chart' ? 'block' : 'none';
  if(tab==='chart') renderCharts();
  if(tab==='today') { renderDateNav(); renderMiniCal(); }
}

function setPeriod(p, btn) {
  currentPeriod = p;
  document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderCharts();
}

// ── Helper: get days based on period ──
function getDaysForPeriod(period) {
  const today = new Date();
  const allKeys = Object.keys(habitHistory).sort();
  let days = [];

  if(period === 'daily') {
    for(let i=29;i>=0;i--) {
      const d = new Date(today); d.setDate(d.getDate()-i);
      days.push(d.toISOString().slice(0,10));
    }
  } else if(period === 'weekly') {
    for(let i=11;i>=0;i--) {
      const d = new Date(today); d.setDate(d.getDate()-i*7);
      days.push(d.toISOString().slice(0,10));
    }
  } else if(period === 'monthly') {
    for(let i=11;i>=0;i--) {
      const d = new Date(today.getFullYear(), today.getMonth()-i, 1);
      days.push(d.toISOString().slice(0,10));
    }
  } else if(period === 'yearly') {
    for(let i=4;i>=0;i--) {
      const d = new Date(today.getFullYear()-i, 0, 1);
      days.push(d.toISOString().slice(0,10));
    }
  } else if(period === 'all') {
    if(allKeys.length === 0) {
      days = [todayKey()];
    } else {
      // Semua hari sejak hari pertama ada data
      const first = new Date(allKeys[0]+'T00:00:00');
      let cur = new Date(first);
      while(cur <= today) {
        days.push(cur.toISOString().slice(0,10));
        cur.setDate(cur.getDate()+1);
      }
    }
  }
  return days;
}

// Aggregate data per period — returns {labels, data[]}
function aggregateData(period) {
  const today = new Date();
  const allHistKeys = Object.keys(habitHistory).sort();

  if(period === 'daily') {
    const days = getDaysForPeriod('daily');
    return {
      labels: days.map(d => new Date(d+'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short'})),
      data:   days.map(d => habitHistory[d]?.pct || 0),
      days
    };
  }

  if(period === 'weekly') {
    const weeks = [];
    for(let i=11;i>=0;i--) {
      const end = new Date(today); end.setDate(end.getDate()-i*7);
      const start = new Date(end); start.setDate(end.getDate()-6);
      const wDays = [];
      let cur = new Date(start);
      while(cur <= end) { wDays.push(cur.toISOString().slice(0,10)); cur.setDate(cur.getDate()+1); }
      const vals = wDays.map(d => habitHistory[d]?.pct || 0).filter((_,i2)=>habitHistory[wDays[i2]]);
      const avg  = vals.length ? Math.round(vals.reduce((a,b)=>a+b,0)/vals.length) : 0;
      weeks.push({
        label: `${start.toLocaleDateString('id-ID',{day:'numeric',month:'short'})}`,
        avg, wDays
      });
    }
    return { labels: weeks.map(w=>w.label), data: weeks.map(w=>w.avg), days: weeks.map(w=>w.wDays[w.wDays.length-1]) };
  }

  if(period === 'monthly') {
    const months = [];
    for(let i=11;i>=0;i--) {
      const y = today.getFullYear(), m = today.getMonth()-i;
      const dt = new Date(y, m, 1);
      const endDt = new Date(y, m+1, 0);
      const mDays = [];
      let cur = new Date(dt);
      while(cur <= endDt) { mDays.push(cur.toISOString().slice(0,10)); cur.setDate(cur.getDate()+1); }
      const vals = mDays.map(d => habitHistory[d]?.pct || 0).filter((_,i2)=>habitHistory[mDays[i2]]);
      const avg  = vals.length ? Math.round(vals.reduce((a,b)=>a+b,0)/vals.length) : 0;
      months.push({ label: dt.toLocaleDateString('id-ID',{month:'short',year:'2-digit'}), avg, lastDay: endDt.toISOString().slice(0,10) });
    }
    return { labels: months.map(m=>m.label), data: months.map(m=>m.avg), days: months.map(m=>m.lastDay) };
  }

  if(period === 'yearly') {
    const years = [];
    for(let i=4;i>=0;i--) {
      const y = today.getFullYear()-i;
      const yDays = allHistKeys.filter(d => d.startsWith(y+''));
      const vals  = yDays.map(d => habitHistory[d]?.pct || 0).filter((_,i2)=>habitHistory[yDays[i2]]);
      const avg   = vals.length ? Math.round(vals.reduce((a,b)=>a+b,0)/vals.length) : 0;
      years.push({ label: y+'', avg, lastDay: y+'-12-31' });
    }
    return { labels: years.map(y=>y.label), data: years.map(y=>y.avg), days: years.map(y=>y.lastDay) };
  }

  if(period === 'all') {
    if(allHistKeys.length === 0) return { labels: ['Hari ini'], data: [0], days: [todayKey()] };
    // Group per bulan
    const monthMap = {};
    allHistKeys.forEach(d => {
      const ym = d.slice(0,7);
      if(!monthMap[ym]) monthMap[ym] = [];
      monthMap[ym].push(d);
    });
    const sortedYMs = Object.keys(monthMap).sort();
    const labels = sortedYMs.map(ym => {
      const dt = new Date(ym+'-01T00:00:00');
      return dt.toLocaleDateString('id-ID',{month:'short',year:'2-digit'});
    });
    const data = sortedYMs.map(ym => {
      const dArr = monthMap[ym];
      const vals = dArr.map(d => habitHistory[d]?.pct || 0);
      return Math.round(vals.reduce((a,b)=>a+b,0)/vals.length);
    });
    const days = sortedYMs.map(ym => monthMap[ym][monthMap[ym].length-1]);
    return { labels, data, days };
  }

  return { labels: [], data: [], days: [] };
}

// Aggregate per-habit data for period
function aggregateHabitData(period, key) {
  const agg = aggregateData(period);
  const habitData = agg.days.map(d => {
    if(period === 'daily') return habitHistory[d]?.habits?.[key] ? 100 : 0;

    // For weekly/monthly/yearly/all: count proportion of days done
    const ref = habitHistory[d];
    if(!ref) return 0;

    // Find all days in the period containing this anchor day
    let periodDays = [];
    if(period === 'weekly') {
      for(let i=6;i>=0;i--) { const dd = new Date(d+'T00:00:00'); dd.setDate(dd.getDate()-i); periodDays.push(dd.toISOString().slice(0,10)); }
    } else if(period === 'monthly') {
      const ym = d.slice(0,7);
      periodDays = Object.keys(habitHistory).filter(k2 => k2.startsWith(ym));
    } else if(period === 'yearly') {
      const y = d.slice(0,4);
      periodDays = Object.keys(habitHistory).filter(k2 => k2.startsWith(y));
    } else {
      const ym = d.slice(0,7);
      periodDays = Object.keys(habitHistory).filter(k2 => k2.startsWith(ym));
    }
    const done  = periodDays.filter(dd => habitHistory[dd]?.habits?.[key]).length;
    const total = periodDays.length;
    return total > 0 ? Math.round((done/total)*100) : 0;
  });
  return { labels: agg.labels, data: habitData };
}

// ── PERIOD LABELS ──
const PERIOD_LABELS = {
  daily:   'Harian (30 Hari Terakhir)',
  weekly:  'Mingguan (12 Minggu Terakhir)',
  monthly: 'Bulanan (12 Bulan Terakhir)',
  yearly:  'Tahunan (5 Tahun Terakhir)',
  all:     'Keseluruhan (Semua Data)',
};

// ── RENDER ALL CHARTS ──
function renderCharts() {
  renderStatCards();
  renderMainChart();
  renderAllHabitsChart();
  renderHeatmap();
  renderHistoryTable();
}

// Stat cards - 4 kartu ringkasan
function renderStatCards() {
  const keys = allHabitKeys();
  const allHistKeys = Object.keys(habitHistory);

  // Total hari ada data
  const totalDays = allHistKeys.length;

  // Best streak (habit dengan streak terpanjang saat ini)
  const streaks = keys.map(k => calcStreak(k));
  const maxStreak = Math.max(...streaks, 0);
  const bestHabitIdx = streaks.indexOf(maxStreak);
  const bestHabitName = bestHabitIdx >= 0 ? (allHabits[bestHabitIdx]?.name || '-') : '-';

  // Rata-rata % semua waktu
  const allPcts = allHistKeys.map(d => habitHistory[d]?.pct || 0);
  const overallAvg = allPcts.length ? Math.round(allPcts.reduce((a,b)=>a+b,0)/allPcts.length) : 0;

  // Hari sempurna 100%
  const perfectDays = allHistKeys.filter(d => (habitHistory[d]?.pct||0)===100).length;

  // Habit paling konsisten (sepanjang waktu)
  const consistencies = keys.map(k => {
    if(!allHistKeys.length) return 0;
    const done = allHistKeys.filter(d => habitHistory[d]?.habits?.[k]).length;
    return Math.round((done/allHistKeys.length)*100);
  });
  const maxCons = Math.max(...consistencies, 0);
  const topHabitIdx = consistencies.indexOf(maxCons);
  const topHabitName = topHabitIdx >= 0 ? (allHabits[topHabitIdx]?.name || '-') : '-';

  const wrap = document.getElementById('stat-cards');
  if(!wrap) return;
  wrap.innerHTML = `
    <div class="stat-card">
      <div class="stat-card-top"><span class="stat-card-icon">🗓️</span><span class="stat-card-lbl">Total Hari Tercatat</span></div>
      <div class="stat-card-num">${totalDays}</div>
      <div class="stat-card-sub">hari dengan data</div>
    </div>
    <div class="stat-card">
      <div class="stat-card-top"><span class="stat-card-icon">📊</span><span class="stat-card-lbl">Rata-rata Keseluruhan</span></div>
      <div class="stat-card-num" style="color:${overallAvg>=80?'var(--green)':overallAvg>=50?'var(--accent)':'var(--ink)'}">${overallAvg}%</div>
      <div class="stat-card-sub">dari semua hari</div>
    </div>
    <div class="stat-card">
      <div class="stat-card-top"><span class="stat-card-icon">🔥</span><span class="stat-card-lbl">Streak Terpanjang</span></div>
      <div class="stat-card-num" style="color:var(--accent)">${maxStreak}</div>
      <div class="stat-card-sub">${bestHabitName.slice(0,20)}</div>
    </div>
    <div class="stat-card">
      <div class="stat-card-top"><span class="stat-card-icon">🏆</span><span class="stat-card-lbl">Habit Terkonsisten</span></div>
      <div class="stat-card-num" style="font-size:1rem;padding-top:3px">${topHabitName.slice(0,16)}</div>
      <div class="stat-card-sub">${maxCons}% dari semua waktu</div>
    </div>
  `;
}

// Grafik utama: persentase penyelesaian per periode
function destroyChart(canvasId) {
  const c = document.getElementById(canvasId);
  if(c && c._chartInstance) { c._chartInstance.destroy(); c._chartInstance = null; }
}

function renderMainChart() {
  const { labels, data } = aggregateData(currentPeriod);
  const canvas = document.getElementById('chart-main');
  if(!canvas) return;
  destroyChart('chart-main');
  const ctx = canvas.getContext('2d');

  const avg = data.length ? Math.round(data.reduce((a,b)=>a+b,0)/data.length) : 0;
  const titleEl = document.getElementById('chart-main-title');
  if(titleEl) titleEl.textContent = `📈 Penyelesaian — ${PERIOD_LABELS[currentPeriod]}`;

  canvas._chartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Penyelesaian (%)',
          data,
          borderColor: '#c8763a',
          backgroundColor: 'rgba(200,118,58,0.08)',
          borderWidth: 2.5,
          pointRadius: data.length <= 20 ? 4 : 2,
          pointBackgroundColor: data.map(v => v===100?'#3a7a52':v>=80?'#5aaa72':'#c8763a'),
          fill: true, tension: 0.35,
        },
        {
          label: `Rata-rata (${avg}%)`,
          data: Array(data.length).fill(avg),
          borderColor: 'rgba(74,69,62,0.25)',
          borderDash: [5,4], borderWidth: 1.5,
          pointRadius: 0, fill: false,
        }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { labels: { font:{size:11}, boxWidth:14 } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.parsed.y}%` } }
      },
      scales: {
        y: { min:0, max:100, ticks:{ callback:v=>v+'%', font:{size:10} }, grid:{color:'rgba(0,0,0,0.04)'} },
        x: { ticks:{ font:{size:9}, maxRotation:45, maxTicksLimit:15 }, grid:{display:false} }
      }
    }
  });
}

// Grafik per habit — SEMUA habit
function renderAllHabitsChart() {
  const keys = allHabitKeys();
  if(!keys.length) return;

  const names = keys.map(k => {
    const h = allHabits.find(a=>a.key===k);
    if(h) return h.name;
    const el = document.getElementById('name-'+k);
    return el ? el.textContent.trim() : k;
  });
  const periodDays = getDaysForPeriod(currentPeriod === 'all' ? 'all' : currentPeriod);

  // Hitung konsistensi tiap habit dalam periode
  const pcts = keys.map(k => {
    const validDays = periodDays.filter(d => habitHistory[d]);
    if(!validDays.length) return 0;
    const done = validDays.filter(d => habitHistory[d]?.habits?.[k]).length;
    return Math.round((done/validDays.length)*100);
  });

  const canvas = document.getElementById('chart-per-habit');
  if(!canvas) return;
  destroyChart('chart-per-habit');
  const ctx = canvas.getContext('2d');

  // Tinggi dinamis berdasarkan jumlah habit
  const barH = 28;
  const wrapEl = document.getElementById('chart-per-habit-wrap');
  const h = Math.max(200, keys.length * barH + 60);
  canvas.style.height = h + 'px';
  if(wrapEl) wrapEl.style.height = h + 'px';

  const titleEl = document.getElementById('chart-habit-title');
  if(titleEl) titleEl.textContent = `🏆 Konsistensi Per Habit — ${PERIOD_LABELS[currentPeriod]}`;

  // Sort by pct desc for better readability
  const sorted = keys.map((k,i) => ({k, name:names[i], pct:pcts[i]}))
                     .sort((a,b) => b.pct - a.pct);

  canvas._chartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: sorted.map(s => s.name.length>20 ? s.name.slice(0,18)+'…' : s.name),
      datasets: [{
        label: 'Konsistensi (%)',
        data: sorted.map(s => s.pct),
        backgroundColor: sorted.map(s => s.pct>=80?'rgba(58,122,82,0.8)':s.pct>=50?'rgba(200,118,58,0.8)':'rgba(229,223,212,0.9)'),
        borderRadius: 4,
        borderSkipped: false,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display:false },
        tooltip: { callbacks: { label: ctx => ` ${ctx.parsed.x}%` } }
      },
      scales: {
        x: { min:0, max:100, ticks:{ callback:v=>v+'%', font:{size:10} }, grid:{color:'rgba(0,0,0,0.04)'} },
        y: { ticks:{ font:{size:10} }, grid:{display:false} }
      }
    }
  });
}

// Heatmap kalender (selalu 30 hari terakhir)
function renderHeatmap() {
  const days = [];
  for(let i=29;i>=0;i--) {
    const d = new Date(); d.setDate(d.getDate()-i);
    days.push(d.toISOString().slice(0,10));
  }
  const wrap = document.getElementById('heatmap-wrap');
  if(!wrap) return;
  const today2 = todayKey();

  const rows = [];
  for(let i=0;i<days.length;i+=7) rows.push(days.slice(i,i+7));

  let html = '<div class="heatmap">';
  rows.forEach(week => {
    const from = week[0].slice(5).replace('-','/');
    const to   = week[week.length-1].slice(5).replace('-','/');
    html += `<div class="heatmap-row"><div class="heatmap-label">${from}–${to}</div><div class="heatmap-days">`;
    week.forEach(d => {
      const pct = habitHistory[d]?.pct || 0;
      const cls = pct===0?'p0':pct<=25?'p25':pct<=50?'p50':pct<=75?'p75':'p100';
      const marker = d===today2?' today-marker':'';
      const dn = new Date(d+'T00:00:00').toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short'});
      html += `<div class="hm-day ${cls}${marker}" title="${dn}: ${pct}%"></div>`;
    });
    html += '</div></div>';
  });
  html += `<div class="heatmap-legend"><span>0%</span><div class="heatmap-legend-dots">
    <div class="hm-day p0" style="width:12px;height:12px;"></div>
    <div class="hm-day p25" style="width:12px;height:12px;"></div>
    <div class="hm-day p50" style="width:12px;height:12px;"></div>
    <div class="hm-day p75" style="width:12px;height:12px;"></div>
    <div class="hm-day p100" style="width:12px;height:12px;"></div>
  </div><span>100%</span></div></div>`;
  wrap.innerHTML = html;
}

// Tabel riwayat — SEMUA habit, periode sesuai pilihan
function renderHistoryTable() {
  const keys  = allHabitKeys();
  const names = keys.map(k => allHabits.find(h=>h.key===k)?.name || k);
  const table = document.getElementById('history-table');
  if(!table) return;

  // Tentukan rentang hari yang ditampilkan
  let days = [];
  let rangeLabel = '';
  if(currentPeriod === 'daily') {
    days = [];
    for(let i=13;i>=0;i--) { const d=new Date(); d.setDate(d.getDate()-i); days.push(d.toISOString().slice(0,10)); }
    rangeLabel = '14 hari terakhir';
  } else if(currentPeriod === 'weekly') {
    days = [];
    for(let i=6;i>=0;i--) { const d=new Date(); d.setDate(d.getDate()-i*7); days.push(d.toISOString().slice(0,10)); }
    rangeLabel = '7 minggu terakhir (hari terakhir tiap minggu)';
  } else if(currentPeriod === 'monthly') {
    days = [];
    for(let i=5;i>=0;i--) { const d=new Date(new Date().getFullYear(),new Date().getMonth()-i+1,0); days.push(d.toISOString().slice(0,10)); }
    rangeLabel = '6 bulan terakhir';
  } else if(currentPeriod === 'yearly') {
    days = [];
    for(let i=4;i>=0;i--) { const d=new Date(new Date().getFullYear()-i,11,31); days.push(d.toISOString().slice(0,10)); }
    rangeLabel = '5 tahun terakhir';
  } else {
    const allK = Object.keys(habitHistory).sort().slice(-30);
    days = allK;
    rangeLabel = '30 hari terakhir dari semua data';
  }
  days = days.reverse();

  const rangeEl = document.getElementById('history-range-label');
  if(rangeEl) rangeEl.textContent = `Menampilkan: ${rangeLabel} · ${keys.length} habit`;

  let html = '<thead><tr><th>Tanggal</th><th style="min-width:36px">%</th>';
  names.forEach(n => {
    const short = n.length > 10 ? n.slice(0,9)+'…' : n;
    html += `<th title="${n}">${short}</th>`;
  });
  html += '</tr></thead><tbody>';

  days.forEach(d => {
    const dt  = new Date(d+'T00:00:00');
    const lbl = dt.toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short'});
    const pct = habitHistory[d]?.pct || 0;
    const pc  = pct>=80?'var(--green)':pct>=50?'var(--accent)':'var(--ink-muted)';
    html += `<tr><td>${lbl}</td><td><span class="hist-pct" style="color:${pc}">${pct}%</span></td>`;
    keys.forEach(k => {
      const done = habitHistory[d]?.habits?.[k];
      html += `<td><span class="hist-dot ${done?'hist-done':'hist-miss'}" title="${done?'✓':'✗'}"></span></td>`;
    });
    html += '</tr>';
  });
  html += '</tbody>';
  table.innerHTML = html;
}

function setMood(btn, val) {
  document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const el = document.getElementById('tc-mood');
  if(el) el.value = val;
  const dk = viewDateKey();
  if(!habitHistory[dk]) habitHistory[dk] = { habits:{}, pct:0 };
  habitHistory[dk].mood = val;
  try { localStorage.setItem('habit-history-v1', JSON.stringify(habitHistory)); } catch(e){}
  autoSave();
}

// Simpan highlight & catatan saat user mengetik
function saveNotes() {
  const dk = viewDateKey();
  if(!habitHistory[dk]) habitHistory[dk] = { habits:{}, pct:0 };
  const hiEl = document.getElementById('tc-highlight');
  const caEl = document.getElementById('tc-catatan');
  habitHistory[dk].highlight = hiEl?.value || '';
  habitHistory[dk].catatan   = caEl?.value || '';
  try { localStorage.setItem('habit-history-v1', JSON.stringify(habitHistory)); } catch(e){}
}

// Set tracker date label
const today = new Date();
const opts = {weekday:'long',day:'numeric',month:'long',year:'numeric'};
document.getElementById('tracker-date-label').textContent = today.toLocaleDateString('id-ID', opts);
loadHistory();
loadHabitList();
renderAllHabits();
renderDateNav();
renderMiniCal();

// ——— TAB SWITCHING ———
function go(id, btn) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById('panel-'+id).classList.add('active');
  btn.classList.add('active');
  updateProgress();
  if (id === 'tracker') updateTrackerProgress();
}

// ——— PROGRESS ———
function updateProgress() {
  const active = document.querySelector('.panel.active');
  if(!active) return;
  const inputs = Array.from(active.querySelectorAll('input[id],textarea[id],select[id]')).filter(el=>el.id&&el.type!=='hidden');
  const scoreWraps = active.querySelectorAll('.score-btns[data-id]');
  const total = inputs.length + scoreWraps.length;
  const filled = inputs.filter(el=>el.value.trim()!=='').length
    + Array.from(scoreWraps).filter(w=>scores[w.dataset.id]).length;
  const pct = total > 0 ? Math.round((filled/total)*100) : 0;
  document.getElementById('pp-bar').style.width = pct+'%';
  document.getElementById('pp-lbl').textContent = pct+'%';
}

// ——— SAVE / LOAD ———
function gatherAll() {
  const data = {
    scores: {...scores}, inputs: {}, habits: {...habitState},
    mood: document.getElementById('tc-mood')?.value||'',
    pilars: getPilarData(),
    habitNN:   getHabitListData('list-hb-nn',    'hb-nn',   ['nama','waktu','dur','alasan']),
    habitHistory: habitHistory,
    habitCustomData: habitCustom.map(h=>({key:h.key,name:h.name,cat:h.cat})),
    habitP:    getHabitListData('list-hb-p',     'hb-p',    ['nama','pilar']),
    habitAnti: getHabitListData('list-hb-anti',  'hb-anti', ['nama','ganti']),
    customHabits: allHabits.filter(h => !h.isDefault),
  };
  document.querySelectorAll('input[id],textarea[id],select[id]').forEach(el => {
    if(el.id && el.value) data.inputs[el.id] = el.value;
  });
  return data;
}

function loadAll(data) {
  if(!data) return;
  if(data.pilars && data.pilars.length > 0) {
    data.pilars.forEach(p => addPilar(p.nama, p.ukur1, p.ukur2, true));
  } else {
    addPilar('','','',true); addPilar('','','',true); addPilar('','','',true);
  }
  if(data.habitNN && data.habitNN.length > 0) {
    data.habitNN.forEach(d => addHabitNN(d, true));
  } else {
    addHabitNN({},true); addHabitNN({},true); addHabitNN({},true);
  }
  if(data.habitP && data.habitP.length > 0) {
    data.habitP.forEach(d => addHabitP(d, true));
  } else {
    addHabitP({},true); addHabitP({},true); addHabitP({},true); addHabitP({},true);
  }
  if(data.habitAnti && data.habitAnti.length > 0) {
    data.habitAnti.forEach(d => addHabitAnti(d, true));
  } else {
    addHabitAnti({},true); addHabitAnti({},true); addHabitAnti({},true);
  }
  if(data.inputs) Object.entries(data.inputs).forEach(([id,val]) => { const el=document.getElementById(id); if(el) el.value=val; });
  if(data.scores) Object.entries(data.scores).forEach(([id,val]) => pickScore(id,val));
  // allHabits sudah di-load dari localStorage lewat loadHabitList()
  // Restore habit state saja
  if(data.habitHistory) Object.assign(habitHistory, data.habitHistory);
  if(data.habitCustomData && data.habitCustomData.length > 0) {
    data.habitCustomData.forEach(h => {
      if (!habitCustom.find(x=>x.key===h.key)) {
        habitCustom.push(h);
        habitKeys = getAllHabitKeys();
        renderCustomHabit(h);
      }
    });
  }
  if(data.habits) Object.entries(data.habits).forEach(([key,val]) => {
    if(val) { habitState[key]=true; const chk=document.getElementById('chk-'+key); const row=chk?.closest('.habit-row'); if(chk){chk.classList.add('done');row?.querySelector('.habit-name')?.classList.add('done');} }
  });
  if(data.mood) { const btn=document.querySelector(`.mood-btn[onclick*="${data.mood}"]`); if(btn) btn.classList.add('active'); }
  // Restore status pills
  ['q-st1','q-st2','q-st3'].forEach(id => {
    const val=document.getElementById(id)?.value;
    if(val) { const btns=document.querySelectorAll(`button[onclick*="${id}"]`); btns.forEach(b=>{if(b.getAttribute('onclick').includes(`'${val}'`)) b.classList.add(val);}); }
  });
  updateTrackerProgress();
  updateProgress();
}

function autoSave() {
  try {
    const data = gatherAll();
    localStorage.setItem('sistem-hidup-v2', JSON.stringify(data));
    scheduleCloudSync();
  } catch(e){}
}

function saveAll() {
  autoSave();
  showToast('✓ Tersimpan' + (cloudConfig?.url ? ' · sync ke Drive...' : ' lokal'));
  updateProgress();
  if (cloudConfig?.clientId && isTokenValid()) {
    clearTimeout(syncTimer);
    pushToCloud().then(() => {
      const lbl = document.getElementById('cloud-lbl');
      const icon = document.getElementById('cloud-icon');
      if (lbl) { lbl.textContent = 'Tersimpan ✓'; lbl.className = 'cloud-lbl connected'; }
      if (icon) icon.textContent = '✅';
    }).catch(() => {});
  }
}

document.addEventListener('input', () => { autoSave(); updateProgress(); });
document.addEventListener('change', () => { autoSave(); updateProgress(); });



// ——— DYNAMIC HABIT LISTS ———
let hbNNCount = 0, hbPCount = 0, hbAntiCount = 0;

function _addHabitRow(listId, idx, prefix, fields, skipSave) {
  const list = document.getElementById(listId);
  const block = document.createElement('div');
  block.className = 'goal-row';
  block.dataset.habitId = idx;
  block.dataset.habitPrefix = prefix;

  const numEl = `<div class="gnum" id="${prefix}${idx}-num">${list.children.length + 1}</div>`;
  let inputsHtml = '';
  fields.forEach(f => {
    if (f.type === 'grid2') {
      inputsHtml += `<div class="grid2">`;
      f.children.forEach(c => {
        inputsHtml += `<input type="text" id="${prefix}${idx}-${c.key}" placeholder="${c.ph}" value="${c.val||''}" oninput="autoSave()">`;
      });
      inputsHtml += `</div>`;
    } else {
      inputsHtml += `<input type="text" id="${prefix}${idx}-${f.key}" placeholder="${f.ph}" value="${f.val||''}" oninput="autoSave()">`;
    }
  });

  block.innerHTML = `
    ${numEl}
    <div class="gcol">${inputsHtml}</div>
    <button type="button" class="habit-del" onclick="removeHabitRow('${listId}','${prefix}',${idx})" title="Hapus">×</button>
  `;
  list.appendChild(block);
  _renumberHabits(listId);
  if (!skipSave) autoSave();
}

function removeHabitRow(listId, prefix, idx) {
  const row = document.querySelector(`#${listId} [data-habit-id="${idx}"][data-habit-prefix="${prefix}"]`);
  if (!row) return;
  if (document.getElementById(listId).children.length <= 1) return;
  row.style.opacity = '0'; row.style.transform = 'translateX(6px)'; row.style.transition = 'all .18s';
  setTimeout(() => { row.remove(); _renumberHabits(listId); autoSave(); }, 180);
}

function _renumberHabits(listId) {
  document.querySelectorAll(`#${listId} .goal-row`).forEach((r, i) => {
    const n = r.querySelector('.gnum'); if (n) n.textContent = i + 1;
  });
}

function addHabitNN(d, skip) {
  hbNNCount++;
  const i = hbNNCount;
  _addHabitRow('list-hb-nn', i, 'hb-nn', [
    { key:'nama', ph:'Nama habit (cth: Sholat Duha)', val: d?.nama||'' },
    { type:'grid2', children: [
      { key:'waktu', ph:'Waktu (cth: 06:00)', val: d?.waktu||'' },
      { key:'dur',   ph:'Durasi (cth: 10 menit)', val: d?.dur||'' }
    ]},
    { key:'alasan', ph:'Mengapa habit ini non-negotiable?', val: d?.alasan||'' }
  ], skip);
}

function addHabitP(d, skip) {
  hbPCount++;
  const i = hbPCount;
  _addHabitRow('list-hb-p', i, 'hb-p', [
    { key:'nama',  ph:'Nama habit penting...', val: d?.nama||'' },
    { key:'pilar', ph:'Pilar & waktu terbaik...', val: d?.pilar||'' }
  ], skip);
}

function addHabitAnti(d, skip) {
  hbAntiCount++;
  const i = hbAntiCount;
  _addHabitRow('list-hb-anti', i, 'hb-anti', [
    { key:'nama',  ph:'Kebiasaan buruk yang ingin dihilangkan...', val: d?.nama||'' },
    { key:'ganti', ph:'Ganti dengan habit positif...', val: d?.ganti||'' }
  ], skip);
}

function getHabitListData(listId, prefix, keys) {
  return Array.from(document.querySelectorAll(`#${listId} .goal-row`)).map(row => {
    const idx = row.dataset.habitId;
    const obj = {};
    keys.forEach(k => { obj[k] = document.getElementById(`${prefix}${idx}-${k}`)?.value || ''; });
    return obj;
  });
}



// ===== PIN AUTHENTICATION =====
const PIN_KEY  = 'app-pin-hash';
const SESS_KEY = 'pin-session';
const SESSION_MINUTES = 30;

let pinBuffer = '';
let pinMode   = 'login'; // 'login' | 'setup' | 'confirm'
let pinNewTemp = '';
let pcmBuffer  = '';
let pcmMode    = 'new';  // 'new' | 'confirm'
let pcmNewTemp = '';

async function hashPIN(pin) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin + 'harman-salt-2026'));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2,'0')).join('');
}

function hasStoredPIN() { return !!localStorage.getItem(PIN_KEY); }

function isSessionValid() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESS_KEY) || '{}');
    return s.ok && (Date.now() - s.ts) < SESSION_MINUTES * 60 * 1000;
  } catch { return false; }
}

function setSession()   { sessionStorage.setItem(SESS_KEY, JSON.stringify({ ok:true, ts:Date.now() })); }
function clearSession() { sessionStorage.removeItem(SESS_KEY); }

function unlockApp() {
  setSession();
  const scr = document.getElementById('pin-screen');
  scr.classList.add('hide');
  setTimeout(() => { scr.style.display = 'none'; }, 380);
}

function lockApp() {
  clearSession();
  pinBuffer = ''; pinMode = 'login';
  setPinDots(0); setLabel('pin-label','Masukkan PIN',false);
  const scr = document.getElementById('pin-screen');
  scr.style.display = 'flex'; scr.classList.remove('hide');
}

// Dots
function setPinDots(len, error=false) {
  for (let i=0;i<6;i++) {
    const d = document.getElementById('pd'+i);
    if (d) d.className = 'pin-dot' + (i<len ? (error?' error':' filled') : '');
  }
}
function setPcmDots(len, error=false) {
  for (let i=0;i<6;i++) {
    const d = document.getElementById('pcd'+i);
    if (d) d.className = 'pin-dot' + (i<len ? (error?' error':' filled') : '');
  }
}
function setLabel(id, text, error=false) {
  const el = document.getElementById(id);
  if (el) { el.textContent = text; el.className = 'pin-label' + (error?' err':''); }
}

// ── Main PIN input ──
async function pinInput(digit) {
  if (pinBuffer.length >= 6) return;
  pinBuffer += digit;
  setPinDots(pinBuffer.length);

  if (pinMode === 'login' && pinBuffer.length >= 4) {
    const h = await hashPIN(pinBuffer);
    if (h === localStorage.getItem(PIN_KEY)) {
      setLabel('pin-label','Membuka...',false);
      setTimeout(unlockApp, 300);
    } else if (pinBuffer.length === 6) {
      setPinDots(6,true); setLabel('pin-label','PIN salah. Coba lagi.',true);
      setTimeout(() => { pinBuffer=''; setPinDots(0); setLabel('pin-label','Masukkan PIN',false); }, 900);
    }
  } else if (pinMode === 'setup' && pinBuffer.length === 6) {
    await pinSetupConfirm();
  } else if (pinMode === 'confirm' && pinBuffer.length === pinNewTemp.length) {
    const h1 = await hashPIN(pinBuffer);
    const h2 = await hashPIN(pinNewTemp);
    if (h1 === h2) {
      localStorage.setItem(PIN_KEY, h1);
      setLabel('pin-label','✓ PIN berhasil dibuat!',false);
      setTimeout(unlockApp, 700);
    } else {
      setPinDots(pinBuffer.length,true); setLabel('pin-label','PIN tidak cocok. Ulangi.',true);
      setTimeout(() => {
        pinBuffer=''; pinMode='setup'; pinNewTemp='';
        setPinDots(0); setLabel('pin-label','Buat PIN baru (4–6 digit)',false);
      }, 900);
    }
  }
}

async function pinSetupConfirm() {
  pinNewTemp = pinBuffer; pinBuffer = ''; pinMode = 'confirm';
  setPinDots(0); setLabel('pin-label','Ulangi PIN untuk konfirmasi',false);
}

function pinDelete() {
  if (!pinBuffer.length) return;
  pinBuffer = pinBuffer.slice(0,-1); setPinDots(pinBuffer.length);
}

// ── PIN Change Modal ──
async function pcmInput(digit) {
  if (pcmBuffer.length >= 6) return;
  pcmBuffer += digit; setPcmDots(pcmBuffer.length);
  if (pcmMode === 'new' && pcmBuffer.length === 6) {
    pcmNewTemp = pcmBuffer; pcmBuffer = ''; pcmMode = 'confirm';
    setPcmDots(0); setLabel('pcm-label','Ulangi PIN baru',false);
    document.getElementById('pcm-sub').textContent = 'Konfirmasi PIN baru';
    return;
  }
  if (pcmMode === 'confirm' && pcmBuffer.length === pcmNewTemp.length) {
    const h1 = await hashPIN(pcmNewTemp);
    const h2 = await hashPIN(pcmBuffer);
    if (h1 === h2) {
      localStorage.setItem(PIN_KEY, h1);
      setLabel('pcm-label','✓ PIN berhasil diubah!',false);
      setTimeout(() => { closePinChange(); showToast('✓ PIN berhasil diubah'); }, 700);
    } else {
      setPcmDots(pcmBuffer.length,true); setLabel('pcm-label','Tidak cocok, coba lagi',true);
      setTimeout(() => {
        pcmBuffer=''; pcmMode='new'; pcmNewTemp='';
        setPcmDots(0); setLabel('pcm-label','ketik PIN baru',false);
        document.getElementById('pcm-sub').textContent='Masukkan PIN baru (4–6 digit)';
      }, 900);
    }
  }
}

function pcmDelete() {
  if (!pcmBuffer.length) return;
  pcmBuffer = pcmBuffer.slice(0,-1); setPcmDots(pcmBuffer.length);
}

function openPinChange() {
  pcmBuffer=''; pcmMode='new'; pcmNewTemp='';
  setPcmDots(0);
  document.getElementById('pcm-title').textContent = hasStoredPIN() ? 'Ubah PIN' : 'Buat PIN';
  document.getElementById('pcm-sub').textContent = 'Masukkan PIN baru (4–6 digit)';
  setLabel('pcm-label','ketik PIN baru',false);
  document.getElementById('pin-change-overlay').style.display='flex';
}

function closePinChange() { document.getElementById('pin-change-overlay').style.display='none'; }

// Keyboard support
document.addEventListener('keydown', e => {
  const pinVis = document.getElementById('pin-screen')?.style.display !== 'none'
              && !document.getElementById('pin-screen')?.classList.contains('hide');
  if (pinVis) {
    if (e.key>='0' && e.key<='9') pinInput(e.key);
    if (e.key==='Backspace') pinDelete();
    if (e.key==='Enter' && pinMode==='setup' && pinBuffer.length>=4) pinSetupConfirm();
  }
  const pcmVis = document.getElementById('pin-change-overlay')?.style.display==='flex';
  if (pcmVis) {
    if (e.key>='0' && e.key<='9') pcmInput(e.key);
    if (e.key==='Backspace') pcmDelete();
    if (e.key==='Escape') closePinChange();
  }
});

function forgotPIN() {
  if (confirm('Reset PIN? Kamu perlu membuat PIN baru.')) {
    localStorage.removeItem(PIN_KEY);
    pinBuffer=''; pinMode='setup'; pinNewTemp='';
    setPinDots(0); setLabel('pin-label','Buat PIN baru (4–6 digit)',false);
    document.getElementById('pin-hint').textContent='';
  }
}

// Auto-lock 30 menit idle
let idleTimer;
function resetIdleTimer() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (document.getElementById('pin-screen')?.style.display==='none') lockApp();
  }, SESSION_MINUTES * 60 * 1000);
}
document.addEventListener('click', resetIdleTimer);
document.addEventListener('keydown', resetIdleTimer);
document.addEventListener('input', resetIdleTimer);

function initPinScreen() {
  if (!hasStoredPIN()) {
    pinMode = 'setup';
    setLabel('pin-label','Buat PIN baru (4–6 digit)',false);
    document.getElementById('pin-hint').textContent = 'Pertama kali? Buat PIN untuk mengamankan datamu.';
  } else if (isSessionValid()) {
    unlockApp(); return false;
  } else {
    pinMode = 'login';
    setLabel('pin-label','Masukkan PIN',false);
    document.getElementById('pin-hint').innerHTML = '<a onclick="forgotPIN()">Lupa PIN?</a>';
  }
  return true;
}


// ——— CLOUD STORAGE (Google Drive via Apps Script) ———
const CLOUD_KEY = 'gdrive-vercel-v1';
let cloudConfig = null;
let syncTimer = null;
let isSyncing = false;

function loadCloudConfig() {
  try {
    const raw = localStorage.getItem(CLOUD_KEY);
    if (raw) cloudConfig = JSON.parse(raw);
  } catch(e) {}
  updateCloudUI();
}

function updateCloudUI() {
  const lbl = document.getElementById('cloud-lbl');
  const icon = document.getElementById('cloud-icon');
  if (!lbl) return;
  if (!cloudConfig?.url) {
    lbl.textContent = 'Setup Google Drive'; lbl.className = 'cloud-lbl'; icon.textContent = '☁️';
  } else {
    lbl.textContent = 'Drive Aktif'; lbl.className = 'cloud-lbl connected'; icon.textContent = '✅';
  }
}

function showCloudSetup() {
  const overlay = document.getElementById('cloud-overlay');
  overlay.style.display = 'flex';
  const step1 = document.getElementById('gd-step1');
  const step2 = document.getElementById('gd-step2');
  if (cloudConfig?.clientId && isTokenValid()) {
    step1.style.display = 'none';
    step2.style.display = 'block';
    const disp = document.getElementById('gd-url-display');
    if (disp) disp.textContent = cloudConfig.url;
  } else {
    step1.style.display = 'block';
    step2.style.display = 'none';
  }
}

async function saveGDriveConfig() {
  const url   = document.getElementById('gd-url-input')?.value?.trim();
  const msg   = document.getElementById('cloud-modal-msg');
  // Untuk Vercel, input adalah Google Client ID bukan URL
  const clientId = url;
  if(!clientId || !clientId.includes('.apps.googleusercontent.com')) {
    if(msg) { msg.style.color='#a8392a'; msg.textContent='Client ID tidak valid. Harus berakhir .apps.googleusercontent.com'; }
    return;
  }
  cloudConfig = { clientId };
  localStorage.setItem(CLOUD_KEY, JSON.stringify(cloudConfig));
  loadGAPIScript();
  if(msg) { msg.style.color='#3a7a52'; msg.textContent='✓ Client ID disimpan. Klik Login Google untuk masuk.'; }
  setTimeout(() => {
    if(gapiTokenClient) gapiTokenClient.requestAccessToken({ prompt:'consent' });
    else setTimeout(() => gapiTokenClient?.requestAccessToken({ prompt:'consent' }), 1500);
  }, 800);
}

function disconnectGDrive() {
  cloudConfig = null;
  localStorage.removeItem(CLOUD_KEY);
  updateCloudUI();
  const ov = document.getElementById('cloud-overlay'); if(ov) ov.style.display='none';
  showToast('Google Drive diputus. Data masih tersimpan lokal.');
}

async function pushToCloud() {
  if (!cloudConfig?.url) return;
  const data = gatherAll();
  const res = await fetch(cloudConfig.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'save', data })
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Gagal simpan');
}

async function pullFromCloud() {
  if (!cloudConfig?.url) return null;
  const res = await fetch(cloudConfig.url + '?action=load');
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'Gagal load');
  return json.data;
}

async function syncCloud() {
  if (isSyncing) return;
  if (!cloudConfig?.url) { showCloudSetup(); return; }
  isSyncing = true;
  const btn = document.getElementById('btn-sync');
  const lbl = document.getElementById('cloud-lbl');
  if (btn) btn.classList.add('spinning');
  if (lbl) { lbl.textContent = 'Sinkron...'; lbl.className = 'cloud-lbl syncing'; }
  try {
    const cloudData = await pullFromCloud();
    if (cloudData && Object.keys(cloudData).length > 0) {
      loadAll(cloudData);
      localStorage.setItem('sistem-hidup-v2', JSON.stringify(cloudData));
    }
    await pushToCloud();
    updateCloudUI();
    showToast('✓ Berhasil disinkron dengan Google Drive');
  } catch(e) {
    if (lbl) { lbl.textContent = 'Gagal sync'; lbl.className = 'cloud-lbl error'; }
    showToast('⚠ Gagal sync: ' + (e.message || 'Cek koneksi'));
    setTimeout(updateCloudUI, 3000);
  } finally {
    isSyncing = false;
    if (btn) btn.classList.remove('spinning');
  }
}

function scheduleCloudSync() {
  if (!cloudConfig?.url) return;
  clearTimeout(syncTimer);
  const lbl = document.getElementById('cloud-lbl');
  if (lbl) { lbl.textContent = 'Menyimpan...'; lbl.className = 'cloud-lbl syncing'; }
  syncTimer = setTimeout(async () => {
    try {
      await pushToCloud();
      if (lbl) { lbl.textContent = 'Tersimpan ✓'; lbl.className = 'cloud-lbl connected'; }
      document.getElementById('cloud-icon').textContent = '✅';
    } catch(e) {
      if (lbl) { lbl.textContent = 'Gagal sync'; lbl.className = 'cloud-lbl error'; }
      setTimeout(updateCloudUI, 3000);
    }
  }, 3000);
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

// ——— DYNAMIC PILAR ———
let pilarCount = 0;
const pilarData = [];

function addPilar(nama='', ukur1='', ukur2='', skipSave=false) {
  pilarCount++;
  const idx = pilarCount;
  const list = document.getElementById('pilar-list');

  const block = document.createElement('div');
  block.className = 'goal-row pilar-block';
  block.dataset.pilar = idx;
  block.innerHTML = `
    <div class="gnum" id="pilar-num-${idx}">${list.children.length + 1}</div>
    <div class="gcol">
      <input type="text" id="gw-pilar${idx}" placeholder="Nama pilar (cth: Dakwah & ibadah)" value="${nama}" oninput="autoSave()">
      <input type="text" id="gw-pilar${idx}-ukur1" placeholder="Indikator tercapai #1..." value="${ukur1}" oninput="autoSave()">
      <input type="text" id="gw-pilar${idx}-ukur2" placeholder="Indikator tercapai #2..." value="${ukur2}" oninput="autoSave()">
    </div>
    <button type="button" class="pilar-del" onclick="removePilar(this, ${idx})" title="Hapus pilar ini">×</button>
  `;
  list.appendChild(block);
  updatePilarNums();
  updatePilarCount();
  if (!skipSave) autoSave();
}

function removePilar(btn, idx) {
  const block = document.querySelector(`.pilar-block[data-pilar="${idx}"]`);
  if (!block) return;
  const list = document.getElementById('pilar-list');
  if (list.children.length <= 1) return; // keep at least 1
  block.style.opacity = '0'; block.style.transform = 'translateX(8px)'; block.style.transition = 'all .2s';
  setTimeout(() => { block.remove(); updatePilarNums(); updatePilarCount(); autoSave(); }, 200);
}

function updatePilarNums() {
  const blocks = document.querySelectorAll('#pilar-list .pilar-block');
  blocks.forEach((b, i) => {
    const numEl = b.querySelector('.gnum');
    if (numEl) numEl.textContent = i + 1;
  });
}

function updatePilarCount() {
  const n = document.querySelectorAll('#pilar-list .pilar-block').length;
  const lbl = document.getElementById('pilar-count-lbl');
  if (lbl) lbl.textContent = n + ' pilar';
}

function getPilarData() {
  return Array.from(document.querySelectorAll('#pilar-list .pilar-block')).map(b => {
    const idx = b.dataset.pilar;
    return {
      nama: document.getElementById('gw-pilar'+idx)?.value || '',
      ukur1: document.getElementById('gw-pilar'+idx+'-ukur1')?.value || '',
      ukur2: document.getElementById('gw-pilar'+idx+'-ukur2')?.value || '',
    };
  });
}

// Boot
function initDefaults() {
  addPilar('','','',true); addPilar('','','',true); addPilar('','','',true);
  addHabitNN({},true); addHabitNN({},true); addHabitNN({},true);
  addHabitP({},true); addHabitP({},true); addHabitP({},true); addHabitP({},true);
  addHabitAnti({},true); addHabitAnti({},true); addHabitAnti({},true);
}

loadCloudConfig();

async function bootApp() {
  let loaded = false;

  // Try cloud first if configured
  if (cloudConfig?.clientId && isTokenValid()) {
    const lbl = document.getElementById('cloud-lbl');
    if (lbl) { lbl.textContent = 'Memuat...'; lbl.className = 'cloud-lbl syncing'; }
    try {
      const cloudData = await pullFromCloud();
      if (cloudData) {
        loadAll(cloudData);
        loaded = true;
        showToast('✓ Data dimuat dari cloud');
        updateCloudUI();
      }
    } catch(e) {
      updateCloudUI();
    }
  }

  // Fallback to localStorage
  if (!loaded) {
    try {
      const saved = localStorage.getItem('sistem-hidup-v2');
      if (saved) { loadAll(JSON.parse(saved)); loaded = true; }
    } catch(e) {}
  }

  if (!loaded) initDefaults();
  updateTrackerProgress();
  updateProgress();
}

// Init PIN screen first, then boot app data
initPinScreen();
resetIdleTimer();
bootApp();

