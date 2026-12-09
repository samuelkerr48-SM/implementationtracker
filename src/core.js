/* Implementation Planner – shared generator (browser and Node).
   plan(answers)            -> a plan object (timeline, cycles, meetings, walks, actions, warnings)
   buildWorkbook(ExcelJS, answers) -> ExcelJS workbook (the downloadable tracker) */
(function (root) {
var TEMPLATES = root.TEMPLATES || (typeof require !== 'undefined' ? require('./templates.js').TEMPLATES : []);
var BYID = {}; TEMPLATES.forEach(function (t) { BYID[t.id] = t; });

/* ---------- term dates (2026–2027 official; 2028–2030 estimated) ---------- */
var TERMS = [
 ['2026 T4','2026-10-05','2026-12-18',0],
 ['2027 T1','2027-01-27','2027-03-25',0],['2027 T2','2027-04-12','2027-06-25',0],['2027 T3','2027-07-12','2027-09-17',0],['2027 T4','2027-10-04','2027-12-17',0],
 ['2028 T1','2028-01-28','2028-03-31',1],['2028 T2','2028-04-18','2028-06-30',1],['2028 T3','2028-07-17','2028-09-22',1],['2028 T4','2028-10-09','2028-12-20',1],
 ['2029 T1','2029-01-29','2029-03-29',1],['2029 T2','2029-04-16','2029-06-29',1],['2029 T3','2029-07-16','2029-09-21',1],['2029 T4','2029-10-08','2029-12-20',1],
 ['2030 T1','2030-01-29','2030-04-05',1],['2030 T2','2030-04-23','2030-06-28',1],['2030 T3','2030-07-15','2030-09-20',1],['2030 T4','2030-10-07','2030-12-20',1]
].map(function (a) {
  var f = new Date(a[1] + 'T00:00:00Z'), l = new Date(a[2] + 'T00:00:00Z');
  var mon = new Date(f.getTime() - ((f.getUTCDay() + 6) % 7) * 864e5);
  return { k: a[0], first: f, last: l, mon: mon, weeks: Math.floor((l - mon) / 6048e5) + 1, est: !!a[3], tn: +a[0].slice(-1) };
});
var EXPLORE_READY = [['aip', 'Fits the AIP and the school\'s priorities'], ['time', 'Meeting and PL time can be protected'], ['people', 'Leaders and champions are identified'], ['curric', 'Curriculum and resources are in place (or planned)'], ['pause', 'Competing initiatives can be paused'], ['staff', 'Staff have been consulted and see the need']];
function startOf(a) {
  if (a.startMode === 'date' && a.startDate) {
    var d = new Date(String(a.startDate).slice(0, 10) + 'T00:00:00Z');
    if (!isNaN(d)) for (var i = 0; i < TERMS.length; i++) {
      var t = TERMS[i];
      if (d < t.mon) return { si: i, w: 1, date: true, d: d, moved: true };
      if (d <= new Date(t.last.getTime() + 2 * 864e5)) return { si: i, w: Math.min(t.weeks, Math.floor((d - t.mon) / 6048e5) + 1), date: true, d: d };
    }
  }
  return { si: Math.max(1, Math.min(+a.startIdx || 1, TERMS.length - 1)), w: 1, date: false };
}
function vtlmText(f) { return (f.vtlm || []).map(function (e) { return e[0] + ': ' + e[1].join(', '); }).join('; '); }
function termLabel(k) { return k.replace(' T', ' Term '); }
function wkDate(t, w, end) { return new Date(t.mon.getTime() + ((w - 1) * 7 + (end ? 4 : 0)) * 864e5); }

var FILLER = { n: 'Embed and sustain', s: 'Refresh the weakest practices from earlier cycles using learning walk data; induct new staff.', lf: ['Practices from earlier cycles in place', 'Weakest look-fors improving', 'New staff using the practices', 'Consistent across the school'] };

function defaults() {
  return { school: '', leader: 'U.L./Curric. Leader', students: '', support: 'no', kis: '',
    levels: [{lv:'Prep',n:'',comp:false},{lv:'Year 1',n:'',comp:false},{lv:'Year 2',n:'',comp:false},{lv:'Year 3',n:'',comp:false},{lv:'Year 4',n:'',comp:false},{lv:'Year 5',n:'',comp:false},{lv:'Year 6',n:'',comp:false}],
    sch: 'p', focus: ['tcr'], startIdx: 1, len: 4, prep: true, cyc: 5, meet: 3, walk: 3, coach: 'opt', base: null, curric: 'partly' };
}

/* ---------- planning ---------- */
/* ---------- a focus the school creates itself ---------- */
function customTemplate(c) {
  c = c || {};
  var mode = c.mode === 'check' ? 'check' : 'walk', otr = mode === 'walk' && !!c.otr;
  var defLf = mode === 'walk' ? ['Practice used as agreed', 'Every student takes part', 'Teacher checks and responds', 'Routines maintained'] : ['Agreed process followed', 'Evidence recorded', 'Decision made from the evidence', 'Shared with staff'];
  var cyc = (c.cycles || []).filter(function (x) { return x && String(x.n || '').trim(); }).map(function (x) {
    var lf = String(x.lf || '').split(/\n+/).map(function (s) { return s.replace(/^[-•*\d.)\s]+/, '').trim(); }).filter(Boolean).slice(0, 4);
    while (lf.length < 4) lf.push(defLf[lf.length]);
    return { n: String(x.n).trim(), s: String(x.s || '').trim() || 'Agree the steps that will be done the same way every time.', lf: lf };
  });
  if (!cyc.length) cyc = [{ n: 'First practice', s: 'Agree the steps that will be done the same way every time.', lf: defLf.slice() }];
  var t = String(c.t || '').trim() || 'Our focus';
  return { id: 'custom', group: 'Your own', t: t, band: /^(F|\d+)–\d+$/.test(c.band || '') ? c.band : 'F–12', mode: mode, curric: !!c.curric, otr: otr, own: true,
    d: String(c.d || '').trim() || 'A focus created by the school.',
    why: String(c.why || '').trim() || 'Why this matters for our students: add the data and evidence that led to this focus.',
    toa: ['leaders give clear guidance, PL time and support for one practice at a time,', 'teachers will use the agreed ' + t + ' practices consistently in every ' + (mode === 'walk' ? 'lesson' : 'team') + ',', 'students will benefit in ways we can see in our data.'],
    base: (mode === 'walk' ? ['Learning walk: current practice'] : ['Evidence check: current process']).concat(otr ? ['OTR by method'] : []).concat(['Staff survey']),
    cycles: cyc,
    measures: [['Fidelity across look-fors', mode === 'walk' ? 'Learning walks' : 'Evidence checks', 0.8], ['Staff confident using the practices', 'Staff survey', 0.8], ['Student outcome (school to choose the measure)', 'School data', null]].concat(otr ? [['OTR per minute', 'Learning walks', null]] : []),
    events: [], extras: [], suggest: [], sources: ['Focus created by the school. Add the evidence or guidance it draws on.'] };
}

/* ---------- cycle layout: 4–10 teaching weeks, carrying on after the holidays where needed ---------- */
var MINCYC = 4, MAXOWN = 20;
function layCycles(terms, ti, w, L, max, ovAt, endW) {
  var out = [];
  function WK(i) { return endW && i === terms.length - 1 ? Math.min(endW, terms[i].weeks) : terms[i].weeks; }
  function left(t0, w0) { var s = WK(t0) - w0 + 1; for (var j = t0 + 1; j < terms.length; j++) s += WK(j); return s; }
  while (ti < terms.length && out.length < max) {
    if (w > WK(ti)) { ti++; w = 1; continue; }
    var ov = ovAt ? ovAt(out.length) : null, own = !!(ov && (ov.len || ov.tk));
    if (ov && ov.tk) {                                                  /* a chosen start: only ever later than where the last cycle ended */
      var oi = -1; for (var q = 0; q < terms.length; q++) if (terms[q].k === ov.tk) oi = q;
      var ow = Math.max(1, Math.min(+ov.w || 1, oi >= 0 ? WK(oi) : 1));
      if (oi > ti || (oi === ti && ow > w)) { ti = oi; w = ow; }
    }
    var total = left(ti, w), len = Math.min(ov && ov.len ? Math.max(MINCYC, Math.min(MAXOWN, +ov.len)) : L, total);
    if (!own && total - len > 0 && total - len < MINCYC) len = total;  /* no stub shorter than the minimum at the end of the plan */
    var ct = ti, cw = w, rem = len;
    while (rem > WK(ct) - cw + 1) { rem -= WK(ct) - cw + 1; ct++; cw = 1; }
    var ew = cw + rem - 1;
    if (!own) {
      if (ct > ti && ew <= 2 && len - ew >= MINCYC) { ct--; ew = WK(ct); }  /* spills only 1–2 weeks past the holidays: end at the term's end */
      var tail = WK(ct) - ew;
      if (tail > 0 && tail <= 2) ew = WK(ct);                 /* 1–2 weeks left in the term: finish the term */
    }
    out.push({ term: terms[ti], w1: w, endTerm: terms[ct], e2: ew, tlist: terms.slice(ti, ct + 1), own: own });
    ti = ct; w = ew + 1;
  }
  return out;
}
function placeCycle(c, pl) {
  c.term = pl.term; c.w1 = pl.w1; c.endTerm = pl.endTerm; c.e2 = pl.e2;
  c.t2 = pl.endTerm !== pl.term ? pl.endTerm : null;
  c.w2 = c.t2 ? pl.term.weeks : pl.e2;
  c.parts = pl.tlist.map(function (t, i) { return { term: t, w1: i === 0 ? pl.w1 : 1, w2: t === pl.endTerm ? pl.e2 : t.weeks, first: i === 0, last: t === pl.endTerm }; });
  cycWhen(c);
}
function cycWhen(c) {
  if (!c.parts || !c.t2) c.parts = [{ term: c.term, w1: c.w1, w2: c.w2, first: true, last: true }];
  c.weeks = c.parts.reduce(function (s, p) { return s + p.w2 - p.w1 + 1; }, 0);
  c.when = c.t2 ? c.term.k + ' Wk ' + c.w1 + ' to ' + c.endTerm.k + ' Wk ' + c.e2 : c.term.k + ', Wks ' + c.w1 + '–' + c.w2;
  c.whenLong = c.t2 ? termLabel(c.term.k) + ' Wk ' + c.w1 + ' to ' + termLabel(c.endTerm.k) + ' Wk ' + c.e2 + ' (' + c.weeks + ' weeks)' : termLabel(c.term.k) + ', Wks ' + c.w1 + '–' + c.w2;
}

/* a school-added cycle sits after the template cycle it names (after: -1 = first; missing = last); keys stay stable */
var OWN_LF = { walk: ['Practice used as agreed', 'Every student takes part', 'Teacher checks and responds', 'Routines maintained'], check: ['Agreed process followed', 'Evidence recorded', 'Decision made from the evidence', 'Shared with staff'] };
function withOwnCycles(f, own) {
  var out = f.cycles.map(function (c, i) { var o = {}; for (var k in c) o[k] = c[k]; o._k = f.id + ':' + i; return o; });
  own.forEach(function (x) {
    if (!x || !x.id) return;
    var def = OWN_LF[f.mode === 'check' ? 'check' : 'walk'], lf = (x.lf || []).slice(0, 4).map(function (v, j) { return String(v || '').trim() || def[j]; });
    while (lf.length < 4) lf.push(def[lf.length]);
    var c = { n: String(x.n || '').trim() || 'Our own cycle', s: String(x.s || '').trim() || 'Agree the steps that will be done the same way every time.', lf: lf, own: x.id, _k: f.id + ':u' + x.id };
    var at = out.length;
    if (x.after === -1) at = 0;
    else if (x.after !== undefined && x.after !== null && x.after !== '') { for (var j = 0; j < out.length; j++) if (out[j]._k === f.id + ':' + x.after || out[j]._k === f.id + ':u' + x.after) at = j + 1; }
    out.splice(at, 0, c);
  });
  return out;
}
function plan(a) {
  var E = a.edits || {};
  if (a.custom && String(a.custom.t || '').trim()) BYID.custom = customTemplate(a.custom); else delete BYID.custom;
  var F = a.focus.map(function (id) { return BYID[id]; }).filter(Boolean).map(function (f) {
    var e = (E.f || {})[f.id]; if (!e) return f;
    var o = {}; for (var k in f) o[k] = f[k];
    if (typeof e.why === 'string') o.why = e.why;
    if (e.toa) o.toa = f.toa.map(function (x, i) { return typeof e.toa[i] === 'string' ? e.toa[i] : x; });
    if (e.measures) o.measures = e.measures;
    /* the school's own evidence points and cycles */
    if (e.ev && e.ev.length) o.ev = e.ev.filter(function (x) { return String(x || '').trim(); });
    if (e.cyc && e.cyc.length) o.cycles = withOwnCycles(f, e.cyc);
    return o;
  });
  if (!F.length) return null;
  var team = normTeam(a);
  function people(area) { return team.filter(function (x) { return x.areas.indexOf(area) >= 0; }).map(personLabel); }
  function jn() { var out = []; Array.prototype.forEach.call(arguments, function (s) { String(s || '').split(/\s*(?:,|&)\s*/).forEach(function (n) { n = n.trim(); if (n && out.indexOf(n) < 0) out.push(n); }); }); return out.join(', '); }
  var lead = jn.apply(null, people('lead')) || personLabel(team[0]);
  function who(area) { return jn.apply(null, people(area)) || lead; }
  function whoOr(area, fb) { return jn.apply(null, people(area)) || fb; }
  var wPL = who('pl'), wCoach = who('coach'), wWalk = who('walks'), wRes = who('res'), wOps = whoOr('ops', 'Principal');
  var sch = schOf(a), SR = SCH[sch], fr = F.map(function (f) { return bandRange(f.band); });
  var BR = [Math.max(SR[0], Math.min.apply(null, fr.map(function (r) { return r[0]; }))), Math.min(SR[1], Math.max.apply(null, fr.map(function (r) { return r[1]; })))];
  if (BR[0] > BR[1]) BR = SR.slice();
  var band = BR[0] === BR[1] ? lvName(BR[0], BR[0]) : rangeLabel(BR[0], BR[1]);
  var levels = (a.levels || []).filter(function (l) { return (l.lv || l.y1 !== undefined) && (l.n === '' || l.n === null || l.n === undefined || +l.n > 0); })
    .map(function (l) { var y = lvYears(l); return { lv: lvName(y[0], y[1]), n: l.n === undefined ? '' : l.n, y1: y[0], y2: y[1], comp: y[1] > y[0] }; })
    .sort(function (x, y) { return x.y1 - y.y1 || x.y2 - y.y2; });
  levels = levels.filter(function (l) { return overlap([l.y1, l.y2], BR); });
  var levelNames = levels.map(function (l) { return l.lv; });
  var classes = levels.reduce(function (s, l) { return s + (+l.n || 0); }, 0);
  var composite = levels.some(function (l) { return l.comp && (l.n === '' || +l.n > 0); });
  /* start: a whole term, or a chosen date (the school week holding it; a holiday date moves to the next term) */
  var st = startOf(a), si = st.si, w0 = st.w, part = w0 > 1;
  var terms = TERMS.slice(si, si + a.len + (part ? 1 : 0)), endW = part && terms.length > a.len ? w0 - 1 : 0;
  if (part && terms.length <= a.len) endW = 0;
  var prepTerm = a.prep && si > 0 ? TERMS[si - 1] : null;
  var sustainTerm = TERMS[si + a.len + (part ? 1 : 0)] || null;
  function inPlan(t, w) { return !((t === terms[0] && w < w0) || (endW && t === terms[terms.length - 1] && w > endW)); }
  var mode = F.every(function (f) { return f.mode === 'check'; }) ? 'check' : (F.every(function (f) { return f.mode === 'walk'; }) ? 'walk' : 'mixed');
  var walkName = mode === 'walk' ? 'Learning Walks' : (mode === 'check' ? 'Evidence Checks' : 'Walks and Checks');
  var walkWord = mode === 'walk' ? 'learning walk' : (mode === 'check' ? 'evidence check' : 'learning walk or evidence check');
  var otr = F.some(function (f) { return f.otr; });
  var coach = a.coach;
  if (F.some(function (f) { return f.forceCoach; }) && coach === 'none') coach = 'opt';
  var needCurric = F.some(function (f) { return f.curric; }) && a.curric !== 'yes';

  /* cycles: alternate focuses, keep each focus's own order */
  var queue = [], maxc = Math.max.apply(null, F.map(function (f) { return f.cycles.length; }));
  for (var i = 0; i < maxc; i++) F.forEach(function (f) { if (f.cycles[i]) queue.push({ f: f, c: f.cycles[i], key: f.cycles[i]._k || f.id + ':' + i }); });
  /* cycles the school removed (edits.cyc[key].del) are left out; later cycles move up */
  var removed = queue.filter(function (q) { return ((E.cyc || {})[q.key] || {}).del; }).map(function (q) { return { key: q.key, f: q.f, n: q.c.n, own: q.c.own }; });
  queue = queue.filter(function (q) { return !((E.cyc || {})[q.key] || {}).del; });
  var cycles = [], qi = 0, L = Math.max(MINCYC, Math.min(10, +a.cyc || 5));
  var CL = E.cl || {};
  function keyAt(i) { return queue[i] ? queue[i].key : 'fill:' + (i - queue.length); }
  layCycles(terms, 0, st.date ? w0 : (prepTerm ? 1 : 3), L, 1e9, function (i) { return CL[keyAt(i)]; }, endW).forEach(function (pl) {
    var fj = qi - queue.length, src = queue.length ? queue[fj % queue.length] : null;
    var it = queue[qi] || { f: src ? src.f : F[0], key: 'fill:' + fj, c: src && fj < queue.length ? { n: 'Revisit and embed: ' + src.c.n, s: 'Use ' + (src.f.mode === 'walk' ? 'learning walk' : 'evidence check') + ' data to strengthen this practice where it is weakest; re-model, rehearse and coach; induct new staff.', lf: src.c.lf } : FILLER };
    var ce = (E.cyc || {})[it.key] || {};
    var cyc = { id: 'C' + (cycles.length + 1), key: it.key, f: it.f, orig: it.c, own: it.c.own, edited: !!(ce.n || ce.s || ce.lf),
      n: ce.n || it.c.n, s: ce.s || it.c.s, lf: it.c.lf.map(function (x, j) { return ce.lf && ce.lf[j] ? ce.lf[j] : x; }) };
    placeCycle(cyc, pl); cyc.moved = pl.own; cycles.push(cyc); qi++;
  });
  var leftover = queue.slice(qi);

  var MV = E.move || {};

  /* review: cycles marked done keep their place; skipped ones drop out; the rest can restart from a chosen week */
  var RV = a.review || {}, rvDone = RV.done || {}, rvSkip = RV.skip || {}, skipped = [];
  cycles.forEach(function (c) { if (rvDone[c.key]) c.status = 'done'; });
  if (Object.keys(rvSkip).length || (RV.from && RV.from.tk)) {
    var tIndex = function (t) { return TERMS.indexOf(t); };
    var keep = cycles.filter(function (c) { return rvDone[c.key]; });
    skipped = cycles.filter(function (c) { return rvSkip[c.key] && !rvDone[c.key]; });
    var rest = cycles.filter(function (c) { return !rvDone[c.key] && !rvSkip[c.key]; });
    var fromT = RV.from && terms.filter(function (t) { return t.k === RV.from.tk; })[0];
    if (fromT) {
      var lastDone = keep.slice().sort(function (x, y) { return tIndex(x.endTerm) - tIndex(y.endTerm) || x.e2 - y.e2; }).pop();
      var ti = terms.indexOf(fromT), w = Math.max(1, Math.min(+RV.from.w || 1, fromT.weeks));
      if (lastDone && (tIndex(lastDone.endTerm) > tIndex(fromT) || (lastDone.endTerm === fromT && lastDone.e2 >= w))) { ti = terms.indexOf(lastDone.endTerm); w = lastDone.e2 + 1; if (ti < 0) ti = 0; }
      var pool = rest.filter(function (c) { return c.key.indexOf('fill:') !== 0; }).concat(leftover.map(function (q) { return { f: q.f, key: q.key, orig: q.c, n: q.c.n, s: q.c.s, lf: q.c.lf }; })).concat(rest.filter(function (c) { return c.key.indexOf('fill:') === 0; }));
      var placed = [], idx = 0;
      layCycles(terms, ti, w, L, pool.length, function (i) { var k = pool[i] && pool[i].key, o = k && CL[k]; return o ? { len: o.len } : null; }, endW).forEach(function (pl) { var it2 = pool[idx++]; placeCycle(it2, pl); it2.moved = pl.own; placed.push(it2); });
      leftover = pool.slice(idx).filter(function (q) { return q.key.indexOf('fill:') !== 0; }).map(function (q) { return { f: q.f, key: q.key, c: { n: q.n, s: q.s, lf: q.lf } }; });
      rest = placed;
    }
    cycles = keep.concat(rest).sort(function (x, y) { return tIndex(x.term) - tIndex(y.term) || x.w1 - y.w1; });
    cycles.forEach(function (cc, j) { cc.id = 'C' + (j + 1); });
  }

  /* global week index */
  var allTerms = (prepTerm ? [prepTerm] : []).concat(terms);
  var offs = {}, acc = 0; allTerms.forEach(function (t) { offs[t.k] = acc; acc += t.weeks; });
  function g(t, w) { return offs[t.k] + w; }
  function cycleAt(t, w) { for (var j = 0; j < cycles.length; j++) { var c = cycles[j]; if (c.parts.some(function (p) { return p.term === t && w >= p.w1 && w <= p.w2; })) return c; } return null; }

  /* meetings */
  var meetings = [];
  if (prepTerm) meetings.push({ term: prepTerm, w: prepTerm.weeks - 1, opt: false, prep: true });
  terms.forEach(function (t) {
    var W = t.weeks, ws = a.meet >= 5 ? [2, 4, 6, 8, 10].filter(function (x) { return x <= W; }) : a.meet === 3 ? [3, Math.round(W * 0.6), W] : a.meet === 2 ? [3, Math.round(W * 0.6)] : [3];
    ws.forEach(function (w, j) { if (inPlan(t, w)) meetings.push({ term: t, w: w, opt: a.meet === 3 && j === 2 }); });
    if (t === terms[0] && st.date && w0 > 1 && !meetings.some(function (m) { return m.term === t && m.w <= w0 + 1; })) meetings.push({ term: t, w: w0, opt: false });
  });
  function placeAt(x, o) { if (!o) return; var t = allTerms.filter(function (q) { return q.k === o.tk; })[0]; if (!t) return; x.term = t; x.w = Math.max(1, Math.min(+o.w || 1, t.weeks)); x.moved = true; }
  meetings.forEach(function (m, j) { m.ref = 'm' + j; placeAt(m, MV[m.ref]); });
  meetings.sort(function (x, y) { return g(x.term, x.w) - g(y.term, y.w); });
  meetings.forEach(function (m, j) {
    m.no = j + 1; m.label = 'Meeting ' + m.no + (m.opt ? ' (optional)' : '');
    var gm = g(m.term, m.w), gn = meetings[j + 1] ? g(meetings[j + 1].term, meetings[j + 1].w) : 1e9, gp = j > 0 ? g(meetings[j - 1].term, meetings[j - 1].w) : -1e9;
    m.launch = cycles.filter(function (c) { var s = g(c.term, c.w1); return s >= gm - 1 && s < gn - 1; });
    m.review = cycles.filter(function (c) { var e = g(c.endTerm, c.e2); return e < gm && e >= gp; });
  });
  cycles.forEach(function (c) { c.meeting = null; meetings.forEach(function (m) { if (!c.meeting && m.launch.indexOf(c) >= 0) c.meeting = m; }); });

  /* walks / checks */
  var walks = [];
  if (prepTerm) walks.push({ term: prepTerm, w: prepTerm.weeks - 1, cyc: 'Baseline' });
  terms.forEach(function (t, ti) {
    var W = t.weeks, ws = a.walk === 3 ? [2, Math.round(W / 2), W - 1] : a.walk === 2 ? [Math.round(W / 2), W - 1] : [W - 1];
    if (ti === 0 && st.date) ws = ws.filter(function (w) { return w >= w0; });
    if (endW && ti === terms.length - 1) ws = ws.filter(function (w) { return w <= endW; });
    ws.forEach(function (w, j) {
      if (ti === 0 && j === 0 && !prepTerm) { walks.push({ term: t, w: st.date ? Math.max(w0, Math.min(w, w0 + 1)) : 2, cyc: 'Baseline' }); return; }
      var c = cycleAt(t, w); walks.push({ term: t, w: w, cyc: c ? c.id : 'Baseline' });
    });
  });
  walks.forEach(function (x, j) {
    x.ref = 'w' + j; var o = MV[x.ref]; if (!o) return; placeAt(x, o);
    if (x.cyc !== 'Baseline') { var c = cycleAt(x.term, x.w); if (c) x.cyc = c.id; else { var b = cycles.filter(function (q) { return g(q.endTerm, q.e2) < g(x.term, x.w); }).pop(); x.cyc = b ? b.id : 'Baseline'; } }
  });
  walks.sort(function (x, y) { return g(x.term, x.w) - g(y.term, y.w); });
  var baseWalk = walks.filter(function (x) { return x.cyc === 'Baseline'; })[0];

  /* key dates */
  var events = [];
  terms.forEach(function (t) { F.forEach(function (f) { (f.events || []).forEach(function (e) { if (e.lv && !overlap(bandRange(e.lv), BR)) return; if (e.tn === t.tn && e.w1 <= t.weeks && inPlan(t, e.w2) && inPlan(t, e.w1)) events.push({ term: t, w1: e.w1, w2: Math.min(e.w2, t.weeks), t: e.t }); }); }); });
  var seen = {}; events = events.filter(function (e) { var k = e.term.k + e.t; if (seen[k]) return false; seen[k] = 1; return true; });

  /* actions */
  var A = [], pt = prepTerm || terms[0], pw = prepTerm ? prepTerm.weeks : 1;
  var pW = function (back) { return prepTerm ? Math.max(1, pw - back) : 1; };
  var base = (a.base && a.base.length) ? a.base : F.reduce(function (s, f) { return s.concat(f.base); }, []);
  /* Explore (AERO): team, need and goal, evidence, fit and readiness, decision */
  var X = a.explore || {}, xt = TERMS[si - 1] || terms[0], xw = Math.min(5, Math.max(1, (prepTerm ? prepTerm.weeks - 4 : xt.weeks - 4))), xDone = X.decision === 'go' || X.decision === 'cond';
  var nReady = EXPLORE_READY.filter(function (r) { return X.ready && X.ready[r[0]]; }).length;
  A.push({ band: 'EXPLORE – ' + termLabel(xt.k).toUpperCase() });
  [['Form the implementation team' + (X.team ? ': ' + X.team : '') + ' and agree how it will meet.', 'Principal', 1, 1],
   ['Use school data to define the need and the goal for students' + (X.goal ? ' (' + X.goal + ')' : '') + '.', jn(lead, 'Principal'), 1, 2],
   ['Check the evidence for ' + F.map(function (f) { return f.t; }).join(' and ') + ' and what it asks of teachers.', lead, 2, 3],
   ['Check fit and readiness (enablers and barriers): time, people, curriculum, competing initiatives; consult staff.', jn(lead, 'Principal'), 3, Math.max(3, xw - 1)],
   ['Decide: go, go with conditions, or not yet' + (X.decision ? ' (decided: ' + ({ go: 'go', cond: 'go with conditions', no: 'not yet' })[X.decision] + ')' : '') + '.', 'Principal', Math.max(3, xw), Math.max(3, xw)]]
    .forEach(function (x, j) { A.push({ id: 'E' + (j + 1), st: 'Explore', tx: x[0], who: x[1], term: xt, w1: Math.min(x[2], xt.weeks), w2: Math.min(x[3], xt.weeks), done: xDone }); });
  A.push({ band: 'PREPARE – ' + termLabel(pt.k).toUpperCase() });
  A.push({ id: 'P1', st: 'Prepare', tx: 'Confirm the plan, the focus' + (F.length > 1 ? 'es' : '') + ', the leadership team and who leads each part (lead: ' + lead + ').', who: 'Principal', term: pt, w1: pW(2), w2: pW(2) });
  var pn = 2;
  if (needCurric) A.push({ id: 'P' + pn++, st: 'Prepare', tx: (a.curric === 'partly' ? 'Finish agreeing' : 'Agree') + ' a documented curriculum (e.g. VLP yearly overviews) before delivery starts, so practice can build on what has been taught.', who: jn('Principal', lead), term: pt, w1: pW(2), w2: pW(1) });
  if (composite) A.push({ id: 'P' + pn++, st: 'Prepare', tx: 'Decide how composite classes use level-based curriculum overviews (e.g. a two-year cycle).', who: jn('Principal', lead), term: pt, w1: pW(2), w2: pW(1) });
  A.push({ id: 'P' + pn++, st: 'Prepare', tx: 'Book meetings, ' + walkWord + ' times' + (coach !== 'none' ? ' and coaching release' : '') + ', CRT cover and any school visits in the calendar; pause competing initiatives.', who: wOps, term: pt, w1: pW(1), w2: pW(0) });
  A.push({ id: 'P' + pn++, st: 'Prepare', tx: 'Gather resources for the first cycles and share the plan with staff.', who: wRes, term: pt, w1: pW(1), w2: pW(0) });
  A.push({ id: 'P' + pn++, st: 'Prepare', tx: 'Baseline ' + walkWord + 's: ' + base.join(', ') + '.', who: wWalk, term: baseWalk ? baseWalk.term : (prepTerm || terms[0]), w1: baseWalk ? baseWalk.w : (prepTerm ? pw - 1 : 2), w2: baseWalk ? baseWalk.w : (prepTerm ? pw - 1 : 2) });
  if (events.length) {
    A.push({ band: 'KEY DATES' });
    events.forEach(function (e, j) { A.push({ id: 'K' + (j + 1), st: 'Deliver', tx: e.t + '.', who: jn('Teachers', lead), term: e.term, w1: e.w1, w2: e.w2 }); });
  }
  {
    A.push({ band: 'PL LOGISTICS – CRT COVER, BOOKINGS AND SCHOOL VISITS' });
    terms.forEach(function (t, j) {
      var tc = cycles.filter(function (c) { return c.term === t; }), tw = walks.filter(function (w) { return w.term === t; }).length;
      var bits = ['book CRT cover' + (coach !== 'none' ? ' for coaching release' : '') + (tw ? (coach !== 'none' ? ' and ' : ' for ') + tw + ' ' + walkWord + (tw > 1 ? 's' : '') : ''), 'confirm meeting dates and rooms', 'print or share resources for ' + (tc.length ? tc.map(function (c) { return c.id; }).join(', ') : 'the term')];
      if (j === 0) bits.push('arrange any school visits to see the practice in action');
      A.push({ id: 'L' + (j + 1), st: 'Deliver', tx: termLabel(t.k) + ': ' + bits.join('; ') + '.', who: wOps, term: j === 0 && prepTerm ? prepTerm : t, w1: j === 0 && prepTerm ? Math.max(1, prepTerm.weeks - 1) : 1, w2: j === 0 && prepTerm ? prepTerm.weeks : 1 });
    });
  }
  cycles.forEach(function (c) {
    A.push({ band: c.id + ': ' + c.n.toUpperCase() + ' (' + c.when.toUpperCase() + ')' });
    var k = c.id.slice(1);
    A.push({ id: 'D' + k + '.1', st: 'Deliver', tx: (c.meeting ? 'Launch at ' + c.meeting.label.replace(' (optional)', '') + ': ' : 'Launch with a short briefing and a one-page guide: ') + c.n + '.', who: wPL, term: c.term, w1: c.w1, w2: c.w1 });
    if (c.f.mode === 'walk') A.push({ id: 'D' + k + '.2', st: 'Deliver', tx: 'Model it in each level team; teachers teach the routine to students.', who: jn(wPL, 'champions'), term: c.term, w1: c.w1, w2: Math.min(c.w1 + 1, c.w2) });
    else A.push({ id: 'D' + k + '.2', st: 'Deliver', tx: 'Show a worked example in each team and agree what "done" looks like.', who: wPL, term: c.term, w1: c.w1, w2: Math.min(c.w1 + 1, c.w2) });
    if (coach !== 'none' && c.w2 - c.w1 >= 2) A.push({ id: 'D' + k + '.3', st: 'Deliver', tx: coach === 'opt' ? 'Optional coaching for teachers who want it (Coaching sheet).' : 'Coaching cycle with every teacher: observe, one action step, follow up (Coaching sheet).', who: wCoach, term: c.term, w1: c.w1 + 1, w2: c.w2 - 1 });
    walks.filter(function (w) { return w.cyc === c.id; }).forEach(function (w, j) { A.push({ id: 'D' + k + '.' + (4 + j), st: 'Deliver', tx: (w.term === c.endTerm && w.w >= c.e2 - 1 ? 'End-of-cycle ' : 'Mid-cycle ') + walkWord + ' (' + walkName + ' sheet).', who: wWalk, term: w.term, w1: w.w, w2: w.w }); });
    A.push({ id: 'D' + k + '.9', st: 'Deliver', tx: 'Decide: move on, revisit or extend (Cycles sheet).', who: jn(lead, 'Principal'), term: c.endTerm, w1: c.e2, w2: c.e2 });
    if (c.status === 'done') for (var ai = A.length - 1; ai >= 0 && !A[ai].band; ai--) A[ai].done = true;
  });
  if (sustainTerm) {
    A.push({ band: 'SUSTAIN – ' + termLabel(sustainTerm.k).toUpperCase() });
    A.push({ id: 'S1', st: 'Sustain', tx: 'Add the agreed practices to planning templates, handbooks and the instructional model.', who: wRes, term: sustainTerm, w1: 1, w2: 5 });
    A.push({ id: 'S2', st: 'Sustain', tx: 'Induction for new staff: one-page guide and a buddy.', who: wRes, term: sustainTerm, w1: 1, w2: 5 });
    A.push({ id: 'S3', st: 'Sustain', tx: 'One ' + walkWord + ' each term from here on; refresh any practice that slips.', who: wWalk, term: sustainTerm, w1: 3, w2: Math.min(9, sustainTerm.weeks) });
    A.push({ id: 'S4', st: 'Sustain', tx: 'Review the measures and decide the next focus' + (leftover.length ? ' (including the ' + leftover.length + ' cycle(s) that did not fit)' : '') + '.', who: jn('Principal', lead), term: sustainTerm, w1: 4, w2: Math.min(8, sustainTerm.weeks) });
  }

  /* school edits to actions: an edit only applies while the generated text it replaced is unchanged */
  var stale = 0, actE = E.act || {};
  A = A.filter(function (x) {
    if (x.band || !actE[x.id]) return true;
    var e = actE[x.id];
    if (e.orig !== undefined && e.orig !== x.tx) { stale++; return true; }
    x.origTx = x.tx; x.origWho = x.who;
    if (e.del) return false;
    if (e.tx) x.tx = e.tx; if (e.who) x.who = e.who; x.edited = true;
    return true;
  });
  A = A.filter(function (x, j) { return !x.band || (A[j + 1] && !A[j + 1].band); });
  var added = (E.add || []).filter(function (x) { return x && x.tx; });
  if (added.length) {
    var allT = (prepTerm ? [prepTerm] : []).concat(terms).concat(sustainTerm ? [sustainTerm] : []);
    var addRows = added.map(function (x, j) {
      var t = allT.filter(function (q) { return q.k === x.tk; })[0] || terms[0];
      var w1 = Math.max(1, Math.min(+x.w1 || 1, t.weeks)), w2 = Math.max(w1, Math.min(+x.w2 || w1, t.weeks));
      return { id: 'A' + (j + 1), st: x.st || 'Deliver', tx: x.tx, who: x.who || lead, term: t, w1: w1, w2: w2, added: true, ai: j };
    });
    /* an added action with a place (at: 'D3.2' = after that action, '^D3.1' = before it) goes there; the rest go at the end */
    var loose = [];
    addRows.forEach(function (r, j) {
      var at = String(added[j].at || ''), before = at.charAt(0) === '^', id = before ? at.slice(1) : at, ix = -1;
      if (id) for (var q = 0; q < A.length; q++) if (!A[q].band && A[q].id === id) { ix = q; break; }
      if (ix < 0) { loose.push(r); return; }
      if (!before) { ix++; while (ix < A.length && A[ix].added) ix++; }
      r.placed = true; if (before) r.before = id; A.splice(ix, 0, r);
    });
    if (loose.length) { A.push({ band: 'ACTIONS ADDED BY THE SCHOOL' }); A = A.concat(loose); }
  }

  /* warnings */
  var warn = [];
  if (stale) warn.push(stale + ' edited action(s) no longer match the plan after the timeline changed, so the generated wording is used. Check the Actions section.');
  if (leftover.length) warn.push(leftover.length + ' cycle(s) do not fit this timeline: ' + leftover.map(function (x) { return x.c.n; }).join(', ') + '. They are listed on the Plan sheet as "next plan". Choose a longer plan or shorter cycles to include them.');
  if (needCurric) warn.push('A documented curriculum is ' + (a.curric === 'partly' ? 'still being agreed' : 'not yet agreed') + ', so an agreement step comes first. Consider adding the Documented curriculum tracker.');
  if (composite) warn.push('Composite classes: a decision on how they use level-based overviews is added.');
  if (F.length > 1) warn.push('Two focuses share the same meetings and ' + walkWord + 's; cycles alternate, so each focus moves at half speed.');
  var unlaunched = cycles.filter(function (c) { return !c.meeting; }).length;
  if (skipped.length) warn.push(skipped.length + ' cycle(s) skipped at review: ' + skipped.map(function (x) { return x.n; }).join(', ') + '. They are listed on the Plan sheet.');
  if (unlaunched) warn.push(unlaunched + ' cycle(s) start without a meeting, so they launch with a short briefing and a one-page guide.');
  if (terms.some(function (t) { return t.est; }) || (sustainTerm && sustainTerm.est)) warn.push('Term dates from 2028 are estimated; update them on the Term Dates sheet when published.');
  var suggest = [];
  F.forEach(function (f) { (f.suggest || []).forEach(function (id) { if (a.focus.indexOf(id) < 0 && suggest.indexOf(id) < 0 && BYID[id]) suggest.push(id); }); });
  if (needCurric && a.focus.indexOf('curriculum') < 0 && suggest.indexOf('curriculum') < 0) suggest.unshift('curriculum');
  suggest = suggest.filter(function (id) { return bandFor(BYID[id].band, sch); });

  return { start: st, endW: endW, explore: X, exploreTerm: xt, exploreW: xw, exploreReady: nReady, F: F, lead: lead, team: team, whoPL: wPL, whoOps: wOps, band: band, bandRange: BR, sch: sch, levels: levels, levelNames: levelNames, classes: classes, composite: composite, terms: terms, prepTerm: prepTerm, sustainTerm: sustainTerm, allTerms: allTerms,
    cycles: cycles, leftover: leftover, removed: removed, meetings: meetings, walks: walks, baseWalk: baseWalk, moved: Object.keys(MV).length, events: events, actions: A, warnings: warn, suggest: suggest,
    stale: stale, skipped: skipped, review: RV, mode: mode, walkName: walkName, walkWord: walkWord, otr: otr, coach: coach, base: base, needCurric: needCurric };
}

/* ---------- workbook ---------- */
var C = { NAVY: '1F1646', ACC: '3E7CB1', BABY: 'BDE0F5', TINT: 'EAF4FB', GREY: 'F5F8FB', INP: 'FFF7D6', RED: 'B3261E', GRN: 'C9EED0', DGRN: '1B5E20', AMB: 'FFE9B3', DAMB: '7A4F00', PNK: 'F9C9D3', LINE: 'BFBFCF' };
function argb(h) { return { argb: 'FF' + h }; }
function colL(n) { var s = ''; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
var BOX = { top: { style: 'thin', color: argb(C.LINE) }, left: { style: 'thin', color: argb(C.LINE) }, bottom: { style: 'thin', color: argb(C.LINE) }, right: { style: 'thin', color: argb(C.LINE) } };

function hx(h) { h = String(h || '').replace('#', ''); return /^[0-9a-f]{6}$/i.test(h) ? h.toUpperCase() : null; }
function mixHex(a, b, t) { var A = parseInt(a, 16), B = parseInt(b, 16), o = ''; [16, 8, 0].forEach(function (s) { var v = Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t); o += ('0' + v.toString(16)).slice(-2); }); return o.toUpperCase(); }
function lum(h) { var n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
function darkEnough(h) { var i = 0; while (lum(h) > 0.18 && i < 12) { h = mixHex(h, '000000', 0.15); i++; } return h; }
var AREAS = [['lead', 'Overall lead'], ['pl', 'PL and meetings'], ['coach', 'Instructional coaching'], ['walks', 'Learning walks and data'], ['ops', 'PL logistics (CRT cover, bookings, school visits)'], ['res', 'Resources and documents']];
function AREA_TEXT(k, P) {
  return ({ lead: 'owns the plan and decides at each checkpoint with the Principal', pl: 'runs meetings and PL: launches each cycle, models the codified steps', coach: 'leads instructional coaching' + (P.coach === 'none' ? ' (if added)' : ''),
    walks: 'runs ' + P.walkWord + 's, collects and summarises the data', ops: 'organises the PL cycle: calendar, CRT cover, rooms and school visits', res: 'prepares resources, guides, planning templates and induction' })[k] || k;
}
/* bands: 'F–6', '7–10', 'F–12' etc. as a range of year levels (F = 0) */
var SCH = { p: [0, 6], s: [7, 12], ps: [0, 12] };
function bandRange(b) { var m = String(b || '').match(/^(F|\d+)\s*[–-]\s*(\d+)$/); if (!m) return [0, 12]; return [m[1] === 'F' ? 0 : +m[1], +m[2]]; }
function rangeLabel(lo, hi) { return (lo === 0 ? 'F' : lo) + '–' + hi; }
function overlap(r1, r2) { return r1[0] <= r2[1] && r2[0] <= r1[1]; }
/* the levels a focus covers in this school: its band cut to the school's range */
function bandFor(b, sch) { var r = bandRange(b), s = SCH[sch] || SCH.p; if (!overlap(r, s)) return null; var lo = Math.max(r[0], s[0]), hi = Math.min(r[1], s[1]); return lo === hi ? lvName(lo, lo) : rangeLabel(lo, hi); }
function schOf(a) { if (a && SCH[a.sch]) return a.sch; var lv = (a && a.levels) || [], lo = 99, hi = -1; lv.forEach(function (l) { var y = lvYears(l); lo = Math.min(lo, y[0]); hi = Math.max(hi, y[1]); }); return hi < 0 ? 'p' : lo >= 7 ? 's' : hi >= 7 ? 'ps' : 'p'; }
function lvYears(l) {
  if (l.y1 !== undefined && l.y1 !== null && l.y1 !== '') return [+l.y1, l.y2 === undefined || l.y2 === '' ? +l.y1 : +l.y2];
  var ys = String(l.lv || '').replace(/Year\s*/gi, '').split(/[\/\-–]/).map(function (s) { s = s.trim(); return /^(prep|f|p|foundation)$/i.test(s) ? 0 : parseInt(s, 10); }).filter(function (n) { return n >= 0 && n <= 12; });
  if (!ys.length) ys = [0];
  return [Math.min.apply(null, ys), Math.max.apply(null, ys)];
}
function lvName(a, b) { if (a === b) return a === 0 ? 'Prep' : 'Year ' + a; var o = []; for (var i = a; i <= b; i++) o.push(i === 0 ? 'F' : String(i)); return o.join('/'); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function personLabel(x) { return x ? (x.name ? x.name + ' (' + x.role + ')' : x.role) : 'U.L./Curric. Leader'; }
function normTeam(a) {
  var t = (a.team || []).filter(function (x) { return x && x.role; }).map(function (x) { return { role: String(x.role).trim(), name: String(x.name || '').trim(), areas: (x.areas || []).slice() }; });
  if (!t.length) t = [{ role: a.leader || 'U.L./Curric. Leader', name: '', areas: ['lead', 'pl', 'coach', 'walks', 'res'] }];
  return t;
}
function buildWorkbook(ExcelJS, a) {
  var keep = {}; for (var k in C) keep[k] = C[k];
  var col = a.colours || {};
  if (col.xl !== false && hx(col.main) && hx(col.accent) && hx(col.light)) {
    C.NAVY = darkEnough(hx(col.main)); C.ACC = darkEnough(hx(col.accent));
    C.BABY = mixHex(hx(col.light), hx(col.accent), 0.18); C.TINT = mixHex(hx(col.light), 'FFFFFF', 0.45);
  }
  try { return buildWb(ExcelJS, a); } finally { for (var k2 in keep) C[k2] = keep[k2]; }
}
function buildWb(ExcelJS, a) {
  var P = plan(a); if (!P) throw new Error('Choose a focus');
  var wb = new ExcelJS.Workbook();
  wb.creator = 'Implementation Planner'; wb.calcProperties.fullCalcOnLoad = true;
  var school = a.school || '[School name]';
  var title = P.F.map(function (f) { return f.t; }).join(' + ');

  function sheet(name, tab) {
    var ws = wb.addWorksheet(name, { properties: { tabColor: argb(tab || C.BABY) }, views: [{ showGridLines: false }],
      pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true } });
    ws.headerFooter.oddHeader = '&L' + school + ' – ' + title.replace(/&/g, '&&');
    ws.headerFooter.oddFooter = '&RPage &P of &N';
    return ws;
  }
  function font(o) { o = o || {}; return { name: 'Arial', size: o.size || 10, bold: !!o.bold, italic: !!o.italic, color: argb(o.color || '000000') }; }
  function put(ws, r, c, v, o) {
    o = o || {}; var cell = ws.getCell(r, c);
    if (typeof v === 'string' && v.charAt(0) === '=') cell.value = { formula: v.slice(1) }; else if (v !== undefined && v !== null) cell.value = v;
    cell.font = font({ bold: o.bold, italic: o.italic, color: o.fc || (o.inp ? '0000FF' : '000000'), size: o.size });
    cell.alignment = { wrapText: true, vertical: o.vc || 'top', horizontal: o.center ? 'center' : (o.h || 'left') };
    if (o.border !== false) cell.border = BOX;
    if (o.inp) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: argb(C.INP) };
    if (o.fill) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: argb(o.fill) };
    if (o.fmt) cell.numFmt = o.fmt;
    return cell;
  }
  function label(ws, r, c, v, fill) { return put(ws, r, c, v, { bold: true, fc: C.NAVY, fill: fill || C.TINT }); }
  function title2(ws, t, sub, span) {
    put(ws, 1, 1, t, { bold: true, size: 16, fc: C.NAVY, border: false });
    ws.getCell(1, 1).alignment = { wrapText: false, vertical: 'top' };
    put(ws, 2, 1, sub, { italic: true, fc: '555555', border: false }); ws.getCell(2, 1).alignment = { wrapText: false };
    for (var c = 1; c <= span; c++) ws.getCell(3, c).border = { bottom: { style: 'medium', color: argb(C.ACC) } };
  }
  function header(ws, r, cols, widths, h) {
    cols.forEach(function (x, i) {
      var cell = put(ws, r, i + 1, x, { bold: true, fc: 'FFFFFF', fill: C.NAVY, center: true, vc: 'middle' });
      if (widths) ws.getColumn(i + 1).width = widths[i];
    });
    ws.getRow(r).height = h || 30;
  }
  function section(ws, r, t) { put(ws, r, 1, t, { bold: true, fc: C.ACC, size: 12, border: false }); }
  function band(ws, r, t, n) { ws.mergeCells(r, 1, r, n); put(ws, r, 1, t, { bold: true, fc: C.NAVY, fill: C.BABY, vc: 'middle' }); for (var c = 2; c <= n; c++) ws.getCell(r, c).border = BOX; ws.getRow(r).height = 20; }
  function merged(ws, r, c1, c2, v, o) { ws.mergeCells(r, c1, r, c2); put(ws, r, c1, v, o); for (var c = c1 + 1; c <= c2; c++) ws.getCell(r, c).border = BOX; }
  function dv(ws, ref, list) {
    var f = '"' + list.join(',') + '"';
    if (f.length > 250) f = '"' + list.slice(0, 20).join(',') + '"';
    var m = ref.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/);
    var c1 = ws.getColumn(m[1]).number, c2 = ws.getColumn(m[3]).number;
    for (var r = +m[2]; r <= +m[4]; r++) for (var c = c1; c <= c2; c++) ws.getCell(r, c).dataValidation = { type: 'list', allowBlank: true, formulae: [f] };
  }
  var prio = 1;
  function cf(ws, ref, pairs) {
    var first = ref.split(':')[0].replace(/(\D+)(\d+)/, '$1$2');
    ws.addConditionalFormatting({ ref: ref, rules: pairs.map(function (p) {
      return { type: 'expression', priority: prio++, formulae: [p[0].replace(/@/g, first)], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: argb(p[1]) }, font: { color: argb(p[2]), bold: true } } };
    }) });
  }
  var ST = ['Not started', 'In progress', 'Complete', 'At risk', 'On hold'];
  var STCF = [['@="Complete"', C.GRN, C.DGRN], ['@="In progress"', C.AMB, C.DAMB], ['@="At risk"', C.PNK, C.RED], ['@="On hold"', 'E0E0E6', '444444']];
  var YNCF = [['@="Y"', C.GRN, C.DGRN], ['@="N"', C.PNK, C.RED]];
  var METCF = [['@="Yes"', C.GRN, C.DGRN], ['@="Not yet"', C.AMB, C.DAMB]];

  /* --- Read Me --- */
  var rm = sheet('Read Me');
  title2(rm, title + ': Implementation Tracker', school + ' | AERO staged approach | ' + termLabel(P.terms[0].k) + (P.start && P.start.date && P.start.w > 1 ? ' Week ' + P.start.w : '') + ' to ' + termLabel(P.terms[P.terms.length - 1].k) + (P.endW ? ' Week ' + P.endW : ''), 2);
  rm.getColumn(1).width = 28; rm.getColumn(2).width = 100;
  var rows = [['HOW TO USE', null], ['1. Plan', 'Why this focus, Theory of Action, roles, the sequence of cycles with codified steps, key dates and measures.'],
    ['2. Actions', 'Every action with dates. Update Status; dates and flags calculate from Term Dates.'], ['3. Meetings', 'Each meeting with what it launches and reviews. Record the date held and decisions.'],
    ['4. Cycles', 'One row per cycle: look-fors, tick off launch, modelling and coaching, and record the decision. Fidelity comes from the ' + P.walkName + ' sheet.'],
    ['5. ' + P.walkName, 'One row per visit or check: choose the cycle, then mark LF1–LF4 Y / N / NA (see the Cycles sheet for what they mean). Year level or team only; no class or teacher names.' + (P.otr ? ' Tally opportunities to respond (OTR) by method.' : '')]];
  if (P.coach !== 'none') rows.push(['Coaching', 'One row per coaching conversation.']);
  P.F.forEach(function (f) { (f.extras || []).forEach(function (x) { rows.push([x.name, x.sub || x.title]); }); });
  rows = rows.concat([['Dashboard', 'Read-only summary.'], ['', null], ['ROLE TAG', null], [P.team.map(personLabel).join(', '), (P.team.some(function (x) { return x.role === 'U.L./Curric. Leader'; }) ? 'U.L./Curric. Leader is used where the maths or literacy curriculum leader, or unit leaders, will do the work. The school decides who; use Find and Replace to update. ' : '') + 'Actions go to whoever is tagged for that work on the Plan sheet (Roles).'], ['', null],
    ['CELL LEGEND', null], ['Yellow cell, blue text', 'Input'], ['White cell, black text', 'Formula or plan content'], ['', null],
    ['KEY TERMS', null], ['Fidelity', '% of applicable look-fors observed (Y out of Y + N). Target 80%.']]);
  if (P.otr) rows.push(['OTR', 'Opportunity to respond: a question or prompt that asks students to respond. Whole-class OTR = choral, think-pair-share, mini whiteboards, gestures or cards. DET PCMS guidance: review material 8–12 per minute (about 90% accuracy); new material 4–6 per minute (about 80%).']);
  rows.push(['Generated', 'Implementation Planner, ' + new Date().toISOString().slice(0, 10) + '. Term dates for 2026–2027 are official (vic.gov.au); later terms are estimated.']);
  rows.forEach(function (x, i) {
    var r = 5 + i, A1 = rm.getCell(r, 1), B1 = rm.getCell(r, 2);
    A1.value = x[0]; B1.value = x[1];
    if (x[1] === null && x[0]) A1.font = font({ bold: true, color: C.ACC, size: 11 }); else { A1.font = font({ bold: true, color: C.NAVY }); B1.font = font(); B1.alignment = { wrapText: true, vertical: 'top' }; }
    if (x[0] === 'Yellow cell, blue text') { A1.fill = { type: 'pattern', pattern: 'solid', fgColor: argb(C.INP) }; A1.font = font({ bold: true, color: '0000FF' }); }
  });
  rm.pageSetup.fitToHeight = 1;

  /* --- Term Dates --- */
  var td = sheet('Term Dates');
  title2(td, 'Term Dates', 'Inputs. Week 1 Monday is calculated and drives every date.', 5);
  header(td, 5, ['Term', 'First day', 'Last day', 'Week 1 Monday', 'Source'], [12, 18, 18, 18, 30]);
  TERMS.forEach(function (t, i) {
    var r = 6 + i; label(td, r, 1, t.k);
    put(td, r, 2, t.first, { inp: true, center: true, fmt: 'ddd d mmm yyyy' }); put(td, r, 3, t.last, { inp: true, center: true, fmt: 'ddd d mmm yyyy' });
    put(td, r, 4, '=B' + r + '-WEEKDAY(B' + r + ',3)', { center: true, fmt: 'ddd d mmm yyyy' }); put(td, r, 5, t.est ? 'Estimated – update when published' : 'Official (vic.gov.au)', { fc: t.est ? '555555' : C.DGRN });
  });
  var TL = 5 + TERMS.length, TERMR = "'Term Dates'!$A$6:$A$" + TL, MONR = "'Term Dates'!$D$6:$D$" + TL;
  function sD(tc, wc, r, end) { return '=INDEX(' + MONR + ',MATCH(' + tc + r + ',' + TERMR + ',0))+(' + wc + r + '-1)*7' + (end ? '+4' : ''); }

  /* --- Learning walks / checks --- */
  var lw = sheet(P.walkName, C.NAVY);
  var CYCN = ['Baseline'].concat(P.cycles.map(function (c) { return c.id; })).concat(['Sustain']);
  var cols = ['Date', 'Cycle', P.mode === 'check' ? 'Team / level' : 'Level'], widths = [11, 10, 13];
  var otrCols = ['Minutes observed', 'Hands up', 'Cold call', 'Choral response', 'Think-pair-share', 'Mini whiteboards', 'Other whole class', 'Total OTR', 'OTR per minute', 'Whole-class OTR %'];
  if (P.otr) { cols = cols.concat(otrCols); widths = widths.concat([9, 8, 8, 9, 9, 10, 9, 8, 9, 10]); }
  var lf0 = cols.length + 1;
  cols = cols.concat(['LF1', 'LF2', 'LF3', 'LF4', 'Y', 'Y + N', 'Fidelity %', 'Notes (strength; next step)']); widths = widths.concat([7, 7, 7, 7, 6, 7, 10, 46]);
  title2(lw, P.walkName, 'One row per ' + P.walkWord + '. LF1–LF4 for each cycle are listed on the Cycles sheet. Y / N / NA. Record level or team only: no class or teacher names.', cols.length);
  header(lw, 5, cols, widths, P.otr ? 48 : 30);
  var L0 = 6, LL = 205;
  var cLF = colL(lf0), cLF4 = colL(lf0 + 3), cY = colL(lf0 + 4), cYN = colL(lf0 + 5), cFid = colL(lf0 + 6), cNote = colL(lf0 + 7);
  for (var r = L0; r <= LL; r++) {
    for (var c = 1; c < lf0 + 4; c++) {
      var isF = P.otr && (c === 11 || c === 12 || c === 13);
      if (isF) continue;
      put(lw, r, c, null, { inp: true, center: true, fmt: c === 1 ? 'd mmm yy' : undefined });
    }
    if (P.otr) {
      put(lw, r, 11, '=IF(COUNT(E' + r + ':J' + r + ')=0,"",SUM(E' + r + ':J' + r + '))', { center: true });
      put(lw, r, 12, '=IF(OR(K' + r + '="",D' + r + '="",D' + r + '=0),"",K' + r + '/D' + r + ')', { center: true, fmt: '0.0' });
      put(lw, r, 13, '=IF(OR(K' + r + '="",K' + r + '=0),"",SUM(G' + r + ':J' + r + ')/K' + r + ')', { center: true, fmt: '0%' });
    }
    put(lw, r, lf0 + 4, '=IF(B' + r + '="","",COUNTIF(' + cLF + r + ':' + cLF4 + r + ',"Y"))', { center: true });
    put(lw, r, lf0 + 5, '=IF(B' + r + '="","",COUNTIF(' + cLF + r + ':' + cLF4 + r + ',"Y")+COUNTIF(' + cLF + r + ':' + cLF4 + r + ',"N"))', { center: true });
    put(lw, r, lf0 + 6, '=IF(OR(' + cYN + r + '="",' + cYN + r + '=0),"",' + cY + r + '/' + cYN + r + ')', { center: true, fmt: '0%' });
    put(lw, r, lf0 + 7, null, { inp: true });
  }
  // example row
  var ex = [new Date(Date.UTC(2027, 1, 1)), 'Baseline', 'EXAMPLE'];
  ex.forEach(function (v, i) { lw.getCell(L0, i + 1).value = v; });
  if (P.otr) [10, 8, 2, 0, 0, 0, 0].forEach(function (v, i) { lw.getCell(L0, 4 + i).value = v; });
  ['Y', 'N', 'N', 'Y'].forEach(function (v, i) { lw.getCell(L0, lf0 + i).value = v; });
  lw.getCell(L0, lf0 + 7).value = 'Example row – delete when you begin.';
  dv(lw, 'B' + L0 + ':B' + LL, CYCN); dv(lw, 'C' + L0 + ':C' + LL, P.levelNames.concat(P.mode === 'check' ? ['Leadership', 'Whole staff'] : ['Specialist', 'Intervention']));
  dv(lw, cLF + L0 + ':' + cLF4 + LL, ['Y', 'N', 'NA']); cf(lw, cLF + L0 + ':' + cLF4 + LL, YNCF);
  cf(lw, cFid + L0 + ':' + cFid + LL, [['AND(@<>"",@>=0.8)', C.GRN, C.DGRN], ['AND(@<>"",@<0.8)', C.AMB, C.DAMB]]);
  lw.views = [{ state: 'frozen', xSplit: 3, ySplit: 5, showGridLines: false }];
  lw.autoFilter = 'A5:' + cNote + LL;
  var LWQ = "'" + P.walkName + "'!";
  function LR(col) { return LWQ + '$' + col + '$' + L0 + ':$' + col + '$' + LL; }
  var NOTEX = '"<>EXAMPLE*"';

  /* --- Cycles --- */
  var cy = sheet('Cycles', C.NAVY);
  var ccols = ['Cycle', 'When', P.F.length > 1 ? 'Focus' : 'Stage', 'Cycle focus', 'Codified steps (same way every time)', 'LF1', 'LF2', 'LF3', 'LF4', 'Launched', 'Modelled', 'Coaching', 'Visits', 'Fidelity %', 'Target met (≥80%)'];
  if (P.otr) ccols = ccols.concat(['OTR per minute', 'Whole-class OTR %']);
  ccols = ccols.concat(['Decision', 'Notes']);
  title2(cy, 'Cycles', 'Tick off each part (Y/N). Visits and fidelity come from the ' + P.walkName + ' sheet.', ccols.length);
  header(cy, 5, ccols, [9, 18, 14, 22, 40, 20, 20, 20, 20, 9, 9, 9, 7, 9, 10].concat(P.otr ? [9, 10] : []).concat([14, 30]), 36);
  var crow = [{ id: 'Baseline', when: P.baseWalk ? termLabel(P.baseWalk.term.k) + ', Wk ' + P.baseWalk.w : (P.prepTerm ? termLabel(P.prepTerm.k) + ', Wk ' + (P.prepTerm.weeks - 1) : termLabel(P.terms[0].k) + ', Wk 2'), st: 'Baseline', n: 'Current practice', s: 'Use the Cycle 1 look-fors to see current practice.', lf: P.cycles[0].lf }]
    .concat(P.cycles.map(function (c) { return { id: c.id, when: c.whenLong, st: P.F.length > 1 ? c.f.t : 'Deliver', n: c.n, s: c.s, lf: c.lf, done: c.status === 'done' }; }))
    .concat(P.sustainTerm ? [{ id: 'Sustain', when: termLabel(P.sustainTerm.k), st: 'Sustain', n: 'Sustain check', s: 'One ' + P.walkWord + ' each term on the look-fors with the lowest fidelity.', lf: ['Weakest look-fors from earlier cycles', 'Practices still in place', 'New staff using them', 'Consistent across the school'] }] : []);
  var colDec = P.otr ? 18 : 16;
  crow.forEach(function (c, i) {
    var r = 6 + i; label(cy, r, 1, c.id);
    [c.when, c.st, c.n, c.s].concat(c.lf).forEach(function (v, j) { put(cy, r, 2 + j, v); });
    for (var j = 10; j <= 12; j++) put(cy, r, j, null, { inp: true, center: true });
    put(cy, r, 13, '=COUNTIFS(' + LR('B') + ',A' + r + ',' + LR('C') + ',' + NOTEX + ')', { center: true });
    put(cy, r, 14, '=IFERROR(SUMIFS(' + LR(cY) + ',' + LR('B') + ',A' + r + ',' + LR('C') + ',' + NOTEX + ')/SUMIFS(' + LR(cYN) + ',' + LR('B') + ',A' + r + ',' + LR('C') + ',' + NOTEX + '),"")', { center: true, fmt: '0%' });
    put(cy, r, 15, '=IF(N' + r + '="","",IF(N' + r + '>=0.8,"Yes","Not yet"))', { center: true });
    if (P.otr) {
      put(cy, r, 16, '=IFERROR(SUMIFS(' + LR('K') + ',' + LR('B') + ',A' + r + ',' + LR('C') + ',' + NOTEX + ')/SUMIFS(' + LR('D') + ',' + LR('B') + ',A' + r + ',' + LR('C') + ',' + NOTEX + '),"")', { center: true, fmt: '0.0' });
      put(cy, r, 17, '=IFERROR((SUMIFS(' + LR('G') + ',' + LR('B') + ',A' + r + ',' + LR('C') + ',' + NOTEX + ')+SUMIFS(' + LR('H') + ',' + LR('B') + ',A' + r + ',' + LR('C') + ',' + NOTEX + ')+SUMIFS(' + LR('I') + ',' + LR('B') + ',A' + r + ',' + LR('C') + ',' + NOTEX + ')+SUMIFS(' + LR('J') + ',' + LR('B') + ',A' + r + ',' + LR('C') + ',' + NOTEX + '))/SUMIFS(' + LR('K') + ',' + LR('B') + ',A' + r + ',' + LR('C') + ',' + NOTEX + '),"")', { center: true, fmt: '0%' });
    }
    put(cy, r, colDec, null, { inp: true, center: true }); put(cy, r, colDec + 1, c.done ? 'Completed (marked at review' + (P.review.date ? ' ' + P.review.date : '') + ')' : null, { inp: true });
    cy.getRow(r).height = 62;
  });
  var CE = 5 + crow.length;
  dv(cy, 'J6:L' + CE, ['Y', 'N']); cf(cy, 'J6:L' + CE, YNCF); dv(cy, colL(colDec) + '6:' + colL(colDec) + CE, ['Move on', 'Revisit', 'Extend']); cf(cy, 'O6:O' + CE, METCF);
  cy.views = [{ state: 'frozen', xSplit: 1, ySplit: 5, showGridLines: false }];

  /* --- Actions --- */
  var at = sheet('Actions', C.NAVY);
  var acols = ['ID', 'Stage', 'Action', 'Who', 'Term', 'Start wk', 'Due wk', 'Start date', 'Due date', 'Status', 'Flag', 'Notes'];
  title2(at, 'Actions', 'Update Status. Dates and flags calculate from Term Dates.', acols.length);
  header(at, 5, acols, [7, 10, 62, 26, 10, 8, 8, 11, 11, 13, 11, 34]);
  var R0 = 6, rr = R0;
  P.actions.forEach(function (x) {
    if (x.band) { band(at, rr, x.band, acols.length); rr++; return; }
    [x.id, x.st, x.tx, x.who, x.term.k, x.w1, x.w2].forEach(function (v, j) { put(at, rr, j + 1, v, { center: [0, 1, 4, 5, 6].indexOf(j) >= 0 }); });
    label(at, rr, 2, x.st);
    put(at, rr, 8, sD('E', 'F', rr), { center: true, fmt: 'd mmm yy' }); put(at, rr, 9, sD('E', 'G', rr, true), { center: true, fmt: 'd mmm yy' });
    put(at, rr, 10, x.done ? 'Complete' : 'Not started', { inp: true, center: true });
    put(at, rr, 11, '=IF(J' + rr + '="Complete","Complete",IF(TODAY()>I' + rr + ',"Overdue",IF(I' + rr + '-TODAY()<=14,"Due soon",IF(TODAY()>=H' + rr + ',"Active","Upcoming"))))', { center: true });
    put(at, rr, 12, null, { inp: true }); at.getRow(rr).height = 30; rr++;
  });
  var RL = rr - 1;
  dv(at, 'J' + R0 + ':J' + RL, ST); cf(at, 'J' + R0 + ':J' + RL, STCF);
  cf(at, 'K' + R0 + ':K' + RL, [['@="Overdue"', C.PNK, C.RED], ['@="Due soon"', C.AMB, C.DAMB], ['@="Complete"', C.GRN, C.DGRN], ['@="Active"', C.TINT, C.NAVY]]);
  at.views = [{ state: 'frozen', xSplit: 3, ySplit: 5, showGridLines: false }]; at.autoFilter = 'A5:L' + RL;
  var AB = 'Actions!$B$' + R0 + ':$B$' + RL, AJ = 'Actions!$J$' + R0 + ':$J$' + RL, AK = 'Actions!$K$' + R0 + ':$K$' + RL;

  /* --- Meetings --- */
  var me = sheet('Meetings', C.NAVY);
  title2(me, 'Meetings', 'About 45–60 minutes each. Each meeting reviews the last cycle(s) and launches the next.', 7);
  header(me, 5, ['Meeting', 'When', 'Agenda', 'Outputs', 'Date held', 'Decisions and notes', 'Status'], [18, 16, 60, 34, 11, 40, 13]);
  P.meetings.forEach(function (m, i) {
    var r = 6 + i, ag = [];
    if (m.prep) ag.push('Why this focus: share the plan and the evidence.' + (P.needCurric ? ' Agree the documented curriculum.' : '') + (P.composite ? ' Decide how composite classes use the overviews.' : ''));
    if (m.review.length) ag.push('Review ' + m.review.map(function (c) { return c.id; }).join(', ') + ': ' + P.walkWord + ' data and staff feedback; decide move on, revisit or extend.');
    if (m.launch.length) ag.push('Launch ' + m.launch.map(function (c) { return c.id + ' ' + c.n; }).join('; ') + ': purpose, model the codified steps, rehearse, teams plan.');
    if (!ag.length) ag.push('Check in on the current cycle: what is working, what is hard; plan next steps.');
    if (m.opt) ag.push('If this meeting does not happen, ' + P.whoPL + ' shares a one-page summary instead.');
    label(me, r, 1, m.label); put(me, r, 2, termLabel(m.term.k) + ', Wk ' + m.w, { center: true });
    put(me, r, 3, ag.map(function (x, j) { return (j + 1) + '. ' + x; }).join('\n'));
    put(me, r, 4, (m.launch.length ? 'Teams ready to start ' + m.launch.map(function (c) { return c.id; }).join(', ') : '') + (m.review.length ? (m.launch.length ? '; ' : '') + 'decisions recorded on Cycles' : '') || 'Notes recorded');
    put(me, r, 5, null, { inp: true, center: true, fmt: 'd mmm yy' }); put(me, r, 6, null, { inp: true }); put(me, r, 7, 'Not started', { inp: true, center: true });
    me.getRow(r).height = 20 + 15 * ag.length + 12;
  });
  var ME = 5 + P.meetings.length; dv(me, 'G6:G' + ME, ST); cf(me, 'G6:G' + ME, STCF);

  /* --- Coaching --- */
  if (P.coach !== 'none') {
    var co = sheet('Coaching');
    title2(co, 'Coaching', 'One row per coaching conversation. One action step at a time; follow up within a week.', 8);
    header(co, 5, ['Date', 'Level', 'Cycle', 'What was observed', 'Action step agreed', 'Follow-up date', 'Done?', 'Notes'], [11, 11, 9, 40, 40, 12, 8, 30]);
    for (var r2 = 6; r2 <= 65; r2++) for (var c2 = 1; c2 <= 8; c2++) put(co, r2, c2, null, { inp: true, center: [1, 2, 3, 6, 7].indexOf(c2) >= 0, fmt: (c2 === 1 || c2 === 6) ? 'd mmm yy' : undefined });
    dv(co, 'B6:B65', P.levelNames); dv(co, 'C6:C65', CYCN); dv(co, 'G6:G65', ['Y', 'N']); cf(co, 'G6:G65', YNCF);
  }

  /* --- Extras (registers) --- */
  var regSummaries = [];
  P.F.forEach(function (f) { (f.extras || []).forEach(function (x) {
    var ws = sheet(x.name); title2(ws, x.title, x.sub || '', x.cols.length);
    header(ws, 5, x.cols.map(function (k) { return k.h; }), x.cols.map(function (k) { return k.w || 14; }), 36);
    var pre = x.pre || [];
    if (x.matrix) { pre = []; var lv = P.levelNames.length ? P.levelNames : [P.band]; x.matrix.rows.forEach(function (ra) { lv.forEach(function (l) { pre.push([ra, l]); }); }); }
    var n = Math.max(x.rows || 0, pre.length + (x.matrix ? 0 : 5)), last = 5 + n;
    for (var r3 = 6; r3 <= last; r3++) {
      x.cols.forEach(function (k, j) {
        var c3 = j + 1, pv = pre[r3 - 6] ? pre[r3 - 6][j] : undefined;
        if (k.f) put(ws, r3, c3, k.f.replace(/\{r\}/g, r3), { center: true, fmt: k.fmt });
        else put(ws, r3, c3, pv !== undefined ? pv : (k.def !== undefined ? k.def : null), { inp: !(x.matrix && j < 2), center: k.t && k.t !== 'text', fmt: k.t === 'date' ? 'd mmm yy' : undefined, bold: x.matrix && j === 0, fc: x.matrix && j < 2 ? C.NAVY : undefined, fill: x.matrix && j < 2 ? C.TINT : undefined });
      });
    }
    x.cols.forEach(function (k, j) {
      var ref = colL(j + 1) + '6:' + colL(j + 1) + last;
      if (k.t === 'list') { dv(ws, ref, k.o); if (k.o.indexOf('Y') >= 0) cf(ws, ref, YNCF); }
      if (k.t === 'levels' && P.levelNames.length) dv(ws, ref, P.levelNames);
      if (/Progress/.test(k.h) && k.f) cf(ws, ref, [['@="Goal met"', C.GRN, C.DGRN], ['@="Progressing"', C.BABY, C.NAVY], ['@="Review"', C.PNK, C.RED]]);
      if (k.t === 'list' && k.o.indexOf('Agreed') >= 0) cf(ws, ref, [['@="Agreed"', C.GRN, C.DGRN], ['@="Draft"', C.AMB, C.DAMB], ['@="Not started"', C.PNK, C.RED]]);
      if (k.t === 'list' && (k.o.indexOf('Done') >= 0 || k.o.indexOf('Complete') >= 0)) cf(ws, ref, [['OR(@="Done",@="Complete")', C.GRN, C.DGRN], ['OR(@="In progress",@="Draft",@="Planned")', C.AMB, C.DAMB]]);
    });
    ws.views = [{ state: 'frozen', xSplit: 1, ySplit: 5, showGridLines: false }];
    (x.summary || []).forEach(function (s) { regSummaries.push({ sheet: x.name, label: s.label, ref: "'" + x.name + "'!$" + colL(s.col) + '$6:$' + colL(s.col) + '$' + last, vals: s.vals }); });
  }); });

  /* --- Plan --- */
  var pl = sheet('Plan');
  title2(pl, 'Plan: ' + title, school + (a.kis ? ' | KIS: ' + a.kis : ''), 6);
  [26, 22, 22, 40, 14, 14].forEach(function (w, i) { pl.getColumn(i + 1).width = w; });
  var r4 = 5;
  section(pl, r4++, 'School context');
  header(pl, r4, ['Level', 'Classes', 'Composite', 'Teacher(s)', '', '']); pl.mergeCells(r4, 4, r4, 6); r4++;
  P.levels.forEach(function (l) { label(pl, r4, 1, l.lv); put(pl, r4, 2, l.n === '' ? null : +l.n, { center: true, inp: l.n === '' }); put(pl, r4, 3, l.comp ? 'Yes' : '', { center: true }); merged(pl, r4, 4, 6, null, { inp: true }); r4++; });
  if (a.students) { label(pl, r4, 1, 'Students (approx.)'); put(pl, r4, 2, +a.students || a.students, { center: true }); r4++; }
  r4++;
  P.F.forEach(function (f) {
    section(pl, r4++, P.F.length > 1 ? 'Why: ' + f.t : 'Why this focus');
    merged(pl, r4, 1, 6, f.why); pl.getRow(r4).height = 44; r4++;
    (f.ev || []).forEach(function (x, j) { label(pl, r4, 1, j ? '' : 'Our evidence'); merged(pl, r4, 2, 6, x); pl.getRow(r4).height = 22; r4++; });
    if (f.vtlm) { label(pl, r4, 1, 'VTLM 2.0'); merged(pl, r4, 2, 6, vtlmText(f) + (f.vtlmNote ? ' ' + f.vtlmNote : '')); pl.getRow(r4).height = 30; r4++; }
    section(pl, r4++, 'Theory of Action' + (P.F.length > 1 ? ': ' + f.t : ''));
    [['If', f.toa[0]], ['Then', f.toa[1]], ['As a result', f.toa[2]]].forEach(function (x) { label(pl, r4, 1, x[0]); merged(pl, r4, 2, 6, x[1], { inp: true }); pl.getRow(r4).height = 22; r4++; });
    r4++;
  });
  section(pl, r4++, 'Explore: need, evidence and readiness');
  var XD = { go: 'Go', cond: 'Go with conditions', no: 'Not yet' };
  [['Implementation team', P.explore.team], ['The need (what the data shows)', P.explore.need], ['Goal for students', P.explore.goal], ['Evidence for the approach', P.explore.evidence || P.F.map(function (f) { return (f.sources || []).join('; '); }).join('; ')]]
    .forEach(function (x) { label(pl, r4, 1, x[0]); merged(pl, r4, 2, 6, x[1] || null, { inp: !x[1] }); pl.getRow(r4).height = 30; r4++; });
  EXPLORE_READY.forEach(function (rd) { label(pl, r4, 1, rd[1]); put(pl, r4, 2, P.explore.ready && P.explore.ready[rd[0]] ? 'Y' : 'N', { inp: true, center: true }); merged(pl, r4, 3, 6, null, { inp: true }); r4++; });
  dv(pl, 'B' + (r4 - EXPLORE_READY.length) + ':B' + (r4 - 1), ['Y', 'N']); cf(pl, 'B' + (r4 - EXPLORE_READY.length) + ':B' + (r4 - 1), YNCF);
  label(pl, r4, 1, 'Decision'); merged(pl, r4, 2, 6, (XD[P.explore.decision] || '') + (P.explore.cond ? ': ' + P.explore.cond : '') || null, { inp: true }); r4++;
  r4++;
  section(pl, r4++, 'Roles');
  var princ = P.team.filter(function (x) { return x.role === 'Principal'; })[0];
  [['Principal', 'Leads agreements, protects meeting time, joins ' + P.walkWord + 's and decides at each checkpoint.' + (princ && princ.areas.length ? ' Also: ' + princ.areas.map(function (k) { return AREA_TEXT(k, P); }).join('; ') + '.' : '') + (P.team.some(function (x) { return x.areas.indexOf('ops') >= 0; }) ? '' : ' Organises the PL cycle: calendar, CRT cover, rooms and school visits.')]]
    .concat(P.team.filter(function (x) { return x.role !== 'Principal'; }).map(function (x) { return [personLabel(x), (x.areas.length ? cap(x.areas.map(function (k) { return AREA_TEXT(k, P); }).join('; ')) + '.' : 'Supports the team.') + (x.role === 'U.L./Curric. Leader' ? ' To be finalised: a curriculum leader, or unit leaders sharing the role.' : '')]; }))
    .concat([['Teachers', 'Use the codified steps for each cycle; take part in meetings and ' + P.walkWord + 's.']])
    .concat(a.support === 'yes' ? [['Regional support', 'Can co-run ' + P.walkWord + 's or a meeting.']] : [])
    .forEach(function (x) { label(pl, r4, 1, x[0]); merged(pl, r4, 2, 6, x[1], { inp: /U\.L\.\/Curric\. Leader/.test(x[0]) }); pl.getRow(r4).height = 28; r4++; });
  r4++;
  if (P.needCurric || P.composite) {
    section(pl, r4++, 'Prerequisites');
    if (P.needCurric) { label(pl, r4, 1, 'Documented curriculum'); merged(pl, r4, 2, 6, 'Practices such as retrieval, sequencing and assessment only work when the curriculum is written down and shared (e.g. VLP yearly overviews). Status: ' + (a.curric === 'partly' ? 'in progress' : 'not yet agreed') + '.', { inp: true }); pl.getRow(r4).height = 32; r4++; }
    if (P.composite) { label(pl, r4, 1, 'Composite classes'); merged(pl, r4, 2, 6, 'Agree how composite classes (' + P.levels.filter(function (l) { return l.comp; }).map(function (l) { return l.lv; }).join(', ') + ') use level-based overviews (e.g. a two-year cycle with Year A and Year B' + (P.levels.some(function (l) { return l.y2 - l.y1 >= 2; }) ? '; a three-year cycle for three-level composites' : '') + ').', { inp: true }); pl.getRow(r4).height = 28; r4++; }
    r4++;
  }
  section(pl, r4++, 'Sequence of cycles');
  header(pl, r4++, ['Cycle', 'When', 'Cycle focus', 'Codified steps', 'Launch', P.F.length > 1 ? 'Focus' : '']);
  P.cycles.forEach(function (c) {
    label(pl, r4, 1, c.id); put(pl, r4, 2, c.whenLong); put(pl, r4, 3, c.n); put(pl, r4, 4, c.s);
    put(pl, r4, 5, c.meeting ? c.meeting.label.replace(' (optional)', '') : 'Briefing', { center: true }); put(pl, r4, 6, P.F.length > 1 ? c.f.t : '');
    pl.getRow(r4).height = Math.max(30, 13 * Math.ceil(c.s.length / 45) + 6); r4++;
  });
  if (P.skipped.length) { label(pl, r4, 1, 'Skipped at review', C.AMB); merged(pl, r4, 2, 6, P.skipped.map(function (x) { return x.n; }).join('; ')); r4++; }
  if (P.leftover.length) { label(pl, r4, 1, 'Next plan', C.AMB); merged(pl, r4, 2, 6, P.leftover.map(function (x) { return x.c.n; }).join('; ')); r4++; }
  r4++;
  if (P.events.length) {
    section(pl, r4++, 'Key dates');
    P.events.forEach(function (e) { label(pl, r4, 1, termLabel(e.term.k)); merged(pl, r4, 2, 6, 'Weeks ' + e.w1 + '–' + e.w2 + ': ' + e.t); r4++; });
    r4++;
  }
  section(pl, r4++, 'Measures');
  header(pl, r4++, ['Measure', 'How measured', 'Target', 'Baseline', 'Mid-point', 'End']);
  var meas = [];
  P.F.forEach(function (f) { f.measures.forEach(function (m) { meas.push(m); }); });
  if (!meas.some(function (m) { return /^Fidelity across look-fors/i.test(m[0]); })) meas.push(['Fidelity across look-fors', P.walkName, 0.8]);
  meas.forEach(function (m) {
    var isN = m[2] !== null && m[2] > 1;
    label(pl, r4, 1, m[0]); put(pl, r4, 2, m[1]); put(pl, r4, 3, m[2], { inp: true, center: true, fmt: isN ? '0.0' : '0%' });
    for (var c4 = 4; c4 <= 6; c4++) put(pl, r4, c4, null, { inp: true, center: true, fmt: isN ? '0.0' : '0%' });
    pl.getRow(r4).height = 28; r4++;
  });
  put(pl, r4, 1, 'Targets are suggestions for the team to confirm; blank targets are for the school to set. Fidelity by cycle is on the Cycles sheet.', { italic: true, fc: '555555', border: false }); r4 += 2;
  section(pl, r4++, 'Sources');
  P.F.forEach(function (f) { (f.sources || []).forEach(function (s) { merged(pl, r4, 1, 6, s, { border: false }); r4++; }); });

  /* --- Dashboard --- */
  var db = sheet('Dashboard'); db.orderNo = 1;
  title2(db, 'Dashboard', 'Calculated summary – nothing to enter here.', 8);
  db.getColumn(1).width = 30; for (var c5 = 2; c5 <= 9; c5++) db.getColumn(c5).width = 14;
  var tiles = [['Actions complete', '=COUNTIF(' + AJ + ',"Complete")/COUNTA(' + AJ + ')', '0%', C.NAVY], ['Overdue', '=COUNTIF(' + AK + ',"Overdue")', '0', C.RED], ['Due in 14 days', '=COUNTIF(' + AK + ',"Due soon")', '0', C.NAVY], [P.mode === 'check' ? 'Checks logged' : 'Visits logged', '=COUNTIFS(' + LR('C') + ',"<>",' + LR('C') + ',' + NOTEX + ')', '0', C.NAVY]];
  tiles.forEach(function (t, i) {
    var c6 = 1 + i * 2; db.mergeCells(5, c6, 5, c6 + 1); db.mergeCells(6, c6, 6, c6 + 1);
    put(db, 5, c6, t[0], { bold: true, fc: 'FFFFFF', fill: C.NAVY, center: true, vc: 'middle', size: 9 });
    put(db, 6, c6, t[1], { bold: true, fc: t[3], fill: C.BABY, center: true, vc: 'middle', size: 22, fmt: t[2] });
  });
  db.getRow(6).height = 44;
  var r5 = 8;
  section(db, r5++, 'Cycles');
  var dh = ['Cycle', 'Focus', 'Visits', 'Fidelity %', 'Target met', 'Decision'].concat(P.otr ? ['OTR per minute', 'Whole-class OTR %'] : []);
  header(db, r5++, dh);
  var dStart = r5;
  crow.forEach(function (c, i) {
    var cr = 6 + i; label(db, r5, 1, '=Cycles!A' + cr); put(db, r5, 2, '=Cycles!D' + cr, { fc: '008000' });
    [['M', null], ['N', '0%'], ['O', null], [colL(colDec), null]].concat(P.otr ? [['P', '0.0'], ['Q', '0%']] : []).forEach(function (x, j) {
      put(db, r5, 3 + j, '=IF(Cycles!' + x[0] + cr + '="","",Cycles!' + x[0] + cr + ')', { center: true, fmt: x[1], fc: '008000' });
    });
    db.getRow(r5).height = 28; r5++;
  });
  cf(db, 'E' + dStart + ':E' + (r5 - 1), METCF);
  r5++; section(db, r5++, 'Actions by stage');
  header(db, r5++, ['Stage', 'Actions', 'Complete', 'Overdue', '% complete']);
  var sS = r5;
  ['Explore', 'Prepare', 'Deliver', 'Sustain'].forEach(function (k) {
    label(db, r5, 1, k); put(db, r5, 2, '=COUNTIF(' + AB + ',"' + k + '")', { center: true }); put(db, r5, 3, '=COUNTIFS(' + AB + ',"' + k + '",' + AJ + ',"Complete")', { center: true });
    put(db, r5, 4, '=COUNTIFS(' + AB + ',"' + k + '",' + AK + ',"Overdue")', { center: true }); put(db, r5, 5, '=IF(B' + r5 + '=0,"",C' + r5 + '/B' + r5 + ')', { center: true, fmt: '0%' }); r5++;
  });
  cf(db, 'D' + sS + ':D' + (r5 - 1), [['@>0', C.PNK, C.RED]]);
  regSummaries.forEach(function (s) {
    r5++; section(db, r5++, s.sheet + ': ' + s.label);
    header(db, r5++, ['Value', 'Count']);
    s.vals.forEach(function (v) { label(db, r5, 1, v); put(db, r5, 2, '=COUNTIF(' + s.ref + ',"' + v + '")', { center: true }); r5++; });
  });

  /* order */
  var order = ['Read Me', 'Dashboard', 'Plan', 'Actions', 'Meetings', 'Cycles', P.walkName].concat(P.coach !== 'none' ? ['Coaching'] : []);
  P.F.forEach(function (f) { (f.extras || []).forEach(function (x) { order.push(x.name); }); });
  order.push('Term Dates');
  order.forEach(function (n, i) { var ws = wb.getWorksheet(n); if (ws) ws.orderNo = i; });
  wb.views = [{ activeTab: 1 }];
  return wb;
}

var API = { SCH: SCH, bandRange: bandRange, bandFor: bandFor, schOf: schOf, overlap: overlap, startOf: startOf, EXPLORE_READY: EXPLORE_READY, vtlmText: vtlmText, customTemplate: customTemplate, TEMPLATES: TEMPLATES, AREAS: AREAS, lvYears: lvYears, lvName: lvName, normTeam: normTeam, personLabel: personLabel, BYID: BYID, TERMS: TERMS, termLabel: termLabel, wkDate: wkDate, defaults: defaults, plan: plan, buildWorkbook: buildWorkbook };
if (typeof module !== 'undefined') module.exports = API; else root.Planner = API;
})(typeof window !== 'undefined' ? window : this);
