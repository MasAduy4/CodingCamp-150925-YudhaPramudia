const form = document.getElementById('todo-form');
const taskInput = document.getElementById('task');
const dateInput = document.getElementById('date');
const priorityInput = document.getElementById('priority');

const listEl = document.getElementById('todo-list');
const emptyEl = document.getElementById('empty');

const filterText = document.getElementById('filter-text');
const statusFilter = document.getElementById('status-filter');
const priorityFilter = document.getElementById('priority-filter');
const sortBy = document.getElementById('sort-by');
const resetFilterBtn = document.getElementById('reset-filter');

const clearBtnTop = document.getElementById('clear-btn');
const clearBtnBottom = document.getElementById('clear-all-bottom');

const notif = document.getElementById('notif');
const overlay = document.getElementById('warning-overlay');

const popout = document.getElementById('bulk-popout');
const popoutCountEl = document.getElementById('popout-count');
const popoutConfirmBtn = document.getElementById('popout-confirm');
const popoutCancelBtn = document.getElementById('popout-cancel');

const toggleDarkBtn = document.getElementById('toggle-dark');

const STORAGE_KEY = 'todos_v6';
const THEME_KEY = 'theme_v1';

let todos = loadTodos();
let selectedIds = new Set();

function loadTodos(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch(e) { console.error('loadTodos', e); return []; }
}
function saveTodos(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(todos)); }

function cryptoRandomId(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }

function formatDate(iso){
  if(!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('id-ID', {year:'numeric', month:'short', day:'numeric'});
}
function daysUntil(isoDate){
  if(!isoDate) return null;
  const today = new Date();
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const d = new Date(isoDate + 'T00:00:00');
  const diff = Math.ceil((d - t) / (1000 * 60 * 60 * 24));
  return diff;
}

function compareIsoDates(aIso, bIso){
  if(!aIso || !bIso) return null;
  if(aIso === bIso) return 0;
  return aIso < bIso ? -1 : 1;
}

function showNotif(message, type='success'){
  if(!notif) return;
  notif.textContent = message;
  notif.className = `notif show ${type}`;
  setTimeout(()=> notif.className = 'notif', 3000);
}

function showOverlayMessage(imgPath, message = '⚠️ Awas jangan lupa tugasnya!', duration = 2000, cb, persistent = false){
  if(!overlay) { if(typeof cb === 'function') setTimeout(cb, 0); return; }
  const imgEl = overlay.querySelector('img');
  const h2El = overlay.querySelector('h2');
  const container = overlay.querySelector('.overlay-content');

  if(imgEl && imgPath) imgEl.src = imgPath;
  if(h2El) h2El.textContent = message;

  const prevBtn = container.querySelector('.ok-btn');
  if(prevBtn) prevBtn.remove();

  overlay.style.display = 'flex';

  if(persistent){
    const okBtn = document.createElement('button');
    okBtn.className = 'ok-btn';
    okBtn.textContent = 'OK';
    okBtn.style.marginTop = '12px';
    okBtn.style.padding = '8px 12px';
    okBtn.style.borderRadius = '8px';
    okBtn.style.cursor = 'pointer';
    okBtn.onclick = () => {
      overlay.style.display = 'none';
      okBtn.remove();
      if(typeof cb === 'function') cb();
    };
    container.appendChild(okBtn);
  } else {
    setTimeout(()=> {
      const btn = container.querySelector('.ok-btn');
      if(btn) btn.remove();
      overlay.style.display = 'none';
      if(typeof cb === 'function') cb();
    }, typeof duration === 'number' && duration > 0 ? duration : 2000);
  }
}

function showManualOverlay(imgPath, message){
  showOverlayMessage(imgPath, message, 0, null, true);
}

function applyTheme(theme){
  if(theme === 'dark'){
    document.body.classList.add('dark');
    if(toggleDarkBtn) toggleDarkBtn.textContent = '☀️ Light Mode';
  } else {
    document.body.classList.remove('dark');
    if(toggleDarkBtn) toggleDarkBtn.textContent = '🌙 Dark Mode';
  }
  try { localStorage.setItem(THEME_KEY, theme); } catch(e){}
}
(function initTheme(){
  const saved = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(saved);
  if(toggleDarkBtn){
    toggleDarkBtn.addEventListener('click', () => {
      const current = document.body.classList.contains('dark') ? 'dark' : 'light';
      const next = current === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });
  }
})();

function showPopout(){
  if(!popout) return;
  popout.classList.remove('hidden');
  popout.setAttribute('aria-hidden', 'false');
  popoutCountEl.textContent = selectedIds.size;
}
function hidePopout(){
  if(!popout) return;
  popout.classList.add('hidden');
  popout.setAttribute('aria-hidden', 'true');
  popoutCountEl.textContent = '0';
}

function handlePopoutConfirm(){
  if(selectedIds.size === 0) { hidePopout(); return; }

  const selectedItems = todos.filter(t => selectedIds.has(t.id));
  if(selectedItems.length === 0) { selectedIds.clear(); hidePopout(); return; }

  const today = new Date();
  const todayIso = today.toISOString().slice(0,10);

  let exact = 0, early = 0, late = 0;
  selectedItems.forEach(it => {
    const cmp = compareIsoDates(todayIso, it.date);
    if(cmp === 0) exact++;
    else if(cmp === -1) early++;
    else if(cmp === 1) late++;
  });

  let overlayImg = 'foto/wait.jpg';
  let overlayMsg = 'Memproses...';
  if(late === selectedItems.length){
    overlayImg = 'foto/hadeh.jpg';
    overlayMsg = 'hadeh, jangan telat lagi ya!';
  } else if(exact === selectedItems.length){
    overlayImg = 'foto/nice.jpg';
    overlayMsg = 'nice kamu tepat waktu!';
  } else if(early === selectedItems.length){
    overlayImg = 'foto/tugas.jpg';
    overlayMsg = 'keren banget!';
  } else {
    overlayImg = 'foto/wait.jpg';
    overlayMsg = 'pokoknya nanti gaboleh ada yang telat';
  }

  showOverlayMessage(overlayImg, overlayMsg, 0, () => {
    const markDate = todayIso;
    todos = todos.map(t => {
      if(selectedIds.has(t.id)){
        return {...t, completed: true, completedAt: markDate};
      }
      return t;
    });
    saveTodos();

    let notifMsg = '';
    let notifType = 'success';
    if(late === selectedItems.length){
      notifMsg = 'Inget, jangan telat!';
      notifType = 'danger';
    } else if(exact === selectedItems.length){
      notifMsg = 'Tingkatin yaa!';
      notifType = 'success';
    } else if(early === selectedItems.length){
      notifMsg = 'Pertahanin terus ya!';
      notifType = 'success';
    } else {
      notifMsg = 'Awas aja kalo ada yang telat lagi!';
      notifType = 'danger';
    }
    showNotif(notifMsg, notifType);

    selectedIds.clear();
    hidePopout();
    render();
  }, true);
}

function handlePopoutCancel(){
  selectedIds.clear();
  hidePopout();
  render();
  showNotif('✖️ Penandaan dibatalkan','danger');
}

if(popoutConfirmBtn) popoutConfirmBtn.addEventListener('click', handlePopoutConfirm);
if(popoutCancelBtn) popoutCancelBtn.addEventListener('click', handlePopoutCancel);

function render(){
  listEl.innerHTML = '';

  const kw = filterText?.value.trim().toLowerCase() || '';
  const sf = statusFilter?.value || 'all';
  const pf = priorityFilter?.value || 'all';
  const sortVal = sortBy?.value || 'newest';

  let filtered = todos.filter(t => {
    if(kw && !t.task.toLowerCase().includes(kw)) return false;
    if(sf === 'done' && !t.completed) return false;
    if(sf === 'notdone' && t.completed) return false;
    if(pf !== 'all' && t.priority !== pf) return false;
    return true;
  });

  if(sortVal === 'newest') filtered.sort((a,b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  else if(sortVal === 'oldest') filtered.sort((a,b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  else if(sortVal === 'az') filtered.sort((a,b) => a.task.localeCompare(b.task));
  else if(sortVal === 'za') filtered.sort((a,b) => b.task.localeCompare(a.task));

  if(filtered.length === 0) emptyEl.style.display = 'flex'; else emptyEl.style.display = 'none';

  filtered.forEach(item => {
    const li = document.createElement('li');
    li.className = 'todo-item' + (item.completed ? ' completed' : '');

    const left = document.createElement('div');
    left.className = 'todo-left';

    const topRow = document.createElement('div');
    topRow.className = 'todo-left-row';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'complete-checkbox';
    checkbox.disabled = !!item.completed;
    checkbox.checked = selectedIds.has(item.id);

    checkbox.addEventListener('change', () => {
      if(checkbox.checked) selectedIds.add(item.id);
      else selectedIds.delete(item.id);

      if(selectedIds.size > 0) showPopout();
      else hidePopout();

      render();
    });

    const titleWrap = document.createElement('div');
    titleWrap.style.minWidth = '0';
    const title = document.createElement('div');
    title.className = 'task-title';
    title.textContent = item.task;
    const date = document.createElement('div');
    date.className = 'task-date';
    date.textContent = formatDate(item.date);

    titleWrap.appendChild(title);
    titleWrap.appendChild(date);

    topRow.appendChild(checkbox);
    topRow.appendChild(titleWrap);
    left.appendChild(topRow);

    const days = daysUntil(item.date);
    const badge = document.createElement('div');
    badge.className = 'deadline';
    if(days === 0){ badge.classList.add('h-0'); badge.textContent = 'HARI INI'; }
    else if(days > 0 && days <= 7){ badge.classList.add('upcoming'); badge.textContent = 'H-' + days; }
    else if(days > 7){ badge.classList.add('ok'); badge.textContent = 'H-' + days; }
    else { badge.classList.add('past'); badge.textContent = 'Lewat ' + Math.abs(days) + ' hari'; }
    left.appendChild(badge);

    const prio = document.createElement('div');
    prio.className = 'badge ' + (item.priority === 'high' ? 'high' : item.priority === 'low' ? 'low' : 'medium');
    prio.textContent = item.priority.toUpperCase();
    left.appendChild(prio);

    const actions = document.createElement('div');
    actions.className = 'item-actions';
    const del = document.createElement('button');
    del.className = 'btn-del';
    del.textContent = 'Hapus';
    del.addEventListener('click', () => {
      if(confirm('Hapus tugas ini?')){
        selectedIds.delete(item.id);
        todos = todos.filter(t => t.id !== item.id);
        saveTodos();
        render();
        showNotif('✅ Berhasil dihapus','danger');
      }
    });

    actions.appendChild(del);

    li.appendChild(left);
    li.appendChild(actions);
    listEl.appendChild(li);
  });
}

if(form){
  form.addEventListener('submit',(e)=>{
    e.preventDefault();
    const task = taskInput.value.trim();
    const date = dateInput.value;
    const priority = priorityInput?.value || 'medium';
    if(!task){ alert('Isi tugas'); return; }
    if(!date){ alert('Isi tanggal'); return; }

    const newTodo = { id: cryptoRandomId(), task, date, priority, completed: false };
    todos.push(newTodo);
    saveTodos();
    render();
    form.reset();

    const addOverlayImg = 'foto/awas.jpg';
    showOverlayMessage(addOverlayImg, '⚠️ Awas jangan lupa tugasnya!', 1800, () => {
      showNotif('✅ Berhasil ditambahkan','success');
    }, false);
  });
}

[filterText, statusFilter, priorityFilter, sortBy].forEach(el => {
  if(!el) return;
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});
if(resetFilterBtn) resetFilterBtn.addEventListener('click', () => {
  if(filterText) filterText.value = '';
  if(statusFilter) statusFilter.value = 'all';
  if(priorityFilter) priorityFilter.value = 'all';
  if(sortBy) sortBy.value = 'newest';
  render();
});

if(clearBtnTop) clearBtnTop.addEventListener('click', () => {
  if(todos.length === 0){ alert('Tidak ada tugas untuk dibersihkan.'); return; }
  if(confirm('Hapus semua tugas?')){
    todos = [];
    selectedIds.clear();
    saveTodos();
    render();
    showNotif('🗑 Semua tugas dihapus','danger');
  }
});
if(clearBtnBottom) clearBtnBottom.addEventListener('click', () => clearBtnTop.click());

if(popoutConfirmBtn) popoutConfirmBtn.addEventListener('click', handlePopoutConfirm);
if(popoutCancelBtn) popoutCancelBtn.addEventListener('click', handlePopoutCancel);

render();
