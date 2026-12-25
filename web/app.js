(function () {
  const E = window.EMS, KEY = 'ems-shell-store-v1';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => Number(n).toLocaleString('en-PK');
  const human = s => String(s).replace(/-/g, ' ');
  const fresh = () => JSON.parse(JSON.stringify(window.EMS_FILES));
  let store, current = 'company', view = 'table', logLines = [];

  try { store = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { store = fresh(); }
  E.FILES.forEach(f => { if (!Array.isArray(store[f])) store[f] = []; });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

  function log(lines, msg) {
    const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    logLines.push(`<span class="c"># ${esc(t)}  ${esc(msg)}</span>`, ...lines.map(l => `<span class="p">$</span> ${esc(l)}`));
    logLines = logLines.slice(-60);
    $('log').innerHTML = logLines.join('\n'); $('log').scrollTop = $('log').scrollHeight;
  }
  function toast(msg, bad) {
    const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
  }
  function apply(res) {
    if (res.error) return res.error;
    save(); log(res.log, res.msg); toast(res.msg); render(); return null;
  }

  function stats() {
    const active = E.DEPTS.reduce((s, f) => s + store[f].length, 0);
    const payroll = E.DEPTS.reduce((s, f) => s + store[f].reduce((a, l) => a + (+E.parse(l).salary || 0), 0), 0);
    const depts = E.DEPTS.filter(f => f !== 'company').reduce((s, f) => s + store[f].length, 0);
    $('stats').innerHTML = [
      ['Employees', active, `${store.company.length} in company leadership`],
      ['In departments', depts, '5 departments'],
      ['Total salaries', 'Rs ' + (payroll / 1e6).toFixed(1) + 'M', 'Active employees only'],
      ['Retired · removed', `${store.retired.length} · ${store.fired.length}`, 'Kept in their own files']
    ].map(([a, b, c]) => `<div class="card stat"><div class="muted small">${a}</div><div class="num">${b}</div><div class="muted small">${c}</div></div>`).join('');
  }

  function fileList() {
    $('fileList').innerHTML = E.FILES.map(f => `<button class="file${f === current ? ' on' : ''}" data-file="${f}"><span><span class="fname">${f}.txt</span><span class="muted small">${E.LABELS[f]}</span></span><span class="count">${store[f].length}</span></button>`).join('');
  }

  function rowActions(f, r) {
    if (!E.DEPTS.includes(f)) return '';
    const ic = {
      edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m14 6 4 4"/>',
      transfer: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
      promote: '<path d="M12 19V5M6 11l6-6 6 6"/>',
      remove: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'
    };
    const btn = (act, label, extra = '') => `<button data-act="${act}" data-id="${r.id}" title="${label}" aria-label="${label}"${extra}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ic[act]}</svg></button>`;
    return `<div class="acts">${btn('edit', 'Edit')}${btn('transfer', 'Transfer')}${btn('promote', 'Promote')}${btn('remove', 'Remove', ' class="danger"')}</div>`;
  }
  function table(rows, showFile) {
    if (!rows.length) return '<p class="muted empty">No records.</p>';
    const pension = rows.some(x => x.record.pension);
    return `<div class="tablewrap"><table><tr><th>ID</th><th>Name</th>${showFile ? '<th>File</th>' : ''}<th>Position</th><th>Age</th><th>Salary</th><th>Contact</th>${pension ? '<th>Pension</th>' : ''}<th></th></tr>` +
      rows.map(({ file, record: r }) => `<tr><td class="mono">${esc(r.id)}</td><td><strong>${esc(r.first)} ${esc(r.last)}</strong><div class="muted small mono">CNIC ${esc(r.cnic)}</div></td>${showFile ? `<td>${esc(E.LABELS[file])}</td>` : ''}<td>${E.isHead(r.position) ? '<span class="head">Head</span> ' : ''}${esc(human(r.position))}</td><td>${esc(r.age)}</td><td>${money(r.salary)}</td><td><span class="mono small">${esc(r.phone)}</span><div class="muted small">${esc(human(r.address))}</div></td>${pension ? `<td>${r.pension ? money(r.pension) : ''}</td>` : ''}<td>${rowActions(file, r)}</td></tr>`).join('') + '</table></div>';
  }

  function render() {
    stats(); fileList();
    const q = $('search').value.trim();
    if (q) {
      const hits = E.search(store, q);
      $('fileTitle').textContent = 'Search results'; $('fileSub').textContent = `${hits.length} match${hits.length === 1 ? '' : 'es'} for "${q}" across all departments`;
      $('content').innerHTML = table(hits, true); return;
    }
    $('fileTitle').textContent = E.LABELS[current]; $('fileSub').textContent = `${current}.txt · ${store[current].length} record${store[current].length === 1 ? '' : 's'}`;
    $('content').innerHTML = view === 'raw'
      ? `<pre class="raw"><span class="p">$</span> cat ${current}.txt\n${esc(store[current].join('\n')) || '<span class="muted">(empty)</span>'}</pre>`
      : table(store[current].map(l => ({ file: current, record: E.parse(l) })), false);
  }

  // Dialogs
  let onOk = null;
  const deptOptions = (sel, skip) => E.DEPTS.filter(f => f !== skip).map(f => `<option value="${f}"${f === sel ? ' selected' : ''}>${E.LABELS[f]}</option>`).join('');
  const field = (name, label, value, attrs) => `<label>${label}<input name="${name}" value="${esc(value || '')}" ${attrs || ''}></label>`;
  function open(title, body, ok, okLabel) {
    $('dlgTitle').textContent = title; $('dlgBody').innerHTML = body; $('dlgErr').textContent = ''; $('dlgOk').textContent = okLabel || 'Save';
    onOk = ok; $('dlg').showModal(); const first = $('dlgBody').querySelector('input,select'); if (first) first.focus();
  }
  $('dlgForm').addEventListener('submit', e => {
    if (e.submitter && e.submitter.value === 'cancel') return;
    e.preventDefault();
    const data = Object.fromEntries(new FormData($('dlgForm')));
    const err = onOk(data);
    if (err) { $('dlgErr').textContent = err; return; }
    $('dlg').close();
  });
  const personFields = r => `<div class="form2">${field('first', 'First name', r.first, 'required')}${field('last', 'Last name', r.last, 'required')}${field('position', 'Position', human(r.position), 'required')}${field('age', 'Age', r.age, 'required inputmode="numeric"')}${field('salary', 'Salary (Rs)', r.salary, 'required inputmode="numeric"')}${field('phone', 'Phone', r.phone, 'required')}${field('cnic', 'CNIC', r.cnic, 'required')}${field('address', 'Address', human(r.address), 'required')}</div>`;
  const headNote = '<p class="muted small" data-headnote hidden>A Head-of role retires the current head in Company. Enter their pension.</p><label data-pension hidden>Pension for the retiring head (Rs)<input name="pension" inputmode="numeric"></label>';
  function watchHead() {
    const inp = $('dlgBody').querySelector('[name=designation]'); if (!inp) return;
    const sync = () => { const h = E.isHead(inp.value.trim().replace(/\s+/g, '-')); $('dlgBody').querySelectorAll('[data-headnote],[data-pension]').forEach(x => x.hidden = !h); };
    inp.addEventListener('input', sync); sync();
  }

  $('addBtn').onclick = () => open('Add employee', personFields({}) + `<label>Department<select name="file">${deptOptions(E.DEPTS.includes(current) ? current : 'finance')}</select></label><p class="muted small">ID will be ${E.nextId(store)}, the lowest free number.</p>`,
    d => apply(E.insert(store, d, d.file)), 'Add');

  $('content').addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const id = b.dataset.id, hit = E.locate(store, id); if (!hit) return;
    const r = hit.record, name = `${r.first} ${r.last}`;
    if (b.dataset.act === 'edit') open(`Edit ${name}`, personFields(r), d => apply(E.update(store, id, d)));
    if (b.dataset.act === 'remove') open(`Remove ${name}?`, `<p>The record moves from ${hit.file}.txt to fired.txt.</p>`, () => apply(E.remove(store, id)), 'Remove');
    if (b.dataset.act === 'transfer') { open(`Transfer ${name}`, `<p class="muted small">Now in ${E.LABELS[hit.file]} as ${esc(human(r.position))}.</p><label>New department<select name="target">${deptOptions(null, hit.file)}</select></label><div class="form2">${field('designation', 'Designation', human(r.position))}${field('salary', 'Salary (Rs)', r.salary, 'inputmode="numeric"')}</div>${headNote}`,
      d => apply(E.transfer(store, id, d.target, d)), 'Transfer'); watchHead(); }
    if (b.dataset.act === 'promote') { open(`Promote ${name}`, `<p class="muted small">Now ${esc(human(r.position))} in ${E.LABELS[hit.file]}.</p><div class="form2">${field('designation', 'New designation', '', 'required placeholder="e.g. Head of Finance"')}${field('salary', 'New salary (Rs)', r.salary, 'inputmode="numeric"')}</div>${headNote}`,
      d => apply(E.promote(store, id, d)), 'Promote'); watchHead(); }
  });

  $('fileList').addEventListener('click', e => { const b = e.target.closest('[data-file]'); if (!b) return; current = b.dataset.file; $('search').value = ''; render(); });
  document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { view = b.dataset.view; document.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b)); render(); });
  $('search').addEventListener('input', render);
  $('resetBtn').onclick = () => open('Reset data?', '<p>This puts every file back to the version in the repository and clears your changes.</p>', () => {
    store = fresh(); save(); log(['git checkout -- *.txt'], 'Reset to the repository files'); render(); return null;
  }, 'Reset');

  log(['chmod +x osproject.sh', './osproject.sh'], 'Loaded ' + E.FILES.length + ' record files');
  render();
})();
