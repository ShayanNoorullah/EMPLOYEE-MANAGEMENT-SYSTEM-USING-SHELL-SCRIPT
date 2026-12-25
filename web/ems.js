// Record logic ported from osproject.sh. Each file is an array of space-separated lines:
// ID FirstName LastName Position Age Salary Phone CNIC Address [Pension]
(function (root) {
  const DEPTS = ['company', 'finance', 'human_resources', 'operation_management', 'marketing', 'information_technology'];
  const FILES = DEPTS.concat(['retired', 'fired']);
  const LABELS = {
    company: 'Company', finance: 'Finance', human_resources: 'Human Resources',
    operation_management: 'Operations Management', marketing: 'Marketing',
    information_technology: 'Information Technology', retired: 'Retired', fired: 'Removed'
  };
  const FIELDS = ['first', 'last', 'position', 'age', 'salary', 'phone', 'cnic', 'address'];

  const clean = v => String(v == null ? '' : v).trim().replace(/\s+/g, '-');
  function parse(line) {
    const p = line.trim().split(/\s+/);
    return { id: p[0], first: p[1] || '', last: p[2] || '', position: p[3] || '', age: p[4] || '', salary: p[5] || '',
      phone: p[6] || '', cnic: p[7] || '', address: p[8] || '', pension: p[9] || '' };
  }
  function fmt(r) {
    return [r.id].concat(FIELDS.map(f => r[f])).concat(r.pension ? [r.pension] : []).join(' ');
  }
  const isHead = d => /^head-of-/i.test(d || '');

  function locate(store, id) {
    for (const f of DEPTS) {
      const i = store[f].findIndex(l => l.split(' ')[0] === id);
      if (i >= 0) return { file: f, index: i, record: parse(store[f][i]) };
    }
    return null;
  }
  function nextId(store) {
    for (let n = 2; ; n++) {
      const id = String(n).padStart(5, '0');
      if (!locate(store, id)) return id;
    }
  }
  function cnicTaken(store, cnic, exceptId) {
    return DEPTS.some(f => store[f].some(l => { const r = parse(l); return r.cnic === cnic && r.id !== exceptId; }));
  }
  function validate(fields) {
    for (const f of FIELDS) if (!clean(fields[f])) return 'Fill in every field.';
    if (!/^\d+$/.test(clean(fields.age))) return 'Age must be a whole number.';
    if (!/^\d+$/.test(clean(fields.salary))) return 'Salary must be a whole number.';
    return null;
  }

  function insert(store, fields, file) {
    const err = validate(fields); if (err) return { error: err };
    const cnic = clean(fields.cnic);
    if (cnicTaken(store, cnic)) return { error: `A record with CNIC ${cnic} already exists.` };
    const r = { id: nextId(store) }; FIELDS.forEach(f => r[f] = clean(fields[f]));
    store[file].push(fmt(r));
    return { id: r.id, msg: `Added ${r.first} ${r.last} to ${LABELS[file]} with ID ${r.id}.`, log: [`echo "${fmt(r)}" >> ${file}.txt`] };
  }

  function remove(store, id) {
    const hit = locate(store, id); if (!hit) return { error: `No employee with ID ${id}.` };
    store[hit.file].splice(hit.index, 1); store.fired.push(fmt(hit.record));
    return { msg: `Moved ${hit.record.first} ${hit.record.last} to the removed list.`,
      log: [`grep "^${id} " ${hit.file}.txt >> fired.txt`, `sed -i "/^${id}/d" ${hit.file}.txt`] };
  }

  function update(store, id, fields) {
    const hit = locate(store, id); if (!hit) return { error: `No employee with ID ${id}.` };
    const err = validate(fields); if (err) return { error: err };
    const cnic = clean(fields.cnic);
    if (cnic !== hit.record.cnic && cnicTaken(store, cnic, id)) return { error: `A record with CNIC ${cnic} already exists.` };
    const r = { id }; FIELDS.forEach(f => r[f] = clean(fields[f]));
    store[hit.file][hit.index] = fmt(r);
    return { msg: `Updated record ${id} in ${LABELS[hit.file]}.`, log: [`sed -i "s/^${id}.*/${fmt(r)}/" ${hit.file}.txt`] };
  }

  function search(store, q) {
    q = q.trim().toLowerCase(); if (!q) return [];
    const out = [];
    for (const f of DEPTS) store[f].forEach(l => {
      const r = parse(l);
      if (r.id === q.padStart(5, '0') && /^\d+$/.test(q) || (r.first + ' ' + r.last).toLowerCase().includes(q)) out.push({ file: f, record: r });
    });
    return out;
  }

  // Retires whoever in company.txt holds the head role, as the script does with grep -in on company.txt.
  function retireHeads(store, designation, pension, exceptId, log) {
    const needle = designation.toLowerCase(), retired = [];
    store.company = store.company.filter(l => {
      const r = parse(l);
      if (r.id !== exceptId && l.toLowerCase().includes(needle)) {
        r.pension = clean(pension); store.retired.push(fmt(r)); retired.push(r); return false;
      }
      return true;
    });
    if (retired.length) log.push(`grep -in "${designation}" company.txt   # retire ${retired.map(r => r.id).join(', ')} with pension ${clean(pension)}`,
      ...retired.map(r => `echo "<record> ${clean(pension)}" >> retired.txt && sed -i "<line>d" company.txt   # ${r.id}`));
    return retired;
  }

  function transfer(store, id, target, opts) {
    const hit = locate(store, id); if (!hit) return { error: `No employee with ID ${id}.` };
    if (hit.file === target) return { error: `${hit.record.first} ${hit.record.last} is already in ${LABELS[target]}.` };
    const r = hit.record, designation = clean(opts.designation) || r.position, salary = clean(opts.salary) || r.salary;
    if (!/^\d+$/.test(salary)) return { error: 'Salary must be a whole number.' };
    if (isHead(designation) && !clean(opts.pension)) return { error: 'Enter a pension for the head who retires.' };
    const log = [`sed -i "/^${id} /d" ${hit.file}.txt`];
    store[hit.file].splice(hit.index, 1);
    r.position = designation; r.salary = salary;
    const retired = isHead(designation) ? retireHeads(store, designation, opts.pension, id, log) : [];
    store[target].push(fmt(r)); log.push(`echo "${fmt(r)}" >> ${target}.txt`);
    return { msg: `Transferred ${r.first} ${r.last} to ${LABELS[target]}` + (retired.length ? `, and retired ${retired.map(x => x.first + ' ' + x.last).join(', ')}.` : '.'), log };
  }

  function promote(store, id, opts) {
    const hit = locate(store, id); if (!hit) return { error: `No employee with ID ${id}.` };
    const r = hit.record, designation = clean(opts.designation), salary = clean(opts.salary) || r.salary;
    if (!designation) return { error: 'Enter the new designation.' };
    if (!/^\d+$/.test(salary)) return { error: 'Salary must be a whole number.' };
    const head = isHead(designation);
    if (head && !clean(opts.pension)) return { error: 'Enter a pension for the head who retires.' };
    r.position = designation; r.salary = salary;
    const log = [`sed -i "s/^${id}.*/${fmt(r)}/" ${hit.file}.txt`];
    store[hit.file][hit.index] = fmt(r);
    let retired = [];
    if (head) {
      retired = retireHeads(store, designation, opts.pension, id, log);
      const now = locate(store, id);
      store[now.file].splice(now.index, 1);
      store.company.push(fmt(r));
      log.push(`echo "${fmt(r)}" >> company.txt`);
      if (now.file !== 'company') log.push(`sed -i "/^${id} /d" ${now.file}.txt`);
    }
    return { msg: `Promoted ${r.first} ${r.last} to ${designation.replace(/-/g, ' ')}` + (head ? ' and moved the record to Company' : '') +
      (retired.length ? `. ${retired.map(x => x.first + ' ' + x.last).join(', ')} retired.` : '.'), log };
  }

  const api = { DEPTS, FILES, LABELS, FIELDS, parse, fmt, isHead, locate, nextId, insert, remove, update, search, transfer, promote };
  if (typeof module !== 'undefined') module.exports = api; else root.EMS = api;
})(this);
