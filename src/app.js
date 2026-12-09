(function () {
var P = window.Planner, $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
var ROLES = ['U.L./Curric. Leader', 'Principal', 'Assistant Principal', 'Leading Teacher', 'Learning Specialist', 'Curriculum Leader', 'Unit Leaders', 'Learning Area Leader', 'Year Level Coordinator', 'Sub-school Leader', 'Instructional Coach', 'Literacy Leader', 'Numeracy Leader', 'Business Manager'];
var AREA_SHORT = { lead: 'Overall lead', pl: 'PL and meetings', coach: 'Coaching', walks: 'Learning walks and data', ops: 'CRT cover, bookings, visits', res: 'Resources' };
var ALL_BUT_OPS = ['lead', 'pl', 'coach', 'walks', 'res'];
var state = { sch: 'p', explore: null, review: null, custom: null, levels: null, team: null, teamSplit: false, focus: [], base: null, edits: { f: {}, cyc: {}, act: {}, add: [], move: {} }, colours: null };
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 3500); }
function val(n) { var e = document.querySelector('input[name="' + n + '"]:checked'); return e ? e.value : null; }
function setVal(n, v) { var e = document.querySelector('input[name="' + n + '"][value="' + v + '"]'); if (e) e.checked = true; }

/* tabs: Explore (tx) sits between Focus and Key questions */
var ORD = { t1: 1, t2: 2, tx: 3, t3: 4, t4: 5 }, XDN = { go: 'Go', cond: 'Go with conditions', no: 'Not yet' };
/* tabs */
function go(id) {
  if (id !== 't0' && !cur()) { newPlan({}, id); return; }
  $$('nav button').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === id); }); $$('section.tab').forEach(function (s) { s.classList.toggle('on', s.id === id); });
  var p = cur(); if (p && id !== 't0') { p.step = id; p.max = Math.max(p.max || 1, ORD[id] || 1); }
  if (id === 't0') paintHome(); if (id === 't4') { syncAdjustOpen(); build(); }
  banner(id === 't4'); if (id === 't3') paintOwnFit(); if (id === 'tx') paintAero();
  save(); paintSums(); window.scrollTo(0, 0);
}
$$('nav button').forEach(function (b) { b.onclick = function () { go(b.dataset.tab); }; });
$$('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go); }; });

/* classes: single levels and any composite split */
/* school type: primary F–6, secondary 7–12, or P–12. Composites stay inside primary (F–6) or secondary (7–12). */
var LV_ALL = []; [1, 2, 3].forEach(function (span) { [[0, 6], [7, 12]].forEach(function (R) { for (var y = R[0]; y + span - 1 <= R[1]; y++) LV_ALL.push([y, y + span - 1]); }); });
function lvOpts() { var R = P.SCH[state.sch] || P.SCH.p; return LV_ALL.filter(function (o) { return o[0] >= R[0] && o[1] <= R[1]; }).sort(function (a, b) { return a[1] - a[0] - (b[1] - b[0]) || a[0] - b[0]; }); }
var LV_PRESETS = { single: [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6]], pairs: [[0, 0], [1, 2], [3, 4], [5, 6]], odd: [[0, 1], [2, 3], [4, 6]],
  sec: [[7, 7], [8, 8], [9, 9], [10, 10], [11, 11], [12, 12]], sec710: [[7, 7], [8, 8], [9, 9], [10, 10]], secpairs: [[7, 8], [9, 10], [11, 12]],
  p12: [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8], [9, 9], [10, 10], [11, 11], [12, 12]] };
var LV_PRESET_BY = { p: [['single', 'Single year levels'], ['pairs', 'F, 1/2, 3/4, 5/6'], ['odd', 'F/1, 2/3, 4/5/6']], s: [['sec', 'Years 7–12'], ['sec710', 'Years 7–10'], ['secpairs', '7/8, 9/10, 11/12']], ps: [['p12', 'Prep to Year 12'], ['single', 'Prep to Year 6 only'], ['sec', 'Years 7–12 only']] };
var SCH_DEF = { p: 'single', s: 'sec', ps: 'p12' }, SCH_NAME = { p: 'primary', s: 'secondary', ps: 'P–12' };
function paintSch() {
  $$('#schSeg button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.sch === state.sch); });
  $('#lvPresets').innerHTML = 'Start from: ' + LV_PRESET_BY[state.sch].map(function (x) { return '<button type="button" class="linkbtn" data-lvp="' + x[0] + '">' + x[1] + '</button>'; }).join(' · ');
  $$('[data-lvp]').forEach(function (b) { b.onclick = function () { state.levels = lvRows(LV_PRESETS[b.dataset.lvp]); paintLevels(); save(); $$('#classes .cls')[0].focus(); }; });
  $('#lvHelp').textContent = state.sch === 's' ? 'For each year level, enter the number of classes (e.g. home groups, or classes in the learning area in focus). Combined classes such as 11/12 can be chosen from the list. Leave Classes blank if you are not sure.' : state.sch === 'ps' ? 'Choose any split from the level list, including composites such as 4/5/6 or 11/12. Leave Classes blank if you are not sure.' : 'Choose any split from the level list, including three-year composites such as 4/5/6. Leave Classes blank if you are not sure.';
}
function setSch(k, keepLevels) {
  if (!P.SCH[k]) k = 'p'; var was = state.sch; state.sch = k; var R = P.SCH[k];
  if (!keepLevels) { var fit = (state.levels || []).filter(function (l) { return l.y1 >= R[0] && l.y2 <= R[1]; }); state.levels = fit.length && was === k ? fit : lvRows(LV_PRESETS[SCH_DEF[k]]); }
  paintSch(); paintLevels(); paintFocusCards();
  var drop = state.focus.filter(function (f) { return P.BYID[f] && !P.bandFor(P.BYID[f].band, k); });
  if (drop.length && !keepLevels) { state.focus = state.focus.filter(function (f) { return drop.indexOf(f) < 0; }); state.base = null; paintFocus(); toast(drop.map(function (f) { return P.BYID[f].t; }).join(' and ') + (drop.length > 1 ? ' are' : ' is') + ' not for ' + SCH_NAME[k] + ' schools, so ' + (drop.length > 1 ? 'they were' : 'it was') + ' removed from this plan.'); }
}
$$('#schSeg button').forEach(function (b) { b.onclick = function () { if (b.dataset.sch !== state.sch) { setSch(b.dataset.sch); save(); } }; });
function lvRows(list) { return list.map(function (x) { return { y1: x[0], y2: x[1], n: '' }; }); }
function paintLevels() {
  if (!state.levels || !state.levels.length) state.levels = lvRows(LV_PRESETS[SCH_DEF[state.sch] || 'single']);
  var seen = {}, dup = false;
  $('#classes').innerHTML = '<div class="h">Level or composite</div><div class="h">Classes</div><div class="h"></div>' + state.levels.map(function (l, i) {
    var k = l.y1 + '-' + l.y2; if (seen[k]) dup = true; seen[k] = 1;
    return '<div class="lvsel"><select data-li="' + i + '" aria-label="Level">' + lvOpts().map(function (o) { return '<option value="' + o[0] + '-' + o[1] + '"' + (o[0] === l.y1 && o[1] === l.y2 ? ' selected' : '') + '>' + P.lvName(o[0], o[1]) + (o[1] > o[0] ? ' (composite)' : '') + '</option>'; }).join('') + '</select></div>' +
      '<input type="number" min="0" value="' + (l.n === '' || l.n === undefined ? '' : l.n) + '" data-ln="' + i + '" class="cls" aria-label="' + P.lvName(l.y1, l.y2) + ' classes">' +
      '<button type="button" class="lvdel" data-ld="' + i + '" aria-label="Remove ' + P.lvName(l.y1, l.y2) + '"' + (state.levels.length < 2 ? ' disabled' : '') + '>×</button>';
  }).join('');
  var comp = state.levels.filter(function (l) { return l.y2 > l.y1; }).map(function (l) { return P.lvName(l.y1, l.y2); });
  $('#lvNote').textContent = (dup ? 'The same level is listed twice. ' : '') + (comp.length ? 'Composites: ' + comp.join(', ') + '. A step to agree how they use level-based overviews is added.' : 'No composite classes.');
  $$('#classes select').forEach(function (s) { s.onchange = function () { var v = s.value.split('-'), l = state.levels[+s.dataset.li]; l.y1 = +v[0]; l.y2 = +v[1]; paintLevels(); save(); }; });
  $$('#classes .cls').forEach(function (n) { n.oninput = function () { state.levels[+n.dataset.ln].n = n.value === '' ? '' : +n.value; save(); }; });
  $$('#classes .lvdel').forEach(function (b) { b.onclick = function () { state.levels.splice(+b.dataset.ld, 1); paintLevels(); save(); }; });
}
$('#lvAdd').onclick = function () { var R = P.SCH[state.sch], last = state.levels[state.levels.length - 1], y = last ? Math.min(R[1], last.y2 + 1) : R[0]; state.levels.push({ y1: y, y2: y, n: '' }); paintLevels(); save(); var s = $$('#classes select'); s[s.length - 1].focus(); };

/* focus cards grouped by topic, with search */
var TOPICS = ['Literacy', 'Maths', 'Teaching and engagement', 'Whole-school systems'];
var groups = {};
P.TEMPLATES.forEach(function (t) { (groups[t.group] = groups[t.group] || []).push(t); });
Object.keys(groups).forEach(function (g) { if (TOPICS.indexOf(g) < 0) TOPICS.push(g); });
$('#topicChips').innerHTML = ['All'].concat(TOPICS).map(function (g, i) { return '<button type="button" class="tchip" aria-pressed="' + (i === 0) + '" data-topic="' + esc(g) + '">' + esc(g) + (i ? ' <span>' + groups[g].length + '</span>' : '') + '</button>'; }).join('');
TOPICS.forEach(function (g) {
  var h = '<div class="topic" data-topic="' + esc(g) + '"><div class="grp">' + esc(g) + '</div><div class="grid">';
  groups[g].forEach(function (f) {
    var hay = [f.t, f.d, f.why || '', g, f.band, P.vtlmText(f), 'vtlm', (f.cycles || []).map(function (c) { return c.n; }).join(' ')].join(' ').toLowerCase();
    h += '<label class="card focus" data-k="' + f.id + '" data-s="' + esc(hay) + '"><input type="checkbox" value="' + f.id + '"><span class="tick">✓</span><div class="t">' + esc(f.t) + '</div><div class="d">' + esc(f.d) + '</div><div class="meta">' + f.cycles.length + ' cycles · ' + (f.mode === 'walk' ? 'learning walks' : 'evidence checks') + ' · <span class="fband">' + f.band + '</span></div>' + (f.vtlm ? '<div class="vtl" title="' + esc(P.vtlmText(f)) + '">VTLM 2.0: ' + esc(f.vtlm.map(function (e) { return e[0]; }).join(' · ')) + '</div>' : '') + (f.curric ? '<span class="badge">Needs a documented curriculum</span>' : '') + '</label>';
  });
  $('#focusGrid').insertAdjacentHTML('beforeend', h + '</div></div>');
});
var curTopic = 'All';
/* only focuses that suit the school type are listed; the band shown is cut to the school's levels */
function paintFocusCards() {
  $$('.focus').forEach(function (c) { var T = P.BYID[c.dataset.k]; if (!T) return; var b = P.bandFor(T.band, state.sch); c.dataset.fit = b ? '1' : ''; var e = c.querySelector('.fband'); if (e) e.textContent = b || T.band; });
  $$('.tchip').forEach(function (c) { var g = c.dataset.topic, n = g === 'All' ? 0 : $$('.topic[data-topic="' + g + '"] .focus[data-fit="1"]').length, sp = c.querySelector('span'); if (sp) sp.textContent = n; c.classList.toggle('hide', g !== 'All' && !n); });
  filterFocus();
}
function filterFocus() {
  var q = $('#focusSearch').value.trim().toLowerCase().split(/\s+/).filter(Boolean), shown = 0;
  $$('.topic').forEach(function (sec) {
    var n = 0, topicOk = curTopic === 'All' || sec.dataset.topic === curTopic;
    sec.querySelectorAll('.focus').forEach(function (c) {
      var ok = topicOk && c.dataset.fit !== '' && q.every(function (w) { return c.dataset.s.indexOf(w) >= 0; });
      c.classList.toggle('hide', !ok); if (ok) n++;
    });
    sec.classList.toggle('hide', !n); shown += n;
  });
  $('#searchNone').classList.toggle('hide', shown > 0);
  var tot = $$('.focus[data-fit="1"]').length;
  $('#searchCount').textContent = ((q.length || curTopic !== 'All') ? shown + ' of ' + tot : tot) + ' focuses for ' + SCH_NAME[state.sch] + ' schools';
}
$('#focusSearch').addEventListener('input', filterFocus);
$('#searchClear').onclick = function () { $('#focusSearch').value = ''; curTopic = 'All'; $$('.tchip').forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.topic === 'All'); }); filterFocus(); $('#focusSearch').focus(); };
$$('.tchip').forEach(function (c) { c.onclick = function () { curTopic = c.dataset.topic; $$('.tchip').forEach(function (x) { x.setAttribute('aria-pressed', x === c); }); filterFocus(); }; });
function paintFocus() {
  $$('.focus').forEach(function (c) { var on = state.focus.indexOf(c.dataset.k) >= 0; c.classList.toggle('sel', on); c.querySelector('input').checked = on; });
  $('#focusWarn').innerHTML = state.focus.length > 1 ? '<div class="warn">Two focuses share the same meetings and learning walks; cycles alternate, so each moves at half speed.</div>' : (!state.focus.length ? '<div class="warn">Choose at least one focus.</div>' : '');
  paintBase();
}
function toggleFocus(k) {
  var i = state.focus.indexOf(k);
  if (i >= 0) state.focus.splice(i, 1); else { if (state.focus.length >= 2) state.focus.shift(); state.focus.push(k); var T = P.BYID[k]; if (T && T.len && +val('len') !== T.len) { setVal('len', T.len); try { moreSum(); } catch (e) {} toast(T.t + ' is a ' + ({ 1: '1-term', 2: '1-semester', 4: '12-month', 6: '18-month', 8: '2-year' })[T.len] + ' plan, so the plan length is set to match. You can change it in Key questions.'); } }
  state.base = null; paintFocus(); save();
}
$$('.focus').forEach(function (c) { c.addEventListener('click', function (e) { e.preventDefault(); toggleFocus(c.dataset.k); }); });
function relBase() { var s = []; state.focus.forEach(function (k) { P.BYID[k].base.forEach(function (b) { if (s.indexOf(b) < 0) s.push(b); }); }); return s; }
function paintBase() {
  var rel = relBase(); if (!state.base) state.base = rel.slice();
  var opts = rel.concat(['Staff survey', 'Student voice'].filter(function (x) { return rel.indexOf(x) < 0; }));
  $('#baseline').innerHTML = opts.map(function (b) { return '<label><input type="checkbox" value="' + esc(b) + '"' + (state.base.indexOf(b) >= 0 ? ' checked' : '') + '><span>' + esc(b) + '</span></label>'; }).join('');
  $$('#baseline input').forEach(function (i) { i.onchange = function () { state.base = $$('#baseline input:checked').map(function (x) { return x.value; }); save(); }; });
}


/* ---------- create your own focus ---------- */
var draft = null, IMPORT_LINK = '<div class="hint" style="margin-top:6px">Got a focus file from another school? <label class="linkbtn" for="importFocus" tabindex="0" role="button">Open a focus file</label></div>';
function syncCustom() { if (state.custom && state.custom.t) P.BYID.custom = P.customTemplate(state.custom); else delete P.BYID.custom; }
function blankDraft() { return { t: '', d: '', why: '', band: schBand(), mode: 'walk', otr: false, curric: false, cycles: [{ n: '', s: '', lf: '' }, { n: '', s: '', lf: '' }] }; }
function paintCustomCard() {
  var w = $('#customWrap'), c = state.custom;
  if (!c) { w.innerHTML = '<button type="button" class="card newfocus" id="newFocus"><span class="plus" aria-hidden="true">+</span><span><b>Create your own focus</b><span class="d">For a focus that is not in the list. Name it, add the practices in order and what a visit should see. The tool builds the timeline and tracker the same way.</span></span></button>'; w.insertAdjacentHTML('beforeend', IMPORT_LINK); $('#newFocus').onclick = function () { openBuilder(); }; return; }
  var T = P.BYID.custom;
  w.innerHTML = '<div class="grp">Your own</div><div class="grid"><label class="card focus own" data-k="custom" data-s=""><input type="checkbox" value="custom"><span class="tick">✓</span><div class="t">' + esc(T.t) + '</div><div class="d">' + esc(T.d) + '</div><div class="meta">' + T.cycles.length + ' practice' + (T.cycles.length > 1 ? 's' : '') + ' · ' + (T.mode === 'walk' ? 'learning walks' : 'evidence checks') + ' · ' + T.band + '</div><button type="button" class="btn ghost sm owned" id="editOwn">Edit</button></label></div>' + IMPORT_LINK;
  var card = w.querySelector('.focus');
  card.addEventListener('click', function (e) { if (e.target.id === 'editOwn') return; e.preventDefault(); toggleFocus('custom'); });
  $('#editOwn').onclick = function (e) { e.preventDefault(); e.stopPropagation(); openBuilder(); };
  paintFocus();
}
function openBuilder() {
  draft = JSON.parse(JSON.stringify(state.custom || blankDraft()));
  $('#customWrap').classList.add('hide'); $('#builder').classList.remove('hide');
  paintBuilder(); $('#bName').focus(); $('#builder').scrollIntoView({ block: 'start' });
}
function closeBuilder() { draft = null; $('#builder').classList.add('hide'); $('#customWrap').classList.remove('hide'); }
function paintBuilder() {
  var d = draft;
  $('#bName').value = d.t; $('#bDesc').value = d.d; $('#bWhy').value = d.why;
  paintBandOpts(d.band); $('#bBand').value = d.band; $$('input[name="bMode"]').forEach(function (i) { i.checked = i.value === d.mode; });
  $('#bOtr').checked = !!d.otr; $('#bOtrRow').classList.toggle('hide', d.mode !== 'walk'); $('#bCurric').checked = !!d.curric;
  $('#bPractices').innerHTML = d.cycles.map(function (x, i) {
    return '<div class="bp" data-i="' + i + '"><div class="bph"><span class="bpn">' + (i + 1) + '</span><input type="text" data-b="n" value="' + esc(x.n) + '" placeholder="Practice ' + (i + 1) + ' name, e.g. ' + (i === 0 ? 'Talk stems' : 'Partner talk routine') + '" aria-label="Practice ' + (i + 1) + ' name">' +
      '<button type="button" class="lvdel" data-up="' + i + '" aria-label="Move practice ' + (i + 1) + ' up"' + (i === 0 ? ' disabled' : '') + '>↑</button><button type="button" class="lvdel" data-rm="' + i + '" aria-label="Remove practice ' + (i + 1) + '"' + (d.cycles.length < 2 ? ' disabled' : '') + '>×</button></div>' +
      '<div class="g2"><div><label class="f">What teachers do the same way every time</label><textarea data-b="s" rows="3" placeholder="' + (i === 0 ? 'The codified steps, e.g. display the stem; model it; students rehearse with a partner; teacher listens in.' : 'The codified steps for this practice') + '">' + esc(x.s) + '</textarea><div class="sg" data-sgs="' + i + '"></div></div>' +
      '<div><label class="f">What a ' + (d.mode === 'walk' ? 'learning walk' : 'check') + ' should see (one per line, up to 4)</label><textarea data-b="lf" rows="3" placeholder="' + (i > 0 ? 'One look-for per line' : d.mode === 'walk' ? 'Stem displayed&#10;Teacher models first&#10;Every student uses the stem' : 'Agenda followed&#10;Evidence recorded&#10;Decision made') + '">' + esc(x.lf) + '</textarea><div class="sg" data-sgl="' + i + '"></div></div></div></div>';
  }).join('');
  $$('#bPractices [data-b]').forEach(function (inp) { inp.oninput = function () { draft.cycles[+inp.closest('.bp').dataset.i][inp.dataset.b] = inp.value; bNote(); }; });
  $$('#bPractices [data-rm]').forEach(function (b) { b.onclick = function () { draft.cycles.splice(+b.dataset.rm, 1); paintBuilder(); }; });
  $$('#bPractices [data-up]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.up, x = draft.cycles.splice(i, 1)[0]; draft.cycles.splice(i - 1, 0, x); paintBuilder(); var f = $$('#bPractices .bp')[i - 1]; if (f) f.querySelector('input').focus(); }; });
  bNote(); refreshSug();
}
function bNote() {
  var a = answers(), n = draft.cycles.filter(function (x) { return String(x.n).trim(); }).length;
  var test = {}; for (var k in a) test[k] = a[k]; test.custom = draft; test.focus = ['custom']; test.edits = {};
  var p = null; try { p = P.plan(test); } catch (e) {}
  var slots = p ? p.cycles.length : 0;
  $('#bNote').textContent = !n ? 'Add at least one practice.' : (slots ? 'Your current timeline has ' + slots + ' cycles. ' + (n < slots ? 'After your ' + n + ' practice' + (n > 1 ? 's' : '') + ', the remaining ' + (slots - n) + ' cycle' + (slots - n > 1 ? 's revisit' : ' revisits') + ' your earlier practices to embed them. Add more practices, or choose a shorter plan in Key questions.' : n > slots ? (n - slots) + ' practice' + (n - slots > 1 ? 's do' : ' does') + ' not fit and will be listed as "next plan".' : 'Each practice gets one cycle.') : '');
}
$('#bName').oninput = function () { draft.t = this.value; };
$('#bDesc').oninput = function () { draft.d = this.value; };
$('#bWhy').oninput = function () { draft.why = this.value; };
$('#bBand').onchange = function () { draft.band = this.value; };
function bandOpts() { return { p: [['F–6', 'Whole school (F–6)'], ['F–2', 'F–2'], ['3–6', '3–6']], s: [['7–12', 'Whole school (7–12)'], ['7–10', '7–10'], ['7–9', '7–9'], ['10–12', '10–12'], ['11–12', '11–12 (senior)']], ps: [['F–12', 'Whole school (F–12)'], ['F–6', 'Primary (F–6)'], ['7–12', 'Secondary (7–12)'], ['F–2', 'F–2'], ['3–6', '3–6'], ['7–10', '7–10'], ['11–12', '11–12 (senior)']] }[state.sch]; }
function paintBandOpts(cur) { var o = bandOpts(); if (cur && !o.some(function (x) { return x[0] === cur; })) o = o.concat([[cur, cur]]); $('#bBand').innerHTML = o.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join(''); }
$$('input[name="bMode"]').forEach(function (i) { i.onchange = function () { draft.mode = i.value; paintBuilder(); }; });
$('#bOtr').onchange = function () { draft.otr = this.checked; };
$('#bCurric').onchange = function () { draft.curric = this.checked; };
$('#bAdd').onclick = function () { draft.cycles.push({ n: '', s: '', lf: '' }); paintBuilder(); var r = $$('#bPractices .bp'); r[r.length - 1].querySelector('input').focus(); };
P.TEMPLATES.forEach(function (t) { $('#bCopy').insertAdjacentHTML('beforeend', '<option value="' + t.id + '">' + esc(t.t) + '</option>'); });
$('#bCopy').onchange = function () {
  var T = P.BYID[this.value]; if (!T) return;
  var hasWork = draft.cycles.some(function (x) { return String(x.n).trim(); });
  draft.cycles = T.cycles.map(function (c) { return { n: c.n, s: c.s, lf: c.lf.join('\n') }; });
  draft.band = T.band; draft.mode = T.mode; draft.otr = !!T.otr; draft.curric = !!T.curric;
  if (!draft.t.trim()) draft.t = T.t + ' (our version)';
  this.value = ''; paintBuilder(); toast((hasWork ? 'Practices replaced with ' : 'Copied the practices from ') + T.t + '. Change, reorder or remove any of them.');
};
$('#bSave').onclick = function () {
  draft.t = draft.t.trim();
  if (!draft.t) { toast('Give your focus a name.'); $('#bName').focus(); return; }
  if (!draft.cycles.some(function (x) { return String(x.n).trim(); })) { toast('Add at least one practice.'); $$('#bPractices input')[0].focus(); return; }
  draft.cycles = draft.cycles.filter(function (x) { return String(x.n).trim(); });
  var isNew = !state.custom; state.custom = draft; syncCustom(); closeBuilder();
  if (isNew && state.focus.indexOf('custom') < 0) { state.focus = ['custom']; state.base = null; }
  paintCustomCard(); save(); toast(isNew ? 'Your focus is ready and selected. Next: key questions.' : 'Your focus is updated.');
};
$('#bCancel').onclick = function () { closeBuilder(); };
$('#bDelete').onclick = function () {
  if (!state.custom) { closeBuilder(); return; }
  if ($('#bDelete').dataset.sure !== '1') { $('#bDelete').dataset.sure = '1'; $('#bDelete').textContent = 'Click again to delete'; setTimeout(function () { $('#bDelete').dataset.sure = ''; $('#bDelete').textContent = 'Delete this focus'; }, 4000); return; }
  state.custom = null; syncCustom(); state.focus = state.focus.filter(function (k) { return k !== 'custom'; }); if (!state.focus.length) state.focus = ['tcr'];
  delete state.edits.f.custom; Object.keys(state.edits.cyc).forEach(function (k) { if (k.indexOf('custom:') === 0) delete state.edits.cyc[k]; });
  state.base = null; closeBuilder(); paintCustomCard(); paintFocus(); save(); toast('Your focus was deleted.');
};



/* ---------- keyword suggestions for a school-made focus ---------- */
var EXTRA = [
  { topic: 'Oral language', kw: 'oral language talk speaking listening discussion conversation stems', why: 'Oral language underpins reading, writing and learning across the curriculum. Explicit, structured talk gives every student practice in speaking in full, precise sentences.', cycles: [
    { n: 'Talk stems and full sentences', s: 'Display a sentence stem for the task; model it; students rehearse with a partner; teacher listens in and prompts full sentences.', lf: ['Stem displayed and modelled', 'Students answer in full sentences', 'Every student rehearses with a partner', 'Teacher prompts for precise language'] },
    { n: 'Structured partner talk', s: 'Assigned talk partners; clear question and stem; set time; teacher listens in and selects ideas to share.', lf: ['Assigned partners', 'Question and stem given', 'Timed and focused', 'Teacher listens in and selects ideas'] },
    { n: 'Teaching listening', s: 'Teach and practise active listening: look, wait, respond to what was said; students build on a partner\'s answer.', lf: ['Listening expectations taught', 'Students build on others\' ideas', 'Teacher models responding', 'Every student involved'] },
    { n: 'Vocabulary in talk', s: 'Pre-teach 3–5 words; students say, define and use them aloud in talk tasks.', lf: ['Words pre-taught', 'Students say the words', 'Words used in talk tasks', 'Teacher corrects use'] }] },
  { topic: 'Vocabulary', kw: 'vocabulary words tier word knowledge morphology definitions', why: 'Vocabulary knowledge is strongly linked to reading comprehension. Explicitly teaching high-utility words, and revisiting them, builds word knowledge for all students.', cycles: [
    { n: 'Choosing words to teach', s: 'Choose 3–5 high-utility (Tier 2) and key subject words per text or unit; list them in planning.', lf: ['Words chosen in planning', 'Mix of Tier 2 and subject words', 'Words linked to the text or unit', 'Words displayed'] },
    { n: 'Explicit word teaching routine', s: 'Say it, give a student-friendly definition, examples and non-examples; students use it in a sentence.', lf: ['Students say the word', 'Student-friendly definition', 'Examples and non-examples', 'Students use it in a sentence'] },
    { n: 'Revisiting words', s: 'Retrieve taught words in the daily review and across the week.', lf: ['Taught words in daily review', 'Spaced over the week', 'Every student responds', 'Teacher corrects errors'] },
    { n: 'Word parts (morphology)', s: 'Teach prefixes, suffixes and roots; students build and break words.', lf: ['Morpheme taught explicitly', 'Students build words', 'Meaning linked to parts', 'Applied in reading'] }] },
  { topic: 'Handwriting', kw: 'handwriting letter formation fine motor pencil grip', band: 'F–2', why: 'Fluent handwriting frees working memory for composing. Explicit teaching of letter formation and short daily practice build automaticity.', cycles: [
    { n: 'Pencil grip and posture', s: 'Teach and check grip, posture and paper position at the start of writing.', lf: ['Correct grip prompted', 'Posture and paper position checked', 'Teacher circulates and corrects', 'Brief, consistent routine'] },
    { n: 'Letter formation by family', s: 'Teach letters in formation families with verbal pathways; model, trace, write.', lf: ['Letter modelled with verbal pathway', 'Students say the pathway', 'Correct starting point', 'Teacher corrects formation'] },
    { n: 'Daily handwriting practice', s: '5–10 minutes daily; accuracy before speed; linked to taught phonics code.', lf: ['Daily practice', 'Accuracy before speed', 'Linked to phonics', 'Every student practises'] },
    { n: 'Handwriting fluency', s: 'Build speed (and joins where taught) with short timed copying.', lf: ['Joins modelled where taught', 'Timed practice', 'Legibility maintained', 'Progress tracked'] }] },
  { topic: 'Feedback', kw: 'feedback marking conferencing improvement success criteria', why: 'Feedback works when it is specific, timely and acted on. Whole-class feedback lets teachers respond to common errors quickly without hours of marking.', cycles: [
    { n: 'Whole-class feedback', s: 'Read work and note common errors and strengths on one sheet; reteach next lesson; students improve their work.', lf: ['Common errors addressed with the class', 'Model of improvement shown', 'Students act on feedback', 'Time given to improve work'] },
    { n: 'Live feedback while circulating', s: 'Circulate during practice; brief, specific prompts; correct errors straight away.', lf: ['Teacher circulates', 'Specific, brief feedback', 'Errors corrected straight away', 'Students act immediately'] },
    { n: 'Success criteria and models', s: 'Show what success looks like with a worked example; students check work against it.', lf: ['Success criteria shared', 'Worked example shown', 'Students self-check', 'Teacher refers to criteria'] },
    { n: 'Acting on feedback', s: 'Planned improvement time; students redraft or correct using feedback.', lf: ['Improvement time planned', 'Students redraft or correct', 'Teacher checks improvements', 'Feedback recorded where useful'] }] },
  { topic: 'Worked examples and modelling', kw: 'worked examples modelling explicit instruction gradual release think aloud', why: 'Worked examples reduce cognitive load for novices. Modelling with think-alouds, then fading support, helps students move from studying examples to solving problems.', cycles: [
    { n: 'Think-aloud modelling', s: 'Model a worked example step by step, saying your thinking aloud.', lf: ['Example modelled step by step', 'Thinking said aloud', 'Precise vocabulary', 'Students attend'] },
    { n: 'Example–problem pairs', s: 'Show a worked example, then a similar problem for students to try.', lf: ['Example then similar problem', 'Students try straight away', 'Teacher checks responses', 'Errors addressed'] },
    { n: 'Faded examples', s: 'Gradually remove steps so students complete more of the example.', lf: ['Steps faded over time', 'Students complete missing steps', 'Teacher checks each step', 'Independent practice follows'] },
    { n: 'Guided then independent practice', s: 'We do, with checks, before you do; high success before independence.', lf: ['Guided practice before independent', 'Checks before release', 'High success rate', 'Teacher circulates'] }] },
  { topic: 'Wellbeing and belonging', kw: 'wellbeing belonging relationships respectful social emotional connection', why: 'Students learn best when they feel safe and connected. Consistent, taught routines and relationship strategies support wellbeing and engagement.', cycles: [
    { n: 'Greeting and check-in', s: 'Greet students at the door by name; brief check-in routine at the start of the day.', lf: ['Students greeted by name', 'Check-in routine used', 'Positive tone', 'Quick and consistent'] },
    { n: 'Teaching social skills', s: 'Explicitly teach a social skill with modelling and practice; acknowledge it when used.', lf: ['Skill taught explicitly', 'Modelled and practised', 'Acknowledged when used', 'Linked to school values'] },
    { n: 'Help and reset routines', s: 'Teach how to ask for help and how to reset when upset.', lf: ['Help routine taught', 'Reset strategy available', 'Teacher prompts calmly', 'Students use it independently'] },
    { n: 'Repairing relationships', s: 'Restorative conversations after incidents; follow up within a day.', lf: ['Calm restorative conversation', 'Follow-up within a day', 'Student voice heard', 'Recorded where needed'] }] },
  { topic: 'Attendance', kw: 'attendance absence punctuality late arrival', mode: 'check', why: 'Students who miss school miss learning. Monitoring attendance early and responding consistently with families improves attendance.', cycles: [
    { n: 'Weekly attendance review', s: 'Review attendance weekly; flag students below 90%; record actions.', lf: ['Weekly review held', 'Students below 90% flagged', 'Actions recorded', 'Data shared with staff'] },
    { n: 'Early contact with families', s: 'Same-day contact for unexplained absence; positive contact when attendance improves.', lf: ['Same-day contact made', 'Follow-up recorded', 'Positive contact made', 'Families know who to call'] },
    { n: 'Attendance plans', s: 'Plans for students with chronic absence, with family and student input.', lf: ['Plan in place for each flagged student', 'Family involved', 'Review dates set', 'Progress tracked'] },
    { n: 'Whole-school messaging', s: 'Regular messages on why attendance matters; celebrate improvement.', lf: ['Messages sent each term', 'Improvement celebrated', 'Consistent message from all staff', 'Data shared with families'] }] },
  { topic: 'Science', kw: 'science investigation inquiry experiment stem', why: 'Science knowledge and skills build when units are sequenced, vocabulary is taught explicitly and investigations are structured.', cycles: [
    { n: 'Explicit science vocabulary', s: 'Pre-teach key terms with definitions, diagrams and examples.', lf: ['Terms taught explicitly', 'Visual or diagram used', 'Students use the terms', 'Terms revisited'] },
    { n: 'Structured investigations', s: 'Model the method; students follow clear steps and record results in a set format.', lf: ['Method modelled', 'Clear steps followed', 'Results recorded in a set format', 'Link to the science idea made'] },
    { n: 'Explaining with evidence', s: 'Students explain results using a claim and evidence sentence frame.', lf: ['Sentence frame provided', 'Claim linked to evidence', 'Every student writes', 'Teacher gives feedback'] },
    { n: 'Retrieval of science knowledge', s: 'Short quizzes on earlier science content.', lf: ['Quiz on earlier content', 'Every student responds', 'Errors addressed', 'Spaced over the unit'] }] },
  { topic: 'Inclusion and adjustments', kw: 'inclusion adjustments disability differentiation diverse learners needs individual education plan iep', why: 'Planned adjustments help every student access the same learning. Consistent, explicit routines benefit all students and are essential for some.', cycles: [
    { n: 'Planned adjustments', s: 'Record adjustments for identified students in planning; check they are used.', lf: ['Adjustments in planning', 'Adjustments used in the lesson', 'Students access the same content', 'Support staff briefed'] },
    { n: 'Visual supports', s: 'Visual timetables, task steps and prompts displayed and used.', lf: ['Visual timetable displayed', 'Task steps visible', 'Teacher refers to visuals', 'Students use them independently'] },
    { n: 'Chunking and checking', s: 'Break tasks into small steps; check after each step.', lf: ['Task chunked', 'Check after each step', 'Extra guided practice for some', 'Students succeed before moving on'] },
    { n: 'Reviewing IEP goals', s: 'Review Individual Education Plan goals each term with the Student Support Group.', lf: ['IEP goals reviewed', 'Family involved', 'Progress data used', 'New goals set'] }] },
  { topic: 'EAL/D', kw: 'eal ead eald english additional language dialect multilingual', why: 'EAL/D students need explicit teaching of academic language alongside content. Visuals, structured talk and vocabulary support make content accessible.', cycles: [
    { n: 'Language goals in planning', s: 'Identify the language demands of each lesson and plan support.', lf: ['Language demands identified', 'Support planned', 'Key words displayed', 'Teacher models the language'] },
    { n: 'Visuals and gestures', s: 'Use visuals, objects and gestures to make meaning clear.', lf: ['Visuals used for key ideas', 'Gestures support meaning', 'Students refer to visuals', 'Checks for understanding'] },
    { n: 'Structured talk before writing', s: 'Sentence stems and partner talk before writing.', lf: ['Stems provided', 'Partner talk before writing', 'Every student speaks', 'Teacher recasts errors'] },
    { n: 'Home language as a resource', s: 'Invite students to connect new words to their home language.', lf: ['Home language valued', 'Translations used where helpful', 'Families informed', 'Students make connections'] }] },
  { topic: 'Induction of new staff', kw: 'induction new staff graduate onboarding mentoring', mode: 'check', why: 'New staff need to learn the school\'s agreed practices quickly. A clear induction and mentoring program keeps practice consistent as staff change.', cycles: [
    { n: 'Induction pack', s: 'One-page guides for each agreed practice; where documents are; who to ask.', lf: ['Induction pack ready', 'Guide for each practice', 'Shared on day one', 'Owner named'] },
    { n: 'Mentor or buddy', s: 'Each new staff member has a mentor; meet weekly for the first term.', lf: ['Mentor assigned', 'Weekly meetings held', 'Notes kept', 'Concerns followed up'] },
    { n: 'Observe and rehearse', s: 'New staff observe the practice in another class, then rehearse it.', lf: ['Observation arranged', 'Practice rehearsed', 'Feedback given', 'Follow-up visit'] },
    { n: 'Term check-in', s: 'Term review of how the new staff member is using the practices.', lf: ['Review held', 'Practices in use', 'Support adjusted', 'Feedback on induction collected'] }] },
  { topic: 'Family engagement', kw: 'parents families carers community engagement communication home', mode: 'check', why: 'Families who understand what and how their child is learning can support it at home. Clear, regular communication builds partnership.', cycles: [
    { n: 'Explaining the approach to families', s: 'Information session or one-page guide explaining the focus and how families can help.', lf: ['Guide or session provided', 'Plain language used', 'Families can ask questions', 'Translated where needed'] },
    { n: 'Regular learning updates', s: 'Short updates each term on what is being learnt and how to help.', lf: ['Update sent each term', 'Specific, practical tips', 'Consistent across levels', 'Feedback invited'] },
    { n: 'Celebrating progress', s: 'Share student progress and successes with families.', lf: ['Progress shared', 'Positive contact made', 'All families reached', 'Recorded'] },
    { n: 'Hearing from families', s: 'Short survey or conversations to hear from families.', lf: ['Family voice collected', 'Results shared', 'Actions taken', 'Repeated next year'] }] }
];
var STOPW = {}; 'the and for with from that this into each every all our their your are use using will what when how who student students teacher teachers class classes lesson lessons school whole time daily week weeks term new more one two three can has have its they them than then also about after before over under per focus practice practices routine routines teach teaching explicit explicitly skill skills make making get set work learning learn improve improving better strategy strategies approach program using build building'.split(' ').forEach(function (w) { STOPW[w] = 1; });
var SYNG = [['math', 'maths', 'numeracy', 'number', 'mathematics'], ['oral', 'talk', 'speak', 'speaking', 'discussion', 'discuss', 'conversation', 'language'], ['behaviour', 'behavior', 'management', 'manage', 'calm', 'classroom'], ['participation', 'participate', 'engagement', 'engage', 'respond', 'response', 'otr'], ['vocabulary', 'vocab', 'word', 'words'], ['read', 'reading', 'reader', 'comprehension'], ['writing', 'write', 'sentence', 'sentences', 'paragraph'], ['wellbeing', 'belonging', 'relationship', 'social', 'emotional'], ['question', 'questioning', 'questions', 'ask'], ['retrieval', 'review', 'recall', 'memory', 'spaced', 'spacing'], ['feedback', 'marking'], ['assessment', 'assess', 'test', 'data', 'screening'], ['coaching', 'coach', 'mentor', 'mentoring'], ['curriculum', 'overview', 'scope', 'sequence', 'planning'], ['phonics', 'decoding', 'decode', 'sounds', 'synthetic'], ['spelling', 'spell', 'morphology', 'morpheme'], ['fluency', 'automatic', 'automaticity', 'facts'], ['inclusion', 'adjustment', 'adjustments', 'differentiation', 'disability'], ['eald', 'eal', 'ead', 'multilingual'], ['attendance', 'absence', 'punctuality'], ['parents', 'families', 'family', 'carers', 'community']];
function stem(w) { w = w.replace(/(ing|ed|es|s)$/, ''); return w.length > 3 ? w.replace(/e$/, '') : w; }
var CANON = {}; SYNG.forEach(function (g) { var c = stem(g[0]); g.forEach(function (w) { CANON[stem(w)] = c; }); });
function toks(s) { var out = []; String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').forEach(function (w) { if (w.length < 3 || STOPW[w]) return; var t = stem(w); t = CANON[t] || t; if (out.indexOf(t) < 0) out.push(t); }); return out; }
function kwset(s) { var o = {}; toks(s).forEach(function (t) { o[t] = 1; }); return o; }
var LIB = [], TOPICS2 = [];
P.TEMPLATES.forEach(function (t) {
  TOPICS2.push({ title: t.t, tid: t.id, why: t.why, band: t.band, mode: t.mode, otr: t.otr, nk: kwset(t.t), kw: kwset(t.t + ' ' + t.d + ' ' + t.group) });
  t.cycles.forEach(function (c) { if (/^(Embed|Combining|Review the|Using the data)/.test(c.n)) return; LIB.push({ n: c.n.replace(/^M\d+ /, ''), s: c.s, lf: c.lf, src: t.t, nk: kwset(c.n), kw: kwset(c.n + ' ' + c.s + ' ' + t.t + ' ' + c.lf.join(' ')) }); });
});
EXTRA.forEach(function (x) {
  TOPICS2.push({ title: x.topic, why: x.why, band: x.band || 'F–6', mode: x.mode || 'walk', nk: kwset(x.topic + ' ' + x.kw), kw: kwset(x.topic + ' ' + x.kw) });
  x.cycles.forEach(function (c) { LIB.push({ n: c.n, s: c.s, lf: c.lf, src: x.topic, nk: kwset(c.n), kw: kwset(c.n + ' ' + c.s + ' ' + x.topic + ' ' + x.kw + ' ' + c.lf.join(' ')) }); });
});
function score(e, q, wName) { var s = 0; q.forEach(function (t) { if (e.nk[t]) s += wName || 3; else if (e.kw[t]) s += 1; }); return s; }
var LF_BANK = { walk: ['Teacher models first', 'Every student responds', 'Teacher checks understanding and responds', 'Routine is quick and consistent', 'Visual prompt displayed', 'Errors corrected straight away', 'Students can explain what to do', 'Uses current unit content'], check: ['Agreed process followed', 'Evidence recorded', 'Decision made from the evidence', 'Shared with staff', 'Timeline kept', 'Owner named'] };
var CHECK_WORDS = kwset('meeting meetings plc data document documents attendance induction timetable families parents policy system systems roster schedule moderation');
var OTR_WORDS = kwset('question participation engagement respond retrieval review fluency behaviour attention choral whiteboards');
var SG = {};
function focusQuery() { return toks(draft.t + ' ' + draft.d); }
function chip(act, label, extra, title) { return '<button type="button" class="sgc" data-act="' + act + '"' + (extra || '') + (title ? ' title="' + esc(title) + '"' : '') + '>' + esc(label) + '</button>'; }
function refreshSug() {
  if (!draft || $('#builder').classList.contains('hide')) return;
  var q = focusQuery(), qName = toks(draft.t);
  /* similar focuses already in the tool */
  var tops = TOPICS2.map(function (t) { return { t: t, s: score(t, qName, 3) + (qName[0] && t.nk[qName[0]] ? 0.5 : 0) }; }).filter(function (x) { return x.s >= 3; }).sort(function (a, b) { return b.s - a.s; });
  SG.top = tops[0] ? tops[0].t : null;
  var sim = tops.filter(function (x) { return x.t.tid; }).slice(0, 2);
  $('#sgName').innerHTML = !qName.length ? '<span class="sgl">Type a few words, e.g. oral language, vocabulary, feedback, attendance. Suggestions appear as you type.</span>' :
    (sim.length ? '<span class="sgl">Already in the tool:</span>' + sim.map(function (x) { return chip('tpl', 'Copy practices from ' + x.t.title, ' data-v="' + x.t.tid + '"', 'Copies its practices, steps and look-fors so you can adapt them'); }).join('') : '');
  /* description */
  var named = draft.cycles.filter(function (x) { return String(x.n).trim(); }).map(function (x) { return x.n.trim(); });
  SG.desc = named.length >= 2 ? (named.slice(0, -1).join(', ') + ' and ' + named[named.length - 1]).replace(/^./, function (c) { return c.toUpperCase(); }) + ', one practice at a time.' : '';
  $('#sgDesc').innerHTML = SG.desc && SG.desc !== draft.d ? '<span class="sgl">Suggestion:</span>' + chip('desc', SG.desc) : '';
  /* why */
  SG.why = SG.top && SG.top.why ? SG.top.why : '';
  $('#sgWhy').innerHTML = (SG.why && SG.why !== draft.why ? '<span class="sgl">Suggested from ' + esc(SG.top.title) + ':</span>' + chip('why', 'Use this as a starting point', '', SG.why) : '') +
    '<span class="sgl">Starters:</span>' + ['Our data shows ', 'Staff told us ', 'Students need to ', 'This delivers our AIP goal to '].map(function (s) { return chip('starter', s.trim() + '…', ' data-v="' + esc(s) + '"'); }).join('');
  /* levels, where seen, OTR */
  var all = toks(draft.t + ' ' + draft.d + ' ' + named.join(' '));
  var band = SG.top ? (P.bandFor(SG.top.band, state.sch) ? SG.top.band : schBand()) : schBand(); if (state.sch !== 's' && all.some(function (t) { return /^(phonic|prep|foundation|handwrit|decod)/.test(t); })) band = 'F–2';
  if (state.sch === 'ps' && band === 'F–12') band = schBand(); if (!bandOpts().some(function (x) { return x[0] === band; })) { var br = P.bandFor(band, state.sch); band = bandOpts().some(function (x) { return x[0] === br; }) ? br : schBand(); }
  $('#sgBand').innerHTML = qName.length && band !== draft.band ? '<span class="sgl">Suggested:</span>' + chip('band', band === schBand() ? 'Whole school (' + band + ')' : band, ' data-v="' + band + '"') : '';
  var modeS = (SG.top && SG.top.mode === 'check') || all.some(function (t) { return CHECK_WORDS[t]; }) ? 'check' : 'walk';
  var otrS = modeS === 'walk' && (all.some(function (t) { return OTR_WORDS[t]; }) || (SG.top && SG.top.otr));
  $('#sgMode').innerHTML = (qName.length && modeS !== draft.mode ? '<span class="sgl">Suggested:</span>' + chip('mode', modeS === 'walk' ? 'In classrooms' : 'In meetings, documents or systems', ' data-v="' + modeS + '"') : '') +
    (otrS && !draft.otr && draft.mode === 'walk' ? chip('otr', 'Count OTR: this focus is about students responding') : '');
  /* practices */
  var used = {}; named.forEach(function (n) { used[n.toLowerCase()] = 1; });
  SG.prac = !q.length ? [] : LIB.map(function (e) { return { e: e, s: score(e, q) + (SG.top && e.src === SG.top.title ? 3 : 0) }; }).filter(function (x) { return x.s >= 3 && !used[x.e.n.toLowerCase()]; }).sort(function (a, b) { return b.s - a.s; })
    .filter(function (x, i, arr) { return arr.findIndex(function (y) { return y.e.n.toLowerCase() === x.e.n.toLowerCase(); }) === i; }).slice(0, 8).map(function (x) { return x.e; });
  $('#sgPrac').innerHTML = !q.length ? '' : SG.prac.length ? '<span class="sgl">Suggested practices (click to add):</span>' + SG.prac.map(function (e, i) { return chip('addp', '+ ' + e.n, ' data-v="' + i + '"', e.s + ' (from ' + e.src + ')'); }).join('') : '<span class="sgl">No close matches yet. Add your own practices below, or try words like routines, questions, vocabulary or feedback.</span>';
  /* each practice: steps and look-fors */
  SG.steps = {}; SG.lf = {};
  draft.cycles.forEach(function (x, i) {
    var pq = toks(x.n), best = null;
    if (pq.length) LIB.forEach(function (e) { var s = score(e, pq, 3) + score(e, qName, 0.5) * 0.5; if (s >= 3 && (!best || s > best.s)) best = { e: e, s: s }; });
    var have = String(x.lf || '').split(/\n+/).map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
    var pool = [];
    if (best) { pool = best.e.lf.slice(); LIB.forEach(function (e) { if (e !== best.e && score(e, pq, 3) >= 3) e.lf.forEach(function (l) { if (pool.length < 8) pool.push(l); }); }); }
    LF_BANK[draft.mode].forEach(function (l) { pool.push(l); });
    var seen = {}; pool = pool.filter(function (l) { var k = l.toLowerCase(); if (seen[k] || have.indexOf(k) >= 0) return false; seen[k] = 1; return true; }).slice(0, 8);
    SG.steps[i] = best && !String(x.s).trim() ? best.e : null; SG.lf[i] = pool;
    var st = $('[data-sgs="' + i + '"]'), lf = $('[data-sgl="' + i + '"]');
    if (st) st.innerHTML = SG.steps[i] ? '<span class="sgl">Suggested steps (from ' + esc(best.e.src) + '):</span>' + chip('steps', SG.steps[i].s, ' data-v="' + i + '"') : (!pq.length ? '<span class="sgl">Name the practice to see suggested steps.</span>' : '');
    if (lf) lf.innerHTML = have.length >= 4 ? '<span class="sgl">4 look-fors added. Keep each one short and visible in a 5–10 minute visit.</span>' : '<span class="sgl">' + (best ? 'Suggested look-fors:' : 'Common look-fors:') + '</span>' + pool.map(function (l, j) { return chip('lf', '+ ' + l, ' data-v="' + i + '" data-j="' + j + '"'); }).join('');
  });
  glossAll();
}
var sugT = null; function sugSoon() { clearTimeout(sugT); sugT = setTimeout(refreshSug, 200); }
$('#builder').addEventListener('input', sugSoon);
$('#builder').addEventListener('click', function (e) {
  var b = e.target.closest('.sgc'); if (!b) return;
  var act = b.dataset.act, v = b.dataset.v;
  if (act === 'tpl') { $('#bCopy').value = v; $('#bCopy').onchange.call($('#bCopy')); return; }
  if (act === 'desc') { draft.d = SG.desc; $('#bDesc').value = draft.d; }
  if (act === 'why') { draft.why = SG.why; $('#bWhy').value = draft.why; }
  if (act === 'starter') { var w = $('#bWhy'); draft.why = (w.value.trim() ? w.value.replace(/\s*$/, ' ') : '') + v; w.value = draft.why; w.focus(); w.setSelectionRange(w.value.length, w.value.length); }
  if (act === 'band') { draft.band = v; $('#bBand').value = v; }
  if (act === 'mode') { draft.mode = v; paintBuilder(); return; }
  if (act === 'otr') { draft.otr = true; $('#bOtr').checked = true; }
  if (act === 'addp') {
    var p = SG.prac[+v], row = { n: p.n, s: p.s, lf: p.lf.join('\n') }, empty = draft.cycles.findIndex(function (x) { return !String(x.n).trim(); });
    if (empty >= 0) draft.cycles[empty] = row; else draft.cycles.push(row);
    paintBuilder(); toast('Added "' + p.n + '" with suggested steps and look-fors. Change any of it to suit the school.'); return;
  }
  if (act === 'steps') { var i = +v; draft.cycles[i].s = SG.steps[i].s; $('[data-i="' + i + '"] textarea[data-b="s"]').value = draft.cycles[i].s; }
  if (act === 'lf') {
    var k = +v, l = SG.lf[k][+b.dataset.j], ta = $('.bp[data-i="' + k + '"] textarea[data-b="lf"]');
    var lines = String(draft.cycles[k].lf || '').split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (lines.length >= 4) { toast('Four look-fors is the maximum. Remove one first.'); return; }
    lines.push(l); draft.cycles[k].lf = lines.join('\n'); ta.value = draft.cycles[k].lf;
  }
  bNote(); refreshSug();
});

/* key questions: what fits a school-made focus */
function paintOwnFit() {
  var box = $('#ownFit'); if (!box) return;
  if (state.focus.indexOf('custom') < 0 || !state.custom) { box.innerHTML = ''; return; }
  var a = answers(), n = P.BYID.custom.cycles.length, cur = P.plan(a), best = null, opts = [];
  LENS.forEach(function (len) { CYCS.forEach(function (cyc) {
    var t = {}; for (var k in a) t[k] = a[k]; t.len = len; t.cyc = cyc; t.edits = { f: {}, cyc: {}, act: {}, add: [], move: {} };
    var p = P.plan(t); if (!p || p.leftover.length) return;
    var extra = p.cycles.length - n, sc = extra * 10 + (cyc === 5 ? 0 : 3) + len;
    opts.push({ len: len, cyc: cyc, cycles: p.cycles.length, extra: extra, sc: sc });
  }); });
  opts.sort(function (x, y) { return x.sc - y.sc; }); best = opts[0];
  var LEN = LENL, CYC = {}; CYCS.forEach(function (c) { CYC[c] = cycName(c); });
  var now = cur ? (cur.leftover.length ? cur.leftover.length + ' of your practices do not fit the current settings.' : 'Current settings give ' + cur.cycles.length + ' cycles: your ' + n + ' practice' + (n > 1 ? 's' : '') + (cur.cycles.length > n ? ' plus ' + (cur.cycles.length - n) + ' to revisit and embed them' : '') + '.') : '';
  var isBest = best && best.len === a.len && best.cyc === a.cyc;
  box.innerHTML = '<div class="card ownfit"><b>Your focus: ' + esc(P.BYID.custom.t) + '</b> has ' + n + ' practice' + (n > 1 ? 's' : '') + '. ' + esc(now) +
    (best && !isBest ? '<div class="row" style="margin-top:8px"><span>Best fit: <b>' + LEN[best.len] + ' with ' + CYC[best.cyc] + '</b> (' + best.cycles + ' cycles' + (best.extra ? ', ' + best.extra + ' to revisit' : '') + ').</span><button type="button" class="btn sm" id="useFit">Use this</button></div>' : (isBest ? '<div class="hint">These settings fit your practices well.</div>' : '')) +
    '<div class="hint">A longer plan gives time to revisit practices until they stick. ' + (P.BYID.custom.mode === 'walk' ? 'Three learning walks a term show whether each practice is taking hold.' : 'Evidence checks look at meeting notes and documents rather than classrooms.') + '</div></div>';
  var u = $('#useFit'); if (u) u.onclick = function () { setVal('len', best.len); setVal('cyc', best.cyc); save(); moreSum(); paintOwnFit(); toast('Plan set to ' + LEN[best.len] + ' with ' + CYC[best.cyc] + '.'); };
  glossAll();
}
document.addEventListener('change', function (e) { if (e.target.name === 'len' || e.target.name === 'cyc' || e.target.id === 'start' || e.target.name === 'prep') paintOwnFit(); });

/* ---------- plain-language explanations (tooltips) ---------- */
var GLOSS = [
  [/\bOTR\b|\bopportunities to respond\b/i, 'Opportunities to respond (OTR): each time the teacher asks students to answer, write, show or say something. Counted per minute on learning walks. Whole-class OTR means everyone answers at once, e.g. choral response, mini whiteboards or think-pair-share.'],
  [/\bfidelity\b/i, 'Fidelity: how closely a practice is used as agreed. On a learning walk it is the look-fors seen, divided by the look-fors that applied. 80% is the usual target.'],
  [/\blook-fors?\b/i, 'Look-for: a short, observable sign that a practice is happening, e.g. "Every student shows a whiteboard". Visitors mark each one Y, N or NA (not applicable).'],
  [/\bcodified steps\b|\bsame way every time\b/i, 'Codified steps: the agreed steps every teacher follows the same way every time, so the practice looks the same in every classroom.'],
  [/\blearning walks?\b/i, 'Learning walk: a short (5–10 minute) visit to classrooms to see whether the look-fors are happening. It records year level only, never class or teacher names, and is not an evaluation of teachers.'],
  [/\bevidence checks?\b/i, 'Evidence check: like a learning walk, but for systems. Leaders check meeting notes, documents or sessions against the look-fors.'],
  [/\bbaseline\b/i, 'Baseline: a first look at current practice before the first cycle starts, so you can see what changes.'],
  [/\bTheory of Action\b/i, 'Theory of Action: one sentence linking what leaders will do, what teachers will then do, and what students will gain as a result.'],
  [/\bCRT\b/, 'CRT: casual relief teacher, who covers classes so staff can join learning walks, coaching or PL.'],
  [/\bAERO\b/, 'AERO: the Australian Education Research Organisation. Its implementation approach has four stages: Explore, Prepare, Deliver and Sustain.']
];
var SKIP = 'input,textarea,select,option,button,script,style,.gterm,.chip,.tchip,.sw,svg,[data-nogloss]';
function gloss(sel) {
  $$(sel).forEach(function (root) {
    var done = {}, tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    $$('.gterm').forEach(function (t) { if (root.contains(t)) done[t.dataset.g] = 1; });
    while ((n = tw.nextNode())) nodes.push(n);
    nodes.forEach(function (node) {
      var cur = node;
      while (cur && cur.nodeValue) {
        if (!cur.parentElement || cur.parentElement.closest(SKIP)) return;
        var best = null;
        GLOSS.forEach(function (gl, gi) { if (done[gi]) return; var m = gl[0].exec(cur.nodeValue); if (m && (!best || m.index < best.m.index)) best = { m: m, gi: gi }; });
        if (!best) return;
        var after = cur.splitText(best.m.index), rest = after.splitText(best.m[0].length);
        var sp = document.createElement('span'); sp.className = 'gterm'; sp.tabIndex = 0; sp.dataset.g = best.gi; sp.setAttribute('aria-describedby', 'gtip');
        after.parentNode.replaceChild(sp, after); sp.appendChild(after); done[best.gi] = 1; cur = rest;
      }
    });
  });
}
var gtip = document.createElement('div'); gtip.id = 'gtip'; gtip.className = 'gtip'; gtip.setAttribute('role', 'tooltip'); document.body.appendChild(gtip);
function showTip(t) {
  gtip.textContent = GLOSS[+t.dataset.g][1]; gtip.style.display = 'block';
  var r = t.getBoundingClientRect(), w = gtip.offsetWidth, h = gtip.offsetHeight;
  var x = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8)), y = r.bottom + 8;
  if (y + h > window.innerHeight - 8) y = r.top - h - 8;
  gtip.style.left = x + 'px'; gtip.style.top = y + 'px';
}
function hideTip() { gtip.style.display = 'none'; }
document.addEventListener('mouseover', function (e) { var t = e.target.closest && e.target.closest('.gterm'); if (t) showTip(t); else if (!document.activeElement || !document.activeElement.classList.contains('gterm')) hideTip(); });
document.addEventListener('focusin', function (e) { if (e.target.classList && e.target.classList.contains('gterm')) showTip(e.target); else hideTip(); });
document.addEventListener('focusout', function (e) { if (e.target.classList && e.target.classList.contains('gterm')) hideTip(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hideTip(); });
window.addEventListener('scroll', hideTip, true);
function glossAll() { gloss('header .sub, #t1 .lead, #t3 .lead, #t3 .ess, #t3 .more, #t2 .lead, #builder, #stats, .legend, #tlHint, #editNote, #ideas, #cycBody tr:first-child, #measBody, #planWarn, .inxl'); }

/* ---------- staff one-pager (printable, one A4 page) ---------- */
var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dfmt(d) { return d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; }
function wkOf(t, w) { return 'week of ' + dfmt(P.wkDate(t, w)); }
function onePager() {
  var a = answers(), p = P.plan(a); if (!p) return '';
  var school = a.school || '', f0 = p.F[0], lbl = ['If', 'then', 'As a result,'];
  var title = p.F.map(function (f) { return f.t; }).join(' + ');
  var h = '<div class="op"><div class="ophead"><span class="oplogo">' + $('#logo').innerHTML.replace(/id="(lg[^"]+)"/, 'id="$1op"').replace(/url\(#(lg[^)]+)\)/, 'url(#$1op)') + '</span><div><div class="opk">Our focus' + (school ? ' at ' + esc(school) : '') + '</div><h1>' + esc(title) + '</h1>' +
    '<div class="opsub">' + esc(planSpan(p)) + ' · led by ' + esc(p.lead) + (a.kis ? ' · AIP: ' + esc(a.kis) : '') + '</div></div></div>';
  var OX = p.explore || {};
  h += '<div class="opwhy"><h2>Why we are doing this</h2>' + (OX.need || OX.goal ? '<p class="opneed">' + (OX.need ? '<b>The need:</b> ' + esc(OX.need) + ' ' : '') + (OX.goal ? '<b>Our goal:</b> ' + esc(OX.goal) : '') + '</p>' : '') + p.F.map(function (f) { return '<p>' + esc(f.why) + '</p>' + (f.ev && f.ev.length ? '<ul class="opev">' + f.ev.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : ''); }).join('') +
    '<p class="optoa">' + f0.toa.map(function (x, i) { return '<b>' + lbl[i] + '</b> ' + esc(x); }).join(' ') + '</p></div>';
  h += '<h2>What we will do: one practice at a time</h2><table class="optab"><thead><tr><th>Cycle</th><th>When</th><th>Practice</th><th>What a visit looks for</th></tr></thead><tbody>' +
    p.cycles.map(function (c) { return '<tr><td><b>' + c.id + '</b></td><td class="nw">' + (c.t2 ? esc(c.when.replace(/ T(\d)/g, ' Term $1')).replace(' to ', '<br>to ') : esc(c.term.k.replace(' T', ' Term ')) + '<br>Wks ' + c.w1 + '–' + c.w2) + '<br><span class="opd">from ' + dfmt(P.wkDate(c.term, c.w1)) + '</span></td><td><b>' + esc(c.n) + '</b></td><td>' + c.lf.map(esc).join(' · ') + '</td></tr>'; }).join('') + '</tbody></table>';
  h += '<div class="opcols"><div><h2>Meetings</h2><ul>' + p.meetings.map(function (m) { return '<li><b>' + esc(m.label) + '</b>, ' + wkOf(m.term, m.w) + (m.launch.length ? ': launch ' + m.launch.map(function (c) { return c.id; }).join(', ') : (m.review.length ? ': review ' + m.review.map(function (c) { return c.id; }).join(', ') : '')) + '</li>'; }).join('') + '</ul></div>' +
    '<div><h2>' + (p.mode === 'check' ? 'Evidence checks' : 'Learning walks') + '</h2><p>' + p.walks.map(function (w) { return (w.cyc === 'Baseline' ? 'Baseline, ' : '') + wkOf(w.term, w.w); }).join('; ') + '.</p>' +
    (p.mode !== 'check' ? '<p class="opnote">Walks look at the practice, not the person. They record year level only, never class or teacher names.</p>' : '') +
    '<h2>How we will know it is working</h2><ul>' + p.F.reduce(function (s, f) { return s.concat(f.measures); }, []).slice(0, 5).map(function (m) { return '<li>' + esc(m[0]) + (m[2] !== null && m[2] !== undefined && m[2] !== '' ? ' (target ' + esc(typeof m[2] === 'number' ? (m[2] <= 1 ? Math.round(m[2] * 100) + '%' : m[2]) : m[2]) + ')' : '') + '</li>'; }).join('') + '</ul>' +
    '<h2>Who to ask</h2><p>' + p.team.map(function (x) { return esc(P.personLabel(x)) + (x.areas.length && p.team.length > 1 ? ': ' + x.areas.map(function (k) { return AREA_SHORT[k]; }).join(', ').toLowerCase() : ''); }).join('; ') + (p.team.some(function (x) { return x.areas.indexOf('ops') >= 0; }) ? '' : '; Principal: bookings and CRT cover') + '.</p></div></div>';
  return h + '</div>';
}
function printOnePager() {
  var op = $('#onepager'); op.innerHTML = onePager(); if (!op.innerHTML) { toast('Choose a focus first.'); return; }
  op.classList.toggle('dense', lastP && lastP.cycles.length > 7);
  document.body.classList.add('op-print');
  setTimeout(function () { window.print(); }, 50);
}
window.addEventListener('afterprint', function () { document.body.classList.remove('op-print'); });
$('#dlO').onclick = printOnePager;
document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('label[for="importFocus"]')) { e.preventDefault(); $('#importFocus').click(); } });

/* ---------- action plans: Partnership Plan format, 5-week or term-long (Word or print) ---------- */
var apOpen = false, apSel = null, apMode = (function () { try { return localStorage.getItem('implApMode') === 'term' ? 'term' : '5'; } catch (e) { return '5'; } })();
function cycViews(p, t) {
  var out = [];
  p.cycles.forEach(function (c) { var off = 0; (c.parts || [{ term: c.term, w1: c.w1, w2: c.w2, first: true, last: true }]).forEach(function (pt) {
    if (pt.term === t) { var v = {}; for (var k in c) v[k] = c[k]; v.w1 = pt.w1; v.w2 = pt.w2; v.sFirst = pt.first; v.sLast = pt.last; v.off = off; out.push(v); }
    off += pt.w2 - pt.w1 + 1; }); });
  return out;
}
function apBlocks(p, mode) {
  var out = []; mode = mode || apMode;
  (p.exploreTerm && p.allTerms.indexOf(p.exploreTerm) < 0 ? [p.exploreTerm] : []).concat(p.allTerms).forEach(function (t) {
    (mode === 'term' ? [[1, t.weeks]] : [[1, Math.min(5, t.weeks)], [6, t.weeks]]).forEach(function (r) {
      if (r[0] > r[1]) return;
      function ov(a, b) { return a <= r[1] && b >= r[0]; }
      var b = { t: t, w1: r[0], w2: r[1], term: mode === 'term', key: t.k + '|' + r[0] + (mode === 'term' ? 'T' : ''),
        cyc: cycViews(p, t).filter(function (c) { return ov(c.w1, c.w2); }),
        acts: p.actions.filter(function (x) { return !x.band && x.term === t && ov(x.w1, x.w2); }),
        mt: p.meetings.filter(function (m) { return m.term === t && ov(m.w, m.w); }),
        wk: p.walks.filter(function (w) { return w.term === t && ov(w.w, w.w); }),
        ev: p.events.filter(function (e) { return e.term === t && ov(e.w1, e.w2); }) };
      if (b.cyc.length || b.acts.length || b.mt.length || b.wk.length) out.push(b);
    });
  });
  return out;
}
function apLabel(b) { return P.termLabel(b.t.k) + (b.term ? ' (Weeks 1–' + b.w2 + ')' : ', Weeks ' + b.w1 + '–' + b.w2); }
function apDates(b) { return dfmt(P.wkDate(b.t, b.w1)) + ' – ' + dfmt(new Date(P.wkDate(b.t, b.w2).getTime() + 4 * 864e5)); }
function apStage(b, p) {
  var S = [];
  if (b.acts.some(function (x) { return x.st === 'Explore'; })) S.push('Explore');
  if (b.t === p.prepTerm && b.w2 > (b.t === p.exploreTerm ? p.exploreW : 0)) S.push('Prepare');
  if (b.cyc.length || b.acts.some(function (x) { return x.st === 'Deliver' && !/^L\d/.test(x.id); })) S.push('Deliver');
  if (b.t === p.sustainTerm) S.push('Sustain');
  if (!S.length) S.push(b.t === p.prepTerm ? 'Prepare' : 'Deliver');
  return S.length > 1 ? S.slice(0, -1).join(', ') + ' and ' + S[S.length - 1] : S[0];
}
function apData(p, b, a) {
  var D = { kicker: '5-week action plan · ' + apStage(b, p), title: p.F.map(function (f) { return f.t; }).join(' + '), sub: apLabel(b) + ' · ' + apDates(b) + (a.school ? ' · ' + a.school : '') + ' · led by ' + p.lead, rows: [], walkWord: p.walkWord };
  D.focus = b.cyc.map(function (c) { return { id: c.id, when: 'Wks ' + c.w1 + '–' + c.w2, n: c.n + (c.status === 'done' ? ' (done)' : ''), s: c.s, lf: c.lf.map(function (l, i) { return 'LF' + (i + 1) + ' ' + l; }) }; });
  var reg = a.support === 'yes', WW = p.walkWord, stage = apStage(b, p);
  function uniq(l) { return l.filter(function (v, i) { return v && l.indexOf(v) === i; }); }
  for (var w = b.w1; w <= b.w2; w++) {
    var on = [], L = [], R = [], T = [], O = [], E = [];
    var live = b.cyc.filter(function (c) { return c.w1 <= w && c.w2 >= w; });
    b.cyc.forEach(function (c) {
      if (c.sFirst && c.w1 === w) { on.push([c.id + ' starts: ', c.n]); T.push('Learn and rehearse the ' + c.id + ' steps, then start using them.'); O.push('Every teacher has started ' + c.id + ' (' + c.n + ').'); }
      else if (w === b.w1 && (c.w1 < w || !c.sFirst)) on.push(['', c.id + ' continues (Week ' + (c.off + w - c.w1 + 1) + ' of ' + c.weeks + ')']);
      if (c.sLast && c.w2 === w && c.weeks > 1) { on.push(['', c.id + ' ends']); O.push(c.id + ' look-fors seen in most classes; decide to embed and move on, or revisit.'); }
      if (p.coach !== 'none' && c.sFirst && c.weeks >= 3 && c.w1 + 1 === w) { on.push(['', p.coach === 'opt' ? 'Optional coaching opens for ' + c.id : 'Coaching cycle for ' + c.id]); T.push(p.coach === 'opt' ? 'Ask for coaching if the steps feel hard.' : 'Take part in a coaching cycle on ' + c.id + '.'); }
    });
    live.forEach(function (c) { if (!(c.sFirst && c.w1 === w)) { T.push('Use the ' + c.id + ' steps in every lesson.'); if (!(c.sLast && c.w2 === w)) O.push(c.id + ' steps used daily in every class.'); } });
    b.mt.forEach(function (m) {
      if (m.w !== w) return;
      on.push([m.label, (m.launch.length ? ': launch ' + m.launch.map(function (c) { return c.id; }).join(', ') : '') + (m.review.length ? (m.launch.length ? ', ' : ': ') + 'review ' + m.review.map(function (c) { return c.id; }).join(', ') : '')]);
      T.push('Attend ' + m.label + (m.review.length ? '; bring what worked and what was hard' : '') + '.');
      R.push(reg ? 'Co-facilitate ' + m.label + ': model the practice and lead rehearsal.' : 'Optional: help plan ' + m.label + '.');
      if (m.launch.length) O.push('Staff can model the ' + m.launch.map(function (c) { return c.id; }).join(', ') + ' steps after ' + m.label + '.');
      E.push(m.label + ' notes and attendance');
    });
    b.wk.forEach(function (x) {
      if (x.w !== w) return; var base = x.cyc === 'Baseline';
      on.push([(base ? 'Baseline ' : x.cyc + ' ') + WW, '']);
      if (p.mode !== 'check') T.push('Teach as normal during the ' + WW + '.');
      R.push(reg ? (base ? 'Co-run the baseline ' + WW + ' and calibrate the look-fors.' : 'Co-run the ' + WW + ' and help read the data.') : 'Optional: join the ' + WW + ' to calibrate.');
      O.push(base ? 'Baseline recorded for every year level.' : x.cyc + ': at least 80% of look-fors seen.');
      E.push(base ? 'Baseline ' + WW + ' data' : x.cyc + ' ' + WW + ' fidelity: ___%');
    });
    b.ev.forEach(function (e) { if (Math.max(e.w1, b.w1) === w) on.push(['Key date: ', e.t]); });
    var acts = b.acts.filter(function (x) { return Math.max(x.w1, b.w1) === w; }), who = {};
    acts.forEach(function (x, i) { (who[x.who] = who[x.who] || []).push(i + 1); });
    Object.keys(who).forEach(function (k) { L.push(k + ' (action' + (who[k].length > 1 ? 's ' : ' ') + who[k].join(', ') + ').'); });
    if (!acts.length && live.length) L.push(p.lead + ': drop in, encourage and fix barriers.');
    var xacts = acts.filter(function (x) { return x.st === 'Explore'; });
    if (xacts.length) {
      var XP = p.explore || {};
      xacts.forEach(function (x) { var t = x.tx;
        if (/^Form the implementation team/.test(t)) O.push('Implementation team formed' + (XP.team ? ': ' + XP.team : '') + '.');
        else if (/define the need/.test(t)) { O.push('Need defined from school data and a goal for students agreed' + (XP.goal ? ' (' + XP.goal + ')' : '') + '.'); E.push('Data used to define the need'); R.push(reg ? 'Help read the school\'s data and frame the need.' : 'Optional: help read the data.'); }
        else if (/Check the evidence/.test(t)) { O.push('Evidence for the approach checked and summarised for staff.'); R.push(reg ? 'Share the evidence base and examples from other schools.' : 'Optional: share the evidence base.'); }
        else if (/readiness/.test(t)) { O.push('Readiness checklist completed; barriers and enablers listed.'); T.push('Share your views when staff are consulted on the need and readiness.'); E.push('Readiness checklist (' + p.exploreReady + ' of ' + P.EXPLORE_READY.length + ' met)'); }
        else if (/^Decide/.test(t)) { O.push('Decision recorded: ' + (XP.decision ? XDN[XP.decision].toLowerCase() : 'go, go with conditions or not yet') + '.'); E.push('Explore decision and conditions'); }
      });
      if (!T.length) T.push('No change to practice yet.');
    }
    if (acts.some(function (x) { return x.st === 'Prepare'; })) { if (!T.length) T.push('No change to practice yet; read the plan when it is shared.'); O.push(acts.some(function (x) { return /book/i.test(x.tx); }) ? 'Meetings, ' + WW + 's and CRT cover booked.' : 'Plan and resources ready.'); }
    if (!R.length) R.push(live.length ? (reg ? 'Check in with the lead on progress and barriers.' : 'Optional: check in with the lead.') : '–');
    if (!T.length) T.push(live.length ? '' : '–');
    if (w === b.w2) O.push('End of these weeks: review actions; carry any not done forward.');
    D.rows.push({ w: w, date: 'w/c ' + dfmt(P.wkDate(b.t, w)), on: on, acts: acts.map(function (x) { return { tx: x.tx, span: x.w2 > x.w1 ? '(Weeks ' + x.w1 + '–' + x.w2 + ')' : '', done: !!x.done }; }),
      roles: [['School leaders', uniq(L)], ['Regional support', uniq(R)], ['Teachers', uniq(T)]], out: uniq(O), ev: uniq(E) });
  }
  return D;
}
/* minimal zip writer (stored, no compression) for the .docx */
var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zip(files) {
  var enc = new TextEncoder(), parts = [], cen = [], off = 0;
  function h16(v) { return [v & 255, (v >>> 8) & 255]; } function h32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
  files.forEach(function (f) {
    var name = enc.encode(f[0]), data = enc.encode(f[1]), c = crc32(data);
    var loc = [].concat(h32(0x04034b50), h16(20), h16(0x0800), h16(0), h16(0), h16(0x21), h32(c), h32(data.length), h32(data.length), h16(name.length), h16(0));
    parts.push(new Uint8Array(loc), name, data);
    cen.push(new Uint8Array([].concat(h32(0x02014b50), h16(20), h16(20), h16(0x0800), h16(0), h16(0), h16(0x21), h32(c), h32(data.length), h32(data.length), h16(name.length), h16(0), h16(0), h16(0), h16(0), h32(0), h32(off))), name);
    off += loc.length + name.length + data.length;
  });
  var cs = cen.reduce(function (s, x) { return s + x.length; }, 0);
  return new Blob(parts.concat(cen).concat([new Uint8Array([].concat(h32(0x06054b50), h16(0), h16(0), h16(files.length), h16(files.length), h32(cs), h32(off), h16(0)))]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
/* ---------- action plans in the Partnership Plan format (5-week or term-long) ---------- */
function ppTerm(t) { var m = String(t.k).match(/(\d{4})\s*T(\d)/); return m ? 'Term ' + m[2] + ', ' + m[1] : P.termLabel(t.k); }
var PP_PROMPT = {
  puzzle: 'What does the school\'s data show? Add the need in Explore, or evidence points in Why and Theory of Action.',
  fiso: 'Add the FISO 2.0 dimension(s) and elements this work addresses.',
  aip: 'List and describe the AIP Goals being addressed through this action plan. This should articulate how the team will address the dual elements of learning and wellbeing.',
  roles: ['What are the specific actions that the school leaders will take?', 'What are the specific actions that regional support people will take, such as SEILs, EILs?', 'What are the specific actions that teachers and others will take?'],
  out: ['What will we see that will be different by the end of the first monitoring period?', 'What will Leaders be doing differently?', 'What will the teachers be doing differently?', 'What will the learners be doing differently?', 'Will there be any data we will collect and use to show changes in practice, and which will illustrate the impact of this work on student achievement?'],
  ev: ['What was the impact of the actions/activity?', 'What were the enablers or barriers to the success of this work?'],
  tl: [['FF0000', 'The implementation has been stopped or stalled'], ['E6A100', 'Implementation has been slightly slower or less successful than planned'], ['00B050', 'Implementation has been as planned']]
};
/* everything a Partnership Plan page needs, for both the Word file and the print view */
function ppModel(p, b, a) {
  var D = apData(p, b, a), X = p.explore || {}, st = apStage(b, p);
  var M = { title: 'Partnership Plan for ' + (a.school || '________________'), sub: ppTerm(b.t) + (b.term ? '' : ' · Weeks ' + b.w1 + '–' + b.w2) + ' · ' + apDates(b) + ' · ' + st + (st.indexOf(' and ') > 0 ? ' stages' : ' stage'), rows: D.rows };
  M.puzzle = (X.need ? [X.need] : []).concat(p.F.reduce(function (s, f) { return s.concat(f.ev || []); }, []));
  M.focus = p.F.map(function (f) { return f.t; }).join(' + ');
  M.cyc = D.focus;
  M.stageNote = !D.focus.length ? (/Explore/.test(st) ? 'Explore: form the team, define the need and goal from the school\'s data, check the evidence and readiness, then decide.' : '') + (/Prepare/.test(st) ? (/Explore/.test(st) ? ' ' : '') + 'Prepare: confirm the plan, book meetings, walks and CRT cover, prepare resources and collect the baseline.' : '') + (/Sustain/.test(st) ? 'Sustain: embed the practices in planning, induction and regular ' + p.walkWord + 's.' : '') : '';
  M.vtlm = p.F.filter(function (f) { return P.BYID[f.id] && P.BYID[f.id].vtlm; }).map(function (f) { return P.vtlmText(P.BYID[f.id]); }).join('; ');
  M.aip = [].concat(a.kis ? [['KIS: ', a.kis]] : []).concat(X.goal ? [['Goal for students: ', X.goal]] : []);
  M.toa = p.F.map(function (f) { return { t: p.F.length > 1 ? f.t : '', l: [['If we (as leaders)… ', f.toa[0]], ['then teachers will… ', String(f.toa[1]).replace(/^teachers will\s*/i, '')], ['so that students… ', String(f.toa[2]).replace(/^students will\s*/i, 'will ')]] }; });
  return M;
}
function ppPage(p, b, a) {
  var M = ppModel(p, b, a), pr = function (t) { return '<span class="ppq">' + esc(t) + '</span>'; };
  var h = '<div class="appg pp"><table class="pptop"><tr><td colspan="2" class="ppband">' + esc(M.title) + '</td></tr><tr><td colspan="2" class="ppband sub">' + esc(M.sub) + '</td></tr>' +
    '<tr><th>Puzzle of Practice/ Diagnosis/ Data Analysis</th><td>' + (M.puzzle.length ? '<ul>' + M.puzzle.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : pr(PP_PROMPT.puzzle)) + '</td></tr>' +
    '<tr><th>Focus &amp; FISO Elements:</th><td><p><b><i>Focus:</i></b> ' + esc(M.focus) + '</p>' + M.cyc.map(function (c) { return '<p><b>' + esc(c.id) + ' ' + esc(c.n) + '</b> (' + c.when + '): ' + esc(c.s) + ' <span class="ppm">Look-fors: ' + c.lf.map(esc).join('; ') + '</span></p>'; }).join('') + (M.stageNote ? '<p>' + esc(M.stageNote) + '</p>' : '') +
      (M.vtlm ? '<p><b>VTLM 2.0:</b> ' + esc(M.vtlm) + '</p>' : '') + '<p><b>FISO 2.0:</b> ' + pr(PP_PROMPT.fiso) + '</p></td></tr>' +
    '<tr><th>AIP Goals</th><td>' + (M.aip.length ? M.aip.map(function (x) { return '<p><b>' + esc(x[0]) + '</b>' + esc(x[1]) + '</p>'; }).join('') : pr(PP_PROMPT.aip)) + '</td></tr>' +
    '<tr><td colspan="2"><b>Theory of Action:</b> ' + M.toa.map(function (T) { return (T.t ? '<b>' + esc(T.t) + ':</b> ' : '') + T.l.map(function (x) { return '<span class="ppl">' + esc(x[0]) + '</span>' + esc(x[1]) + ' '; }).join(''); }).join('<br>') + '</td></tr></table>';
  h += '<table class="ppwk"><thead><tr><th class="w">Week</th><th class="a">Actions or Activities to Implement</th><th class="r"><b>School Leaders Roles:</b> ' + pr(PP_PROMPT.roles[0]) + '<br><b>Regional Support Role:</b> ' + pr(PP_PROMPT.roles[1]) + '<br><b>Teacher\'s Role:</b> ' + pr(PP_PROMPT.roles[2]) + '</th>' +
    '<th class="o">Outcomes &amp; Success indicators/ Measures/ Artefacts: ' + pr(PP_PROMPT.out.join(' ')) + '</th><th class="t">Implementation traffic light reflection' + PP_PROMPT.tl.map(function (x) { return '<span class="pptl" style="color:#' + x[0] + '">&#9679; ' + esc(x[1]) + '</span>'; }).join('') + '<span class="ppq">+ comment</span></th>' +
    '<th class="e">The evidence of impact or change (This is to be completed as the key actions are implemented) ' + pr(PP_PROMPT.ev.join(' ')) + '</th></tr></thead><tbody>';
  M.rows.forEach(function (W) {
    var act = W.on.map(function (o) { return '<div class="apon">' + (o[0] ? '<b>' + esc(o[0]) + '</b>' : '') + esc(o[1]) + '</div>'; }).join('') +
      (W.acts.length ? '<ol>' + W.acts.map(function (x) { return '<li>' + (x.done ? '&#10003; ' : '') + esc(x.tx) + (x.span ? ' <span class="apspan">' + x.span + '</span>' : '') + '</li>'; }).join('') + '</ol>' : '');
    var R = ['School Leaders Roles:', 'Regional Support Role:', 'Teacher\'s Role:'];
    h += '<tr><td class="w"><b>Week ' + W.w + '</b><br><span>' + W.date + '</span></td><td>' + act + '</td><td>' + W.roles.map(function (r, i) { return '<div class="aprole"><b>' + R[i] + '</b> ' + (r[1].filter(function (v) { return v && v !== '–'; }).map(esc).join(' ') || '') + '</div>'; }).join('') + '</td>' +
      '<td><b>Outcomes:</b>' + (W.out.length ? '<ul>' + W.out.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ul>' : '<br>') + '<b>Success indicators/ Measures/ Artefacts:</b>' + (W.ev.length ? '<ul>' + W.ev.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' : '') + '</td>' +
      '<td></td><td class="ev"><b>Impact:</b><div class="sp"></div><b>Enablers:</b><div class="sp"></div><b>Barriers:</b></td></tr>';
  });
  h += '</tbody></table><table class="ppfoot"><tr><td><b>Overall Impact:</b> ' + pr('To what extent did we achieve what we expected and why?') + '<div class="sp"></div></td></tr><tr><td><b>Next Steps:</b> ' + pr('What should we focus on in the next phase?') + '<div class="sp"></div><b>What resources would be critical to progressing this work?</b><div class="sp"></div><b>What actions cannot yet be undertaken due to lack of resources?</b><div class="sp"></div></td></tr></table></div>';
  return h;
}
function apDocx(p, bl, a) {
  var CY = '00B9E8', BL = '044B93', LN = '000000';
  function x(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function r(t, o) { o = o || {}; return '<w:r><w:rPr>' + (o.b ? '<w:b/>' : '') + (o.i ? '<w:i/>' : '') + (o.color ? '<w:color w:val="' + o.color + '"/>' : '') + '<w:sz w:val="' + (o.sz || 18) + '"/></w:rPr><w:t xml:space="preserve">' + x(t) + '</w:t></w:r>'; }
  function q(t) { return r(t, { i: true, color: BL, sz: 15 }); }
  function br() { return '<w:r><w:br/></w:r>'; }
  function para(runs, o) { o = o || {}; return '<w:p><w:pPr><w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after === undefined ? 40 : o.after) + '"/>' + (o.ind ? '<w:ind w:left="240" w:hanging="200"/>' : '') + (o.center ? '<w:jc w:val="center"/>' : '') + '</w:pPr>' + runs + '</w:p>'; }
  function tc(w, content, o) { o = o || {}; return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (o.span ? '<w:gridSpan w:val="' + o.span + '"/>' : '') + '<w:tcBorders>' + ['top', 'left', 'bottom', 'right'].map(function (k) { return '<w:' + k + ' w:val="single" w:sz="4" w:space="0" w:color="' + LN + '"/>'; }).join('') + '</w:tcBorders>' + (o.fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.fill + '"/>' : '') + '<w:tcMar><w:top w:w="50" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tcMar></w:tcPr>' + (content || para('')) + '</w:tc>'; }
  function tbl(ws, rows) { return '<w:tbl><w:tblPr><w:tblW w:w="' + ws.reduce(function (s, v) { return s + v; }, 0) + '" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (k) { return '<w:' + k + ' w:val="single" w:sz="4" w:space="0" w:color="' + LN + '"/>'; }).join('') + '</w:tblBorders></w:tblPr><w:tblGrid>' + ws.map(function (v) { return '<w:gridCol w:w="' + v + '"/>'; }).join('') + '</w:tblGrid>' + rows + '</w:tbl>'; }
  function tr(cells, o) { o = o || {}; return '<w:tr><w:trPr>' + (o.head ? '<w:tblHeader/>' : '') + '<w:cantSplit/>' + (o.h ? '<w:trHeight w:val="' + o.h + '"/>' : '') + '</w:trPr>' + cells + '</w:tr>'; }
  var TW = [2572, 18414], WW = [1271, 3544, 6804, 3544, 1559, 4264], FULL = 20986, body = '';
  bl.forEach(function (b, bi) {
    var M = ppModel(p, b, a);
    if (bi) body += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    var top = tr(tc(FULL, para(r(M.title, { b: true, color: 'FFFFFF', sz: 22 }), { after: 0, center: true }), { span: 2, fill: CY })) +
      tr(tc(FULL, para(r(M.sub, { b: true, color: 'FFFFFF', sz: 20 }), { after: 0, center: true }), { span: 2, fill: CY })) +
      tr(tc(TW[0], para(r('Puzzle of Practice/ Diagnosis/ Data Analysis', { b: true }))) + tc(TW[1], M.puzzle.length ? M.puzzle.map(function (t) { return para(r('• ' + t), { ind: true, after: 20 }); }).join('') : para(q(PP_PROMPT.puzzle))), { h: 700 }) +
      tr(tc(TW[0], para(r('Focus & FISO Elements:', { b: true }))) + tc(TW[1], para(r('Focus: ', { b: true, i: true }) + r(M.focus)) +
        M.cyc.map(function (c) { return para(r(c.id + ' ' + c.n, { b: true }) + r(' (' + c.when + '): ' + c.s + ' ') + r('Look-fors: ' + c.lf.join('; '), { color: '444444' }), { after: 30 }); }).join('') +
        (M.stageNote ? para(r(M.stageNote)) : '') + (M.vtlm ? para(r('VTLM 2.0: ', { b: true }) + r(M.vtlm)) : '') + para(r('FISO 2.0: ', { b: true }) + q(PP_PROMPT.fiso)))) +
      tr(tc(TW[0], para(r('AIP Goals', { b: true }))) + tc(TW[1], M.aip.length ? M.aip.map(function (x2) { return para(r(x2[0], { b: true }) + r(x2[1])); }).join('') : para(q(PP_PROMPT.aip))), { h: 600 }) +
      tr(tc(FULL, M.toa.map(function (T, i) { return para((i ? '' : r('Theory of Action: ', { b: true })) + (T.t ? r(T.t + ': ', { b: true }) : '') + T.l.map(function (l) { return r(l[0], { color: BL }) + r(l[1] + ' '); }).join(''), { after: 30 }); }).join(''), { span: 2 }), { h: 700 });
    body += tbl(TW, top);
    var head = tr(tc(WW[0], para(r('Week', { b: true }))) + tc(WW[1], para(r('Actions or Activities to Implement', { b: true }))) +
      tc(WW[2], para(r('School Leaders Roles:', { b: true })) + para(q(PP_PROMPT.roles[0])) + para(r('Regional Support Role:', { b: true })) + para(q(PP_PROMPT.roles[1])) + para(r('Teacher\'s Role:', { b: true })) + para(q(PP_PROMPT.roles[2]))) +
      tc(WW[3], para(r('Outcomes & Success indicators/Measures/Artefacts:', { b: true })) + PP_PROMPT.out.map(function (t) { return para(q(t), { after: 20 }); }).join('')) +
      tc(WW[4], para(r('Implementation traffic light reflection', { b: true })) + PP_PROMPT.tl.map(function (t) { return para(r('● ', { color: t[0], sz: 18 }) + r(t[1], { color: t[0], sz: 14 }), { after: 30 }); }).join('') + para(q('+ comment'))) +
      tc(WW[5], para(r('The evidence of impact or change (This is to be completed as the key actions are implemented)', { b: true })) + PP_PROMPT.ev.map(function (t) { return para(q(t), { after: 20 }); }).join('')), { head: true });
    var rows = '';
    M.rows.forEach(function (W) {
      var act = W.on.map(function (o) { return para((o[0] ? r(o[0], { b: true, sz: 16 }) : '') + (o[1] ? r(o[1], { sz: 16 }) : ''), { after: 10 }); }).join('') +
        W.acts.map(function (ac, i) { return para(r((i + 1) + '. ' + (ac.done ? '✓ ' : '') + ac.tx, { sz: 16 }) + (ac.span ? r(' ' + ac.span, { color: '555555', sz: 16 }) : ''), { after: 10, ind: true }); }).join('');
      var RL = ['School Leaders Roles:', 'Regional Support Role:', 'Teacher\'s Role:'];
      var roles = W.roles.map(function (rl, i) { var t = rl[1].filter(function (v) { return v && v !== '–'; }).join(' '); return para(r(RL[i] + ' ', { b: true, sz: 16 }) + r(t, { sz: 16 }), { after: 60 }); }).join('');
      var out = para(r('Outcomes:', { b: true, sz: 16 }), { after: 10 }) + W.out.map(function (o) { return para(r('• ' + o, { sz: 16 }), { after: 10, ind: true }); }).join('') +
        para(r('Success indicators/Measures/Artefacts:', { b: true, sz: 16 }), { before: 60, after: 10 }) + W.ev.map(function (e) { return para(r('☐ ' + e, { sz: 16 }), { after: 10, ind: true }); }).join('');
      var ev = para(r('Impact:', { b: true, sz: 16 }), { after: 300 }) + para(r('Enablers:', { b: true, sz: 16 }), { after: 300 }) + para(r('Barriers:', { b: true, sz: 16 }), { after: 200 });
      rows += tr(tc(WW[0], para(r('Week ' + W.w, { b: true, sz: 16 }) + br() + r(W.date, { color: '555555', sz: 15 }), { after: 0 })) + tc(WW[1], act || para('')) + tc(WW[2], roles) + tc(WW[3], out) + tc(WW[4], para('')) + tc(WW[5], ev), { h: 1500 });
    });
    body += tbl(WW, head + rows);
    body += tbl([FULL], tr(tc(FULL, para(r('Overall Impact:  ', { b: true }) + q('To what extent did we achieve what we expected and why?'), { after: 500 }))) +
      tr(tc(FULL, para(r('Next Steps:  ', { b: true }) + q('What should we focus on in the next phase?'), { after: 500 }) + para(r('What resources would be critical to progressing this work?', { b: true }), { after: 500 }) + para(r('What actions cannot yet be undertaken due to lack of resources?', { b: true }), { after: 500 }))));
  });
  var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body +
    '<w:sectPr><w:pgSz w:w="23811" w:h="16838" w:orient="landscape" w:code="8"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>';
  var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:sz w:val="18"/><w:lang w:val="en-AU"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="40" w:line="252" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>';
  return zip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['word/document.xml', doc], ['word/styles.xml', styles]]);
}
function apCss() {
  return '.ap{font-family:Arial,sans-serif;color:#000;font-size:9pt;line-height:1.3}.pp table{width:100%;border-collapse:collapse;margin:0}.pp td,.pp th{border:1px solid #000;padding:3pt 5pt;vertical-align:top;text-align:left;font-weight:normal}' +
    '.pp .ppband{background:#00B9E8;color:#fff;font-weight:bold;text-align:center;font-size:11pt}.pp .ppband.sub{font-size:10pt}.pptop th{width:12.3%;font-weight:bold}.pp p{margin:0 0 3pt}.pp ul,.pp ol{margin:1pt 0 3pt;padding-left:12pt}.pp li{margin-bottom:1pt}' +
    '.ppq{color:#044B93;font-style:italic;font-size:8pt}.ppl{color:#044B93}.ppm{color:#444}.pptl{display:block;font-size:7.5pt;font-weight:normal;margin-top:3pt}' +
    '.ppwk thead th{font-weight:bold;font-size:8.5pt}.ppwk th.w{width:6%}.ppwk th.a{width:17%}.ppwk th.r{width:32%}.ppwk th.o{width:17%}.ppwk th.t{width:7.5%}.ppwk th.e{width:20.5%}.ppwk thead th .ppq{font-weight:normal}' +
    '.ppwk td{font-size:8pt;height:60pt}.ppwk td.w span,.apspan{color:#555;font-size:7.5pt}.aprole{margin-bottom:4pt}.apon{margin-bottom:1pt}.ppwk tr{break-inside:avoid}.ppwk thead{display:table-header-group}.pp .sp{height:22pt}';
}
function apChosen(p) { var bl = apBlocks(p); return apSel === 'all' ? bl : bl.filter(function (b) { return b.key === apSel; }); }
function apFile(bl) { var term = bl[0] && bl[0].term; return fname('').replace(/ Tracker$/, '') + ' – Partnership Plan' + (bl.length === 1 ? ' – ' + bl[0].t.k + (term ? '' : ' Wks ' + bl[0].w1 + '-' + bl[0].w2) : (term ? 's by term' : 's (5-week)')); }
function apWord() {
  var a = answers(), p = P.plan(a); if (!p) return; var bl = apChosen(p); if (!bl.length) return;
  try { dl(apDocx(p, bl, a), apFile(bl) + '.docx'); toast(bl.length + ' Partnership Plan' + (bl.length > 1 ? 's' : '') + ' downloaded as a Word file (A3 landscape, like the template).'); }
  catch (e) { toast('Could not build the Word file: ' + e.message); }
}
function apPrint() {
  var a = answers(), p = P.plan(a); if (!p) return; var bl = apChosen(p); if (!bl.length) return;
  $('#apprint').innerHTML = '<style>' + apCss() + '</style><div class="ap">' + bl.map(function (b) { return ppPage(p, b, a); }).join('') + '</div>';
  document.body.classList.add('ap-print'); setTimeout(function () { window.print(); }, 50);
}
window.addEventListener('afterprint', function () { document.body.classList.remove('ap-print'); });
function renderAp(p) {
  var box = $('#apBox'); $('#dlA').setAttribute('aria-expanded', apOpen);
  if (!apOpen || !p) { box.classList.add('hide'); box.innerHTML = ''; return; }
  var bl = apBlocks(p), tp = todayPos(), now = gw(tp.t, tp.w);
  if (!apSel || (apSel !== 'all' && !bl.some(function (b) { return b.key === apSel; }))) { var nx = bl.filter(function (b) { return gw(b.t, b.w2) >= now; })[0] || bl[0]; apSel = nx ? nx.key : 'all'; }
  box.classList.remove('hide');
  box.innerHTML = '<div class="rvhead"><b>Action plans (Partnership Plan)</b><span class="hint" style="margin:0">In the Partnership Plan format: puzzle of practice, focus and FISO elements, AIP goals and Theory of Action, then for each week the actions, the roles of school leaders, regional support and teachers, outcomes and success indicators, a traffic light reflection and the evidence of impact.</span></div>' +
    '<div class="aprow"><span class="adjl">Each plan covers</span><div class="seg" role="group" aria-label="Plan length"><button type="button" data-apm="5" aria-pressed="' + (apMode === '5') + '">5 weeks</button><button type="button" data-apm="term" aria-pressed="' + (apMode === 'term') + '">A whole term</button></div></div>' +
    '<div class="aplist" role="radiogroup" aria-label="Which weeks">' + bl.map(function (b) {
      var past = gw(b.t, b.w2) < now, live = !past && gw(b.t, b.w1) <= now;
      return '<label class="apopt' + (past ? ' past' : '') + '"><input type="radio" name="apPick" value="' + esc(b.key) + '"' + (apSel === b.key ? ' checked' : '') + '><span><b>' + esc(apLabel(b)) + '</b><small>' + apStage(b, p) + ' · ' + (b.cyc.length ? b.cyc.map(function (c) { return c.id; }).join(', ') + ' · ' : '') + b.acts.length + ' actions' + (live ? ' · now' : past ? ' · finished' : '') + '</small></span></label>';
    }).join('') + '<label class="apopt all"><input type="radio" name="apPick" value="all"' + (apSel === 'all' ? ' checked' : '') + '><span><b>All ' + bl.length + ' plans</b><small>One after another, in one file</small></span></label></div>' +
    '<div class="row"><button type="button" class="btn" id="apWord">Download Word file</button><button type="button" class="btn ghost" id="apPrint">Print or save as PDF</button></div>' +
    '<div class="hint">Plans follow your timeline, so moved items, edits and review changes are included. Actions spanning several weeks are listed in the first week they appear.</div>';
  $$('input[name="apPick"]').forEach(function (r) { r.onchange = function () { apSel = r.value; }; });
  $$('[data-apm]').forEach(function (b) { b.onclick = function () { if (apMode === b.dataset.apm) return; apMode = b.dataset.apm; try { localStorage.setItem('implApMode', apMode); } catch (e) {} apSel = null; renderAp(lastP); }; });
  $('#apWord').onclick = apWord; $('#apPrint').onclick = apPrint;
}
$('#dlA').onclick = function () { apOpen = !apOpen; renderAp(lastP); if (apOpen) $('#apBox').scrollIntoView({ block: 'start', behavior: 'smooth' }); };

/* ---------- full plan: a printable A4 report ---------- */
function fpDate(t, w) { return dfmt(P.wkDate(t, w)); }
function fpTerm(t) { return P.termLabel(t.k); }
function fpGrid(p) {
  return p.allTerms.map(function (t) {
    var W = t.weeks, head = '', i;
    for (i = 1; i <= W; i++) head += '<th>' + i + '</th>';
    function row(label, items) {
      var cells = '', w = 1;
      items.sort(function (x, y) { return x.w1 - y.w1; });
      items.forEach(function (it) {
        if (it.w1 < w) return;
        while (w < it.w1) { cells += '<td></td>'; w++; }
        var sp = Math.min(it.w2, W) - it.w1 + 1;
        cells += '<td colspan="' + sp + '"><span class="fpbar ' + it.cls + '">' + esc(it.t) + '</span></td>'; w += sp;
      });
      while (w <= W) { cells += '<td></td>'; w++; }
      return '<tr><th class="fplane">' + label + '</th>' + cells + '</tr>';
    }
    var cyc = cycViews(p, t).map(function (c) { return { w1: c.w1, w2: c.w2, t: c.id + ' ' + (c.sFirst ? c.n : c.n + ' (continues)'), cls: c.status === 'done' ? 'fpc done' : 'fpc' }; });
    if (t === p.prepTerm) cyc.push({ w1: Math.max(1, W - 2), w2: W, t: 'Prepare: plan, resources' + (p.needCurric ? ', curriculum' : ''), cls: 'fpp' });
    if (t === p.exploreTerm && p.exploreW < W - 2) cyc.push({ w1: 1, w2: p.exploreW, t: 'Explore', cls: 'fpx' });
    var mt = p.meetings.filter(function (m) { return m.term === t; }).map(function (m) { return { w1: m.w, w2: m.w, t: 'M' + m.no, cls: 'fpm' }; });
    var wk = p.walks.filter(function (x) { return x.term === t; }).map(function (x) { return { w1: x.w, w2: x.w, t: x.cyc === 'Baseline' ? 'Base' : x.cyc, cls: 'fpw' }; });
    var ev = p.events.filter(function (e) { return e.term === t; }).map(function (e) { return { w1: e.w1, w2: e.w2, t: e.t, cls: 'fpe' }; });
    return '<div class="fpterm"><div class="fpth"><b>' + esc(fpTerm(t)) + '</b>' + (t === p.prepTerm ? ' · Prepare' : '') + '<span>' + dfmt(t.first) + ' – ' + dfmt(t.last) + ' · ' + W + ' weeks' + (t.est ? ' · dates estimated' : '') + '</span></div>' +
      '<table class="fpgrid"><colgroup><col class="fpcl">' + Array(W + 1).join('<col>') + '</colgroup><thead><tr><th class="fplane">Week</th>' + head + '</tr></thead><tbody>' +
      row('Cycles', cyc) + row('Meetings', mt) + row(p.mode === 'check' ? 'Checks' : 'Walks', wk) + (ev.length ? row('Key dates', ev) : '') + '</tbody></table></div>';
  }).join('');
}
function fullPlanHtml() {
  var a = answers(), p = P.plan(a); if (!p) return '';
  var title = p.F.map(function (f) { return f.t; }).join(' + '), lbl = ['If', 'Then', 'As a result'], n = 0;
  function sec(t) { n++; return '<h2 class="fph2"><span>' + n + '</span>' + esc(t) + '</h2>'; }
  var nAct = p.actions.filter(function (x) { return !x.band; }).length, today = new Date();
  var col = state.colours && state.colours.preset !== 'blue' && state.colours.main ? state.colours : null;
  var deep = col ? darken(col.main, 0.06) : '#16202b', sea = col ? darken(col.accent, 0.2) : '#2457d6', foam = col ? mix(col.light, '#ffffff', 0.35) : '#eaf0fd';
  var h = '<div class="fp" style="--deep:' + deep + ';--sea:' + sea + ';--foam:' + foam + '">';
  /* title band */
  h += '<div class="fphead"><div class="fplogo">' + $('#logo').innerHTML.replace(/id="(lg[^"]+)"/, 'id="$1fp"').replace(/url\(#(lg[^)]+)\)/, 'url(#$1fp)') + '</div><div class="fpht">' +
    '<div class="fpk">Implementation plan · AERO staged approach</div><h1>' + esc(title) + '</h1>' +
    '<div class="fpsub">' + (a.school ? esc(a.school) + ' · ' : '') + esc(planSpan(p)) + ' · led by ' + esc(p.lead) + '</div></div></div>';
  h += '<table class="fpmeta"><tr><th>School</th><td>' + esc(a.school || '') + '</td><th>Prepared</th><td>' + today.getDate() + ' ' + MON[today.getMonth()] + ' ' + today.getFullYear() + '</td></tr>' +
    '<tr><th>Delivery</th><td>' + esc(planSpan(p).replace(/^from /, 'From ')) + ' (' + LENL[a.len] + ')</td><th>Cycle length</th><td>' + a.cyc + ' teaching weeks</td></tr>' +
    (a.kis ? '<tr><th>AIP Key Improvement Strategy</th><td colspan="3">' + esc(a.kis) + '</td></tr>' : '') + '</table>';
  h += '<div class="fpstats">' + [[p.cycles.length, 'cycles'], [p.meetings.length, 'meetings'], [p.walks.length, p.mode === 'check' ? 'evidence checks' : 'learning walks'], [nAct, 'actions']].map(function (x) { return '<div><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('') + '</div>';
  /* 1 why */
  h += sec('Why this focus and Theory of Action');
  p.F.forEach(function (f) {
    h += (p.F.length > 1 ? '<h3 class="fph3">' + esc(f.t) + '</h3>' : '') + '<p>' + esc(f.why) + '</p>' + (f.ev && f.ev.length ? '<p class="fpevh"><b>Our evidence</b></p>' + (f.ev && f.ev.length ? '<ul class="fpev">' + f.ev.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') : '') +
      '<table class="fptoa">' + f.toa.map(function (x, i) { return '<tr><th>' + lbl[i] + '</th><td>' + esc(x) + '</td></tr>'; }).join('') + '</table>' +
      (P.BYID[f.id] && P.BYID[f.id].vtlm ? '<table class="fptab fpvt"><thead><tr><th style="width:28%">VTLM 2.0 element of teaching</th><th>Strategies this focus builds</th></tr></thead><tbody>' + P.BYID[f.id].vtlm.map(function (e) { return '<tr><td><b>' + esc(e[0]) + '</b></td><td>' + esc(e[1].join('; ')) + '</td></tr>'; }).join('') + '</tbody></table>' + (P.BYID[f.id].vtlmNote ? '<p class="fpnote">' + esc(P.BYID[f.id].vtlmNote) + '</p>' : '') : '');
  });
  /* explore */
  var X = p.explore || {}, XD = { go: 'Go', cond: 'Go with conditions', no: 'Not yet' };
  h += sec('Explore: need, evidence and readiness') + '<table class="fptab"><tbody>' +
    [['Implementation team', X.team], ['The need (what the data shows)', X.need], ['Goal for students', X.goal], ['Evidence for the approach', X.evidence || 'See Notes and sources.']].map(function (r) { return '<tr><td style="width:28%"><b>' + r[0] + '</b></td><td>' + (r[1] ? esc(r[1]) : '<span class="fpmut">To complete</span>') + '</td></tr>'; }).join('') +
    '<tr><td><b>Readiness</b></td><td>' + P.EXPLORE_READY.map(function (r) { return (X.ready && X.ready[r[0]] ? '&#9745; ' : '&#9744; ') + esc(r[1]); }).join('<br>') + '</td></tr>' +
    '<tr><td><b>Decision</b></td><td>' + (X.decision ? '<b>' + XD[X.decision] + '</b>' + (X.cond ? ': ' + esc(X.cond) : '') : '<span class="fpmut">Not decided yet</span>') + '</td></tr></tbody></table>';
  /* 2 roles */
  h += sec('Roles');
  var rows = [['Principal', 'Leads agreements, protects meeting time, joins ' + p.walkWord + 's and decides at each checkpoint.' + (p.team.some(function (x) { return x.areas.indexOf('ops') >= 0; }) ? '' : ' Organises CRT cover, bookings and school visits.')]]
    .concat(p.team.filter(function (x) { return x.role !== 'Principal' || x.areas.length; }).map(function (x) { return [P.personLabel(x), x.areas.length ? x.areas.map(function (k) { return AREA_SHORT[k]; }).join(', ') : 'Supports the team']; }))
    .concat([['Teachers', 'Use the codified steps for each cycle; take part in meetings and ' + p.walkWord + 's.']])
    .concat(a.support === 'yes' ? [['Regional support', 'Co-runs ' + p.walkWord + 's or meetings and helps read the data.']] : []);
  h += '<table class="fptab"><thead><tr><th style="width:28%">Who</th><th>Responsible for</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</tbody></table>';
  /* 3 timeline */
  h += sec('Timeline') + '<div class="fpkey"><span><i class="fpc"></i>Cycle</span><span><i class="fpx"></i>Explore</span><span><i class="fpp"></i>Prepare</span><span><i class="fpm"></i>Meeting</span><span><i class="fpw"></i>' + (p.mode === 'check' ? 'Evidence check' : 'Learning walk') + '</span>' + (p.events.length ? '<span><i class="fpe"></i>Key date</span>' : '') + '</div>' + fpGrid(p);
  /* 4 cycles */
  h += sec('Cycles, codified steps and look-fors') + '<table class="fptab"><thead><tr><th style="width:7%">Cycle</th><th style="width:17%">When</th><th style="width:44%">Practice and codified steps</th><th>Look-fors</th></tr></thead><tbody>' +
    p.cycles.map(function (c) {
      return '<tr><td><b>' + c.id + '</b>' + (c.status === 'done' ? '<div class="fpmut">Done</div>' : '') + '</td><td>' + esc(c.whenLong) + '<div class="fpmut">from ' + fpDate(c.term, c.w1) + '<br>Launch: ' + esc(c.meeting ? c.meeting.label.replace(' (optional)', '') : 'briefing') + '</div></td><td><b>' + esc(c.n) + '</b>' + (p.F.length > 1 ? ' <span class="fpmut">(' + esc(c.f.t) + ')</span>' : '') + '<div>' + esc(c.s) + '</div></td><td><ol class="fplf">' + c.lf.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ol></td></tr>';
    }).join('') + '</tbody></table>' + (p.leftover.length ? '<p class="fpnote"><b>Next plan:</b> ' + esc(p.leftover.map(function (x) { return x.c.n; }).join('; ')) + '</p>' : '') + (p.skipped && p.skipped.length ? '<p class="fpnote"><b>Skipped at review:</b> ' + esc(p.skipped.map(function (x) { return x.n; }).join('; ')) + '</p>' : '');
  /* 5 meetings and walks */
  h += sec('Meetings and ' + (p.mode === 'check' ? 'evidence checks' : 'learning walks'));
  h += '<table class="fptab"><thead><tr><th style="width:17%">Meeting</th><th style="width:22%">When</th><th>Purpose</th></tr></thead><tbody>' + p.meetings.map(function (m) {
    var pur = [];
    if (m.prep) pur.push('Share the plan and the evidence; agree the first steps.');
    if (m.review.length) pur.push('Review ' + m.review.map(function (c) { return c.id; }).join(', ') + ' using ' + p.walkWord + ' data.');
    if (m.launch.length) pur.push('Launch ' + m.launch.map(function (c) { return c.id + ' ' + c.n; }).join('; ') + ': model and rehearse the steps.');
    if (!pur.length) pur.push('Check in on the current cycle and plan next steps.');
    return '<tr><td><b>' + esc(m.label) + '</b></td><td>' + esc(fpTerm(m.term)) + ', Wk ' + m.w + '<div class="fpmut">week of ' + fpDate(m.term, m.w) + '</div></td><td>' + esc(pur.join(' ')) + '</td></tr>';
  }).join('') + '</tbody></table>';
  h += '<table class="fptab fpwalks"><thead><tr><th style="width:17%">' + (p.mode === 'check' ? 'Check' : 'Learning walk') + '</th><th style="width:22%">When</th><th>Focus</th></tr></thead><tbody>' + p.walks.map(function (x, i) {
    return '<tr><td><b>' + (i + 1) + '</b></td><td>' + esc(fpTerm(x.term)) + ', Wk ' + x.w + '<div class="fpmut">week of ' + fpDate(x.term, x.w) + '</div></td><td>' + (x.cyc === 'Baseline' ? 'Baseline: current practice' : esc(x.cyc) + ' look-fors') + '</td></tr>';
  }).join('') + '</tbody></table>' + (p.mode !== 'check' ? '<p class="fpnote">Learning walks look at the practice, not the person. They record year level only, never class or teacher names.</p>' : '');
  /* 6 measures */
  h += sec('Measures and targets') + '<table class="fptab"><thead><tr><th style="width:34%">Measure</th><th style="width:22%">How measured</th><th style="width:11%">Target</th><th>Baseline</th><th>Mid-point</th><th>End</th></tr></thead><tbody>';
  var meas = []; p.F.forEach(function (f) { f.measures.forEach(function (m) { meas.push(m); }); });
  if (!meas.some(function (m) { return /^Fidelity across look-fors/i.test(m[0]); })) meas.push(['Fidelity across look-fors', p.walkName, 0.8]);
  h += meas.map(function (m) { return '<tr><td>' + esc(m[0]) + '</td><td>' + esc(m[1]) + '</td><td class="fpc1">' + (pct(m[2]) ? esc(pct(m[2])) : '<span class="fpmut">School to set</span>') + '</td><td></td><td></td><td></td></tr>'; }).join('') + '</tbody></table>';
  /* 7 actions */
  h += sec('Actions') + '<table class="fptab fpacts"><thead><tr><th style="width:7%">ID</th><th>Action</th><th style="width:20%">Who</th><th style="width:16%">When</th><th style="width:7%">Done</th></tr></thead><tbody>' + p.actions.map(function (x) {
    if (x.band) return '<tr class="fpband"><td colspan="5">' + esc(x.band) + '</td></tr>';
    return '<tr><td>' + esc(x.id) + '</td><td>' + esc(x.tx) + '</td><td>' + esc(x.who) + '</td><td>' + esc(x.term.k) + ', Wk ' + x.w1 + (x.w2 !== x.w1 ? '–' + x.w2 : '') + '<div class="fpmut">' + fpDate(x.term, x.w1) + '</div></td><td class="fpc1">' + (x.done ? '&#9745;' : '&#9744;') + '</td></tr>';
  }).join('') + '</tbody></table>';
  /* 8 notes and sources */
  var srcs = []; p.F.forEach(function (f) { (f.sources || []).forEach(function (s) { if (srcs.indexOf(s) < 0) srcs.push(s); }); });
  h += sec('Notes and sources') + (p.warnings.length ? '<ul class="fpul">' + p.warnings.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' : '') +
    '<ul class="fpul fpsrc">' + srcs.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' +
    '<p class="fpfoot">Made by the regional workforce to support schools. Generated by the Implementation Planner; the Excel tracker holds the live version of this plan.</p>';
  return h + '</div>';
}
function printFull() {
  closeEditors(); build();
  var box = $('#fullprint'), a = answers();
  box.innerHTML = fullPlanHtml(); if (!box.innerHTML) { toast('Choose a focus first.'); return; }
  $('#fpPageCss').textContent = '@page fp{size:A4;margin:14mm 13mm 16mm;@bottom-left{content:"' + String((a.school ? a.school + ' · ' : '') + (lastP ? lastP.F.map(function (f) { return f.t; }).join(' + ') : '')).replace(/["\\]/g, '') + '";font:8pt Arial,sans-serif;color:#666}@bottom-right{content:"Page " counter(page) " of " counter(pages);font:8pt Arial,sans-serif;color:#666}}';
  document.body.classList.add('fp-print');
  setTimeout(function () { window.print(); }, 50);
}
window.addEventListener('afterprint', function () { document.body.classList.remove('fp-print'); });

/* ---------- share a school-made focus ---------- */
$('#bExport').onclick = function () {
  var f = JSON.parse(JSON.stringify(draft || state.custom || {})); f.t = String(f.t || '').trim();
  if (!f.t) { toast('Give your focus a name first.'); $('#bName').focus(); return; }
  f.cycles = (f.cycles || []).filter(function (x) { return String(x.n).trim(); });
  var file = { app: 'Implementation Planner', kind: 'focus', version: 1, exported: new Date().toISOString().slice(0, 10), from: answers().school || '', focus: f };
  dl(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }), (f.t.replace(/[\\/:*?"<>|]+/g, '').slice(0, 80) || 'focus') + ' – focus.json');
  toast('Focus file downloaded. Another school can open it with "Open a focus file" in Step 2.');
};
$('#importFocus').onchange = function (e) {
  var file = e.target.files[0]; if (!file) return; e.target.value = '';
  var r = new FileReader();
  r.onload = function () {
    try {
      var j = JSON.parse(r.result), f = j && j.kind === 'focus' ? j.focus : (j && j.custom ? j.custom : j);
      if (!f || !String(f.t || '').trim() || !Array.isArray(f.cycles) || !f.cycles.length) throw new Error('bad');
      var clean = { t: String(f.t).slice(0, 120), d: String(f.d || '').slice(0, 300), why: String(f.why || '').slice(0, 1500), band: /^(F|\d+)–\d+$/.test(f.band || '') ? f.band : 'F–12', mode: f.mode === 'check' ? 'check' : 'walk', otr: !!f.otr, curric: !!f.curric,
        cycles: f.cycles.slice(0, 20).map(function (x) { return { n: String(x.n || '').slice(0, 120), s: String(x.s || '').slice(0, 1000), lf: Array.isArray(x.lf) ? x.lf.join('\n') : String(x.lf || '').slice(0, 600) }; }) };
      openBuilder(); draft = clean; paintBuilder();
      toast('Focus opened' + (j.from ? ' from ' + j.from : '') + '. Check it, change anything you like, then Save my focus.' + (state.custom ? ' Saving replaces your current own focus.' : ''));
    } catch (x) { toast('That file is not a focus file from the Implementation Planner.'); }
  };
  r.readAsText(file);
};


/* ---------- Explore (AERO): need, evidence, readiness and decision ---------- */
$('#exReady').innerHTML = P.EXPLORE_READY.map(function (r) { return '<label class="cxl"><input type="checkbox" value="' + r[0] + '"> ' + esc(r[1]) + '</label>'; }).join('');
function ex() { return state.explore = state.explore || { ready: {} }; }
function exSum() {
  var X = state.explore || {}, n = P.EXPLORE_READY.filter(function (r) { return X.ready && X.ready[r[0]]; }).length;
  $('#exploreSum').textContent = (X.decision ? ({ go: 'Decision: go', cond: 'Decision: go with conditions', no: 'Decision: not yet' })[X.decision] + ' · ' : 'Not decided yet · ') + n + ' of ' + P.EXPLORE_READY.length + ' readiness checks';
}
function paintExplore() {
  var X = state.explore || { ready: {} };
  $('#exTeam').value = X.team || ''; $('#exNeed').value = X.need || ''; $('#exGoal').value = X.goal || ''; $('#exEvid').value = X.evidence || ''; $('#exCond').value = X.cond || '';
  $$('#exReady input').forEach(function (i) { i.checked = !!(X.ready && X.ready[i.value]); });
  $$('input[name="exDec"]').forEach(function (i) { i.checked = X.decision === i.value; });
  exSum();
}
[['exTeam', 'team'], ['exNeed', 'need'], ['exGoal', 'goal'], ['exEvid', 'evidence'], ['exCond', 'cond']].forEach(function (x) { $('#' + x[0]).addEventListener('input', function () { ex()[x[1]] = this.value; save(); }); });
$$('#exReady input').forEach(function (i) { i.addEventListener('change', function () { var e = ex(); e.ready = e.ready || {}; e.ready[i.value] = i.checked; exSum(); save(); }); });
$$('input[name="exDec"]').forEach(function (i) { i.addEventListener('change', function () { ex().decision = i.value; exSum(); paintAero(); save(); }); });
function exShort() { var X = state.explore || {}, n = P.EXPLORE_READY.filter(function (r) { return X.ready && X.ready[r[0]]; }).length; return X.decision ? 'Decision: ' + XDN[X.decision].toLowerCase() : (X.need || X.team || n ? n + ' of ' + P.EXPLORE_READY.length + ' readiness checks · not decided' : 'Need, evidence, readiness'); }
/* AERO stage strip: Explore, Prepare, Deliver, Sustain, with the plan's dates */
function aeroHtml(p, here) {
  var X = state.explore || {}, d = function (t, w1, w2) { return t ? P.termLabel(t.k) + (w1 ? ', Wks ' + w1 + (w2 && w2 !== w1 ? '–' + w2 : '') : '') : ''; };
  var S = [['explore', 'Explore', p ? d(p.exploreTerm, 1, p.exploreW) : 'Need, evidence, readiness', X.decision ? XDN[X.decision] : 'To do'],
    ['prepare', 'Prepare', p ? (p.prepTerm ? d(p.prepTerm, Math.max(1, p.prepTerm.weeks - 2), p.prepTerm.weeks) : d(p.terms[0], 1, 2)) : 'Plan, resources, baseline', ''],
    ['deliver', 'Deliver', p ? P.termLabel(p.terms[0].k) + ' to ' + P.termLabel(p.terms[p.terms.length - 1].k) : 'Cycles, meetings, walks', p ? p.cycles.length + ' cycles' : ''],
    ['sustain', 'Sustain', p ? (p.sustainTerm ? P.termLabel(p.sustainTerm.k) : 'After the plan') : 'Embed and review', '']];
  return '<ol class="aerol">' + S.map(function (x, i) { var on = x[0] === here, cls = 'as-' + x[0] + (on ? ' on' : '') + (x[0] === 'explore' && X.decision ? ' ok' : ''); return '<li class="' + cls + '">' + (x[0] === 'explore' && here !== 'explore' ? '<button type="button" data-goexp>' : '<div>') + '<span class="an">' + (i + 1) + '</span><span class="at"><b>' + x[1] + '</b><small>' + esc(x[2]) + '</small>' + (x[3] ? '<em>' + esc(x[3]) + '</em>' : '') + '</span>' + (x[0] === 'explore' && here !== 'explore' ? '</button>' : '</div>') + '</li>'; }).join('') + '</ol>';
}
function paintAero() { var p = null; try { var a = answers(); p = a.focus.length ? P.plan(a) : null; } catch (e) {} $('#aeroX').innerHTML = aeroHtml(p, 'explore'); }
document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-goexp]')) go('tx'); });
/* Explore summary card in Your plan */
function renderExp(p) {
  var X = p.explore || {}, n = p.exploreReady, tot = P.EXPLORE_READY.length, has = X.team || X.need || X.goal || n || X.decision;
  $('#aeroP').innerHTML = aeroHtml(p, '');
  $('#expCard').innerHTML = '<div class="card expc' + (X.decision ? ' dec-' + X.decision : '') + '"><div class="exphd"><span class="expk">AERO stage 1 · ' + esc(P.termLabel(p.exploreTerm.k)) + ', Weeks 1–' + p.exploreW + '</span><b>Explore: need, evidence and readiness</b>' +
    '<span class="expdec">' + (X.decision ? XDN[X.decision] : 'Not decided yet') + '</span><span class="sp"></span><button type="button" class="btn sm" data-goexp>' + (has ? 'Edit Explore' : 'Complete Explore') + '</button></div>' +
    (has ? '<div class="expg"><div><span>The need</span>' + (X.need ? esc(X.need) : '<i>To complete</i>') + '</div><div><span>Goal for students</span>' + (X.goal ? esc(X.goal) : '<i>To complete</i>') + '</div><div><span>Implementation team</span>' + (X.team ? esc(X.team) : '<i>To complete</i>') + '</div>' +
      '<div><span>Readiness</span>' + n + ' of ' + tot + ' checks met' + (n < tot ? ': ' + esc(P.EXPLORE_READY.filter(function (r) { return !(X.ready && X.ready[r[0]]); }).map(function (r) { return r[1].toLowerCase(); }).slice(0, 2).join('; ')) + (tot - n > 2 ? '…' : '') : '') + '</div>' + (X.cond ? '<div class="wide"><span>Conditions</span>' + esc(X.cond) + '</div>' : '') + '</div>'
      : '<p class="hint" style="margin:6px 0 0">Before committing, define the need from the school\'s data, set a goal for students, check the evidence and check the school is ready. It takes a few minutes with the school\'s leaders and goes at the front of every output.</p>') + '</div>';
}

/* ---------- SharePoint / OneDrive folder: automatic backups and saved files ---------- */
var FS = { h: null, last: null, paused: false, busy: false, t: null, saveDl: (function () { try { return localStorage.getItem('implSpDl') !== '0'; } catch (e) { return true; } })(),
  ok: typeof indexedDB !== 'undefined' && (typeof window.showDirectoryPicker === 'function' || (typeof DataTransferItem !== 'undefined' && 'getAsFileSystemHandle' in DataTransferItem.prototype)) };
var BK_DIR = 'Backups', BK_FILE = 'Implementation Planner backup.json';
try { FS.last = +localStorage.getItem('implSpLast') || null; } catch (e) {}
function spKv(op, val) {
  return new Promise(function (res, rej) {
    var r = indexedDB.open('impl-sp', 1);
    r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
    r.onerror = function () { rej(r.error); };
    r.onsuccess = function () { var st = r.result.transaction('kv', op === 'get' ? 'readonly' : 'readwrite').objectStore('kv'), q = op === 'get' ? st.get('root') : op === 'put' ? st.put(val, 'root') : st.delete('root'); q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; };
  });
}
function spClean(s) { return String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 100) || 'Untitled'; }
function spPerm(ask) {
  if (!FS.h) return Promise.resolve(false);
  var o = { mode: 'readwrite' };
  return FS.h.queryPermission(o).then(function (s) { if (s === 'granted') return true; if (!ask) return false; return FS.h.requestPermission(o).then(function (r) { return r === 'granted'; }); }).catch(function () { return false; });
}
function spWrite(parts, name, blob) {
  var d = Promise.resolve(FS.h);
  parts.forEach(function (p) { d = d.then(function (h) { return h.getDirectoryHandle(spClean(p), { create: true }); }); });
  return d.then(function (h) { return h.getFileHandle(spClean(name), { create: true }); }).then(function (fh) { return fh.createWritable().then(function (w) { return w.write(blob).then(function () { return w.close(); }); }); });
}
function spPayload() { return JSON.stringify({ app: 'Implementation Planner', kind: 'plans', version: 1, saved: new Date().toISOString(), list: PL.list }, null, 1); }
function spBackup(ask) {
  if (!FS.h || FS.busy) return Promise.resolve(false);
  FS.busy = true;
  return spPerm(ask).then(function (ok) {
    if (!ok) { FS.paused = true; return false; }
    var blob = new Blob([spPayload()], { type: 'application/json' }), day = new Date().toISOString().slice(0, 10);
    return spWrite([BK_DIR], BK_FILE, blob).then(function () { return spWrite([BK_DIR, 'Daily copies'], 'Plans ' + day + '.json', blob); }).then(function () {
      FS.paused = false; FS.last = Date.now(); try { localStorage.setItem('implSpLast', FS.last); } catch (e) {} return true;
    });
  }).catch(function () { FS.paused = true; return false; }).then(function (r) { FS.busy = false; paintSp(); return r; });
}
function spSoon() { if (!FS.h) return; clearTimeout(FS.t); FS.t = setTimeout(function () { spBackup(false); }, 3000); }
function spSaveDl(blob, name) {
  var a = answers(), parts = [a.school || 'School not named', planTitle(a)];
  return spPerm(true).then(function (ok) {
    if (!ok) return false;
    return spWrite(parts, name, blob).then(function () { toast('Saved to ' + [FS.h.name].concat(parts.map(spClean), [spClean(name)]).join(' › ') + '. OneDrive uploads it to SharePoint.'); return true; });
  }).catch(function () { toast('Could not save to the folder, so it downloaded instead.'); return false; });
}
function spAdopt(h) {
  if (!h || h.kind !== 'directory') { toast('Drag a folder, not a file.'); return; }
  FS.h = h; spKv('put', h).catch(function () {});
  spBackup(true).then(function (ok) { toast(ok ? 'Connected to ' + h.name + '. Your plans are backed up there now, and after every change.' : 'Connected to ' + h.name + '. Choose Back up now and allow editing to start the backups.'); });
  paintSp();
}
function spMerge(j) {
  if (!j || !Array.isArray(j.list)) throw new Error('bad');
  var added = 0, newer = 0;
  j.list.forEach(function (q) { if (!q || !q.id || !q.answers) return; var mine = PL.list.filter(function (x) { return x.id === q.id; })[0]; if (!mine) { PL.list.push(q); added++; } else if ((q.updated || 0) > (mine.updated || 0)) { PL.list[PL.list.indexOf(mine)] = q; newer++; } });
  persist(); paintHome();
  toast(added || newer ? 'Restored: ' + added + ' plan' + (added === 1 ? '' : 's') + ' added' + (newer ? ', ' + newer + ' updated to a newer copy' : '') + '.' : 'Nothing to restore: you already have these plans, at least as new.');
}
function spRestore() {
  spPerm(true).then(function (ok) {
    if (!ok) { toast('The browser did not allow reading that folder.'); return; }
    return FS.h.getDirectoryHandle(BK_DIR).then(function (d) { return d.getFileHandle(BK_FILE); }).then(function (f) { return f.getFile(); }).then(function (f) { return f.text(); }).then(function (t) { spMerge(JSON.parse(t)); });
  }).catch(function () { toast('No backup found in that folder yet.'); });
}
function paintSp() {
  var box = $('#spBody'); if (!box) return;
  var when = FS.last ? new Date(FS.last) : null, whenTx = when ? (when.toDateString() === new Date().toDateString() ? 'today at ' + when.toTimeString().slice(0, 5) : dfmt(new Date(Date.UTC(when.getFullYear(), when.getMonth(), when.getDate()))) + ' ' + when.getFullYear()) : 'not yet';
  $('#spState').textContent = FS.h ? (FS.paused ? 'Backups paused' : 'Connected') : '';
  var manual = '<div class="sprow"><button type="button" class="linkbtn" data-sp="file">Download a backup file</button><label class="linkbtn" for="restoreFile" tabindex="0">Restore from a backup file</label></div>';
  if (!FS.ok) { box.innerHTML = '<p class="hint" style="margin:0 0 8px">This browser cannot save to folders. Use Chrome or Edge to back up to SharePoint, or keep a backup file.</p>' + manual; return; }
  if (!FS.h) {
    box.innerHTML = '<div class="spdrop" data-spdrop>Drag a folder here from <b>File Explorer</b> to back up your plans automatically, for example a folder called <b>Implementation plans</b> in your OneDrive or a synced SharePoint library.</div>' +
      '<div class="sprow"><button type="button" class="btn ghost sm" data-sp="pick">Or choose a folder</button></div>' + manual;
  } else {
    box.innerHTML = '<p class="spst">' + (FS.paused ? '<b>Backups paused.</b> The browser needs permission again: choose <b>Back up now</b> and allow editing.' : 'Backing up to <b>' + esc(FS.h.name) + '</b>, in a folder called Backups. Last backup: ' + whenTx + '.') + '</p>' +
      '<label class="cxl"><input type="checkbox" id="spDl"' + (FS.saveDl ? ' checked' : '') + '> Save downloads (tracker, action plans, calendar, saved answers) into a folder for each school and focus</label>' +
      '<div class="sprow"><button type="button" class="btn sm" data-sp="now">Back up now</button><button type="button" class="btn ghost sm" data-sp="restore">Restore from this folder</button><button type="button" class="linkbtn" data-sp="forget">Disconnect</button></div>' +
      '<div class="spdrop sm" data-spdrop>To use a different folder, drag it here</div>' + manual;
    $('#spDl').onchange = function () { FS.saveDl = this.checked; try { localStorage.setItem('implSpDl', FS.saveDl ? '1' : '0'); } catch (e) {} };
  }
  $$('[data-sp]').forEach(function (b) { b.onclick = function () {
    var k = b.dataset.sp;
    if (k === 'now') spBackup(true).then(function (ok) { toast(ok ? 'Backed up to ' + FS.h.name + ' › ' + BK_DIR + '.' : 'Could not back up: the browser did not allow editing that folder.'); });
    if (k === 'restore') spRestore();
    if (k === 'forget') { FS.h = null; FS.paused = false; spKv('del').catch(function () {}); paintSp(); toast('Disconnected. Your plans stay in this browser.'); }
    if (k === 'pick') window.showDirectoryPicker({ id: 'impl-sp', mode: 'readwrite' }).then(spAdopt).catch(function (e) { if (e && e.name !== 'AbortError') toast('That folder could not be connected. Try dragging it in from File Explorer.'); });
    if (k === 'file') plainDl(new Blob([spPayload()], { type: 'application/json' }), 'Implementation Planner backup ' + new Date().toISOString().slice(0, 10) + '.json');
  }; });
  $$('[data-spdrop]').forEach(function (z) {
    z.ondragover = function (e) { e.preventDefault(); z.classList.add('over'); };
    z.ondragleave = function () { z.classList.remove('over'); };
    z.ondrop = function (e) {
      e.preventDefault(); z.classList.remove('over');
      var its = Array.prototype.filter.call((e.dataTransfer && e.dataTransfer.items) || [], function (i) { return i.kind === 'file' && i.getAsFileSystemHandle; });
      if (!its.length) { toast('This browser cannot connect a dropped folder. Try Choose a folder.'); return; }
      Promise.all(its.map(function (i) { return i.getAsFileSystemHandle().catch(function () { return null; }); })).then(function (hs) { spAdopt(hs.filter(function (h) { return h && h.kind === 'directory'; })[0]); });
    };
  });
}
$('#restoreFile').onchange = function (e) { var f = e.target.files[0]; if (!f) return; e.target.value = ''; var r = new FileReader(); r.onload = function () { try { spMerge(JSON.parse(r.result)); } catch (x) { toast('That is not an Implementation Planner backup file.'); } }; r.readAsText(f); };
if (FS.ok) spKv('get').then(function (h) { if (h) { FS.h = h; spPerm(false).then(function (ok) { FS.paused = !ok; paintSp(); }); } else paintSp(); }).catch(function () { paintSp(); }); else setTimeout(paintSp, 0);

/* ---------- several plans, kept on this computer ---------- */
var PL = { list: [], current: null }, loading = false, reviewOpen = false;
function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function loadPlans() {
  try {
    var j = JSON.parse(localStorage.getItem('implPlans') || 'null'); if (j && Array.isArray(j.list)) return j;
    var old = JSON.parse(localStorage.getItem('implPlanner') || 'null');
    if (old && old.focus) { var id = uid(); return { list: [{ id: id, created: Date.now(), updated: Date.now(), step: 't4', max: 4, answers: old }], current: id }; }
  } catch (e) {}
  return { list: [], current: null };
}
function persist() { try { localStorage.setItem('implPlans', JSON.stringify(PL)); } catch (e) {} try { spSoon(); } catch (e) {} }
function cur() { return PL.list.filter(function (p) { return p.id === PL.current; })[0] || null; }
function save() { var p = cur(); if (!p || loading) return; p.answers = answers(); p.updated = Date.now(); persist(); try { paintSums(); } catch (e) {} }
function planTitle(a) {
  if (!a || !a.focus || !a.focus.length) return 'New plan (no focus yet)';
  return a.focus.map(function (k) { return k === 'custom' ? ((a.custom && a.custom.t) || 'Own focus') : (P.BYID[k] ? P.BYID[k].t : k); }).join(' + ');
}
function defaultStart() { var now = new Date(); for (var i = 1; i < P.TERMS.length; i++) if (P.TERMS[i].first > now) return i; return 1; }
function resetUI() {
  state.focus = []; state.base = null; state.explore = null; state.edits = normEdits({}); state.custom = null; state.review = null; state.levels = null; state.team = null; state.teamSplit = false;
  closeEditors(); mvHist = []; reviewOpen = false; if (draft) closeBuilder(); syncCustom();
  $('#kis').value = ''; $('#focusSearch').value = '';
}
function openPlan(id, step) {
  PL.current = id; var p = cur(); if (!p) return;
  loading = true; resetUI(); apply(p.answers); loading = false;
  paintCustomCard(); paintFocus(); paintLevels(); paintTeam(); try { moreSum(); } catch (e) {}
  persist(); go(step || p.step || 't1');
}
function newPlan(over, step) {
  var last = PL.list.slice().sort(function (x, y) { return y.updated - x.updated; })[0], a = P.defaults();
  a.focus = []; a.startIdx = defaultStart();
  if (last && last.answers) ['support', 'colours'].forEach(function (k) { if (last.answers[k] !== undefined) a[k] = JSON.parse(JSON.stringify(last.answers[k])); });
  for (var k in (over || {})) a[k] = over[k];
  var empty = PL.list.filter(function (q) { var x = q.answers || {}; return !(x.focus && x.focus.length) && !(x.custom && x.custom.t); })[0];
  var p = empty || { id: uid(), created: Date.now(), max: 1 };
  p.updated = Date.now(); p.step = step || 't1'; p.answers = a; if (!empty) PL.list.push(p);
  openPlan(p.id, step || 't1');
  toast('New plan started. Add the school\'s details in Step 1, or use Duplicate on Home to start another plan for the same school.');
  return p;
}

/* ---------- home ---------- */
var GICON = { Literacy: '<path d="M5 4h9a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z M5 16a4 4 0 0 1 4-4h9"/>', Maths: '<path d="M9 4 7 20M17 4l-2 16M4 9h16M3 15h16"/>', 'Teaching and engagement': '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>', 'Whole-school systems': '<path d="M12 4 3 9l9 5 9-5z M3 14l9 5 9-5"/>', own: '<path d="M4 20h4L19 9l-4-4L4 16z M13 7l4 4"/>' };
function gic(g) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (GICON[g] || GICON.own) + '</svg>'; }
function when(ts) { var d = new Date(ts), n = new Date(), day = 864e5, diff = Math.floor((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / day); return diff <= 0 ? 'today' : diff === 1 ? 'yesterday' : d.getDate() + ' ' + MON[d.getMonth()]; }
function paintHome() {
  var list = PL.list.slice().sort(function (x, y) { return y.updated - x.updated; });
  $('#planCount').textContent = list.length ? list.length + (list.length === 1 ? ' plan' : ' plans') : '';
  $('#planList').innerHTML = !list.length ? '<div class="plempty"><b>No plans yet</b><span>Start a new plan to choose a focus and build your timeline.</span></div>' : list.map(function (p, i) {
    var a = p.answers || {}, f = (a.focus || [])[0], g = f === 'custom' ? 'own' : (P.BYID[f] ? P.BYID[f].group : 'own');
    var n = ORD[p.step] || 1, ready = p.step === 't4', XD0 = (a.explore || {}).decision;
    var st = (ready ? 'Plan ready' : 'Step ' + n + ' of 5') + (XD0 ? ' · Explore: ' + ({ go: 'go', cond: 'go with conditions', no: 'not yet' })[XD0] : '');
    if (a.review && a.review.date) st += ' · reviewed ' + a.review.date.split('-').reverse().slice(0, 2).join('/');
    var bar = '<div class="plbar" aria-hidden="true">' + [1, 2, 3, 4, 5].map(function (k) { return '<i' + (k <= (ready ? 5 : n - 1) ? ' class="on"' : k === n ? ' class="now"' : '') + '></i>'; }).join('') + '</div>';
    return '<div class="plc' + (i === 0 ? ' latest' : '') + (p.id === PL.current ? ' cur' : '') + '">' +
      '<div class="plch"><span class="plic">' + gic(g) + '</span><div class="plct"><b>' + esc(planTitle(a)) + '</b><span>' + esc((a.school ? a.school + ' · ' : '') + 'edited ' + when(p.updated)) + '</span></div></div>' +
      '<div class="plst"><span class="' + (ready ? 'ok' : '') + '">' + esc(st) + '</span>' + bar + '</div>' +
      '<div class="plcb"><button type="button" class="btn sm" data-open="' + p.id + '">' + (ready ? 'Open plan' : 'Continue') + '</button>' +
      '<button type="button" class="linkbtn" data-dup="' + p.id + '" aria-label="Duplicate ' + esc(planTitle(a)) + '">Duplicate</button><button type="button" class="linkbtn del" data-del="' + p.id + '" aria-label="Delete ' + esc(planTitle(a)) + '">Delete</button></div></div>';
  }).join('');
  $$('[data-open]').forEach(function (b) { b.onclick = function () { openPlan(b.dataset.open); }; });
  $$('[data-dup]').forEach(function (b) { b.onclick = function () { var s = PL.list.filter(function (p) { return p.id === b.dataset.dup; })[0]; var c = JSON.parse(JSON.stringify(s)); c.id = uid(); c.created = c.updated = Date.now(); delete (c.answers || {}).review; PL.list.push(c); persist(); paintHome(); toast('Plan duplicated. The copy is at the top of the list.'); }; });
  $$('[data-del]').forEach(function (b) { b.onclick = function () {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Click again to delete'; setTimeout(function () { b.dataset.sure = ''; b.textContent = 'Delete'; }, 4000); return; }
    PL.list = PL.list.filter(function (p) { return p.id !== b.dataset.del; }); if (PL.current === b.dataset.del) PL.current = null; persist(); paintHome(); toast('Plan deleted.');
  }; });
  paintAcross();
  glossAll();
}
/* ---------- across your schools: the next two teaching weeks, by school ---------- */
function nextWeeks(n) {
  var tp = todayPos(), out = [], t = tp.t, w = tp.inTerm ? tp.w : 1, i = P.TERMS.indexOf(t);
  while (out.length < n && i < P.TERMS.length) { if (w > P.TERMS[i].weeks) { i++; w = 1; continue; } out.push({ t: P.TERMS[i], w: w }); w++; }
  return out;
}
function paintAcross() {
  var box = $('#acrossBox'), plans = PL.list.filter(function (q) { var a = q.answers || {}; return (a.focus && a.focus.length) || (a.custom && a.custom.t); });
  if (!plans.length) { box.hidden = true; return; }
  box.hidden = false;
  var wks = nextWeeks(2), tp = todayPos(), now = gw(tp.t, tp.w), groups = {}, flags = [];
  function inW(t, w1, w2) { return wks.filter(function (x) { return x.t === t && x.w >= w1 && x.w <= (w2 || w1); })[0]; }
  plans.forEach(function (q) {
    var a = q.answers || {}, p = null; try { syncCustomFrom(a); p = P.plan(a); } catch (e) {} if (!p) return;
    var school = a.school || 'School not named', title = planTitle(a), items = [];
    function add(x, txt, kind) { items.push({ k: gw(x.t, x.w), wk: x, txt: txt, kind: kind }); }
    p.meetings.forEach(function (m) { var x = inW(m.term, m.w); if (x) add(x, m.label + (m.launch.length ? ': launch ' + m.launch.map(function (c) { return c.id; }).join(', ') : m.review.length ? ': review ' + m.review.map(function (c) { return c.id; }).join(', ') : ''), 'meet'); });
    p.walks.forEach(function (v) { var x = inW(v.term, v.w); if (x) add(x, (v.cyc === 'Baseline' ? 'Baseline ' : v.cyc + ' ') + p.walkWord, 'walk'); });
    p.cycles.forEach(function (c) { var x = inW(c.term, c.w1); if (x) add(x, c.id + ' starts: ' + c.n, 'cyc'); var y = inW(c.endTerm, c.e2); if (y && c.weeks > 1) add(y, c.id + ' ends: decide move on, revisit or extend', 'cyc'); });
    p.events.forEach(function (e) { var x = inW(e.term, e.w1, e.w2); if (x) add(x, e.t, 'ev'); });
    p.actions.filter(function (x) { return x.st === 'Explore' && /^Decide/.test(x.tx) && !x.done; }).forEach(function (x0) { var x = inW(x0.term, x0.w1); if (x) add(x, 'Explore decision due', 'ex'); });
    var started = p.cycles.some(function (c) { return gw(c.endTerm, c.e2) < now; });
    if (started && !(a.review && a.review.date)) flags.push({ id: q.id, school: school, txt: 'Review progress: cycles have ended in ' + title });
    var ex = a.explore || {}; if (!ex.decision && gw(p.terms[0], 1) > now) flags.push({ id: q.id, school: school, txt: 'Explore not decided yet for ' + title });
    (groups[school] = groups[school] || []).push({ q: q, title: title, items: items.sort(function (x, y) { return x.k - y.k; }) });
  });
  syncCustom();
  var lbl = wks.map(function (x) { return P.termLabel(x.t.k) + ' Wk ' + x.w; });
  $('#acWhen').textContent = (tp.inTerm ? 'This week and next' : 'First two weeks of next term') + ': ' + lbl.join(' and ');
  $('#acFlags').innerHTML = flags.map(function (f) { return '<button type="button" class="acflag" data-acopen="' + f.id + '"><b>' + esc(f.school) + '</b> ' + esc(f.txt) + '</button>'; }).join('');
  var KIND = { meet: 'Meeting', walk: p0walk(), cyc: 'Cycle', ev: 'Key date', ex: 'Explore' };
  $('#acList').innerHTML = Object.keys(groups).sort().map(function (sc) {
    var g = groups[sc], n = g.reduce(function (s, x) { return s + x.items.length; }, 0);
    return '<div class="acsch"><div class="acsh"><b>' + esc(sc) + '</b><span>' + g.length + ' plan' + (g.length > 1 ? 's' : '') + '</span></div>' +
      (n ? g.map(function (x) { return x.items.map(function (it) { return '<button type="button" class="acit k-' + it.kind + '" data-acopen="' + x.q.id + '"><span class="acwk">Wk ' + it.wk.w + '</span><span class="acdot"></span><span class="actx">' + esc(it.txt) + '<small>' + esc(x.title) + ' · week of ' + dfmt(P.wkDate(it.wk.t, it.wk.w)) + '</small></span></button>'; }).join(''); }).join('')
        : '<div class="acnone">Nothing scheduled in these two weeks.</div>') + '</div>';
  }).join('');
  $$('[data-acopen]').forEach(function (b) { b.onclick = function () { openPlan(b.dataset.acopen, 't4'); }; });
}
function p0walk() { return 'Learning walk'; }
function syncCustomFrom(a) { if (a.custom && a.custom.t) P.BYID.custom = P.customTemplate(a.custom); else delete P.BYID.custom; }

$('#homeOwn').onclick = function () { newPlan({}, 't2'); openBuilder(); };
$('#newPlan').onclick = function () { newPlan({}, 't1'); };
$('.hmopen').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#loadFile').click(); } });

/* ---------- step summaries, ticks and running totals ---------- */
var LENS = [1, 2, 4, 6, 8], CYCS = [4, 5, 6, 7, 8, 9, 10];
function cycName(c) { return c + '-week cycles'; }
var LENL = { 1: '1 term', 2: '1 semester', 4: '12 months', 6: '18 months', 8: '2 years' };
function paintSums() {
  var p = cur(), a = answers(), max = p ? (p.max || 1) : 0;
  var cls = (state.levels || []).reduce(function (s, l) { return s + (+l.n || 0); }, 0), leads = (state.team || []).length;
  var sums = { t1: (a.school || 'School details') + (cls ? ' · ' + cls + ' classes' : '') + (leads > 1 ? ' · ' + leads + ' leads' : ''), t2: a.focus.length ? planTitle(a) : 'Not chosen yet', t3: (LENL[a.len] || '') + ' · ' + a.cyc + '-week cycles', t4: '' };
  var pl = null; try { pl = a.focus.length ? P.plan(a) : null; } catch (e) {}
  sums.tx = exShort();
  sums.t4 = pl ? pl.cycles.length + ' cycles · ' + pl.meetings.length + ' meetings' : 'Tracker, calendar, one-pager';
  ['t1', 't2', 'tx', 't3', 't4'].forEach(function (k, i) {
    var b = $('nav button[data-tab="' + k + '"]'); if (!b) return;
    b.querySelector('.sum').textContent = p ? sums[k] : '';
    b.classList.toggle('done', !!p && (k === 'tx' ? !!(state.explore && state.explore.decision) : i + 1 < max));
  });
  var txt = pl ? 'So far: ' + pl.cycles.length + ' cycles · ' + pl.meetings.length + ' meetings · ' + pl.walks.length + (pl.mode === 'check' ? ' evidence checks' : ' learning walks') + (pl.leftover.length ? ' · ' + pl.leftover.length + ' practice(s) do not fit' : '') : 'Choose a focus to see the plan take shape.';
  $$('.sofar').forEach(function (s) { s.textContent = txt; });
  $('#hdrPlan').textContent = p ? planTitle(a) : '';
  if (pl) LENS.forEach(function (len) {
    var t = {}; for (var k2 in a) t[k2] = a[k2]; t.len = len; t.edits = { f: a.edits.f, cyc: a.edits.cyc, act: {}, add: [], move: {} };
    var q = P.plan(t), el = $('.cnt[data-len="' + len + '"]'); if (!q || !el) return;
    el.textContent = q.cycles.length + ' cycles' + (q.leftover.length ? ' · ' + q.leftover.length + ' won’t fit' : '');
  });
}

/* ---------- Your plan: adjust panel (side by side on a computer) ---------- */
var ADJ = [['Plan length', 'len', [[1, 'Term'], [2, 'Sem.'], [4, '1 yr'], [6, '18 mo'], [8, '2 yrs']]], ['Cycle length (weeks)', 'cyc', [[4, '4'], [5, '5'], [6, '6'], [7, '7'], [8, '8'], [9, '9'], [10, '10']]], ['Meetings a term', 'meet', [[1, '1'], [2, '2'], [3, '2–3'], [5, '2-weekly']]], ['Learning walks a term', 'walk', [[1, '1'], [2, '2'], [3, '3']]], ['Coaching', 'coach', [['none', 'None'], ['opt', 'Optional'], ['all', 'Everyone']]]];
function paintAdjust() {
  var a = answers();
  $('#adjustBody').innerHTML = ADJ.map(function (g) {
    return '<div class="adjg"><div class="adjl" id="adj-' + g[1] + '">' + g[0] + '</div><div class="seg" role="group" aria-labelledby="adj-' + g[1] + '">' + g[2].map(function (o) { return '<button type="button" data-adj="' + g[1] + '" data-v="' + o[0] + '" aria-pressed="' + (String(a[g[1]]) === String(o[0])) + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
  }).join('') + '<div class="adjg"><label class="adjl" id="adjStartL">Delivery starts</label><div class="seg" role="group" aria-labelledby="adjStartL"><button type="button" data-sm="term" aria-pressed="' + (val('smode') !== 'date') + '">A term</button><button type="button" data-sm="date" aria-pressed="' + (val('smode') === 'date') + '">A date</button></div>' + (val('smode') === 'date' ? '<input type="date" id="adjDate" style="margin-top:6px" min="' + $('#startDate').min + '" max="' + $('#startDate').max + '" value="' + $('#startDate').value + '" aria-label="Start date"><div class="hint">' + esc($('#startHint').textContent.split('. ')[0]) + '.</div>' : '<select id="adjStart" style="margin-top:6px" aria-label="Start term">' + $('#start').innerHTML + '</select>') + '</div>' +
    '<div class="adjlinks"><button type="button" class="linkbtn" data-goto="t1">Edit school and team</button><button type="button" class="linkbtn" data-goto="t2">Change focus</button></div>';
  if ($('#adjStart')) { $('#adjStart').value = $('#start').value; $('#adjStart').onchange = function () { $('#start').value = this.value; startUI(); save(); build(true); }; }
  if ($('#adjDate')) $('#adjDate').onchange = function () { $('#startDate').value = this.value; startUI(); save(); build(true); };
  $$('[data-sm]').forEach(function (b) { b.onclick = function () { setVal('smode', b.dataset.sm); startUI(); save(); build(true); }; });
  $$('[data-adj]').forEach(function (b) { b.onclick = function () { setVal(b.dataset.adj, b.dataset.v); save(); try { moreSum(); } catch (e) {} build(true); }; });
  $$('[data-goto]').forEach(function (b) { b.onclick = function () { go(b.dataset.goto); }; });
}
function syncAdjustOpen() { var d = $('#adjustBox'); if (d) d.open = matchMedia('(min-width: 1200px)').matches; }
window.addEventListener('resize', syncAdjustOpen);

/* ---------- review progress ---------- */
function todayPos() {
  var now = new Date(), T = P.TERMS;
  for (var i = 0; i < T.length; i++) if (now >= T[i].mon && now <= new Date(T[i].last.getTime() + 2 * 864e5)) return { t: T[i], w: Math.min(T[i].weeks, Math.floor((now - T[i].mon) / 6048e5) + 1), inTerm: true };
  for (var j = 0; j < T.length; j++) if (T[j].first > now) return { t: T[j], w: 1, inTerm: false };
  return { t: T[T.length - 1], w: 1, inTerm: false };
}
function gw(t, w) { return P.TERMS.indexOf(t) * 20 + w; }
function rv() { if (!state.review) state.review = { done: {}, skip: {}, from: null, date: null }; return state.review; }
function rvTouch() { rv().date = new Date().toISOString().slice(0, 10); save(); build(true); }
function renderReview(p) {
  var box = $('#reviewBox'); $('#dlR').setAttribute('aria-expanded', reviewOpen);
  if (!reviewOpen || !p) { box.innerHTML = ''; box.classList.add('hide'); return; }
  box.classList.remove('hide');
  var R = rv(), tp = todayPos(), now = gw(tp.t, tp.w), list = p.cycles.concat(p.skipped || []).sort(function (x, y) { return gw(x.term, x.w1) - gw(y.term, y.w1); });
  var nDone = p.cycles.filter(function (c) { return c.status === 'done'; }).length, nSkip = (p.skipped || []).length, nTo = p.cycles.length - nDone;
  var deliv = p.terms, defT = deliv.filter(function (t) { return t === tp.t; })[0], defW = defT ? Math.min(defT.weeks, tp.w + 1) : 1; if (!defT) defT = deliv.filter(function (t) { return t.first > new Date(); })[0] || deliv[0];
  if (R.from && R.from.tk) { defT = deliv.filter(function (t) { return t.k === R.from.tk; })[0] || defT; defW = R.from.w; }
  box.innerHTML = '<div class="rvhead"><b>Review progress</b><span class="hint" style="margin:0">Today is ' + esc(P.termLabel(tp.t.k)) + (tp.inTerm ? ', Week ' + tp.w : ' (holidays; next term starts ' + dfmt(tp.t.first) + ')') + '.</span><span class="sp"></span><span class="rvsum">' + nDone + ' done · ' + nSkip + ' skipped · ' + nTo + ' to go' + (p.leftover.length ? ' · ' + p.leftover.length + ' no longer fit' : '') + '</span></div>' +
    '<div class="rvlist">' + list.map(function (c) {
      var st = R.done[c.key] ? 'done' : R.skip[c.key] ? 'skip' : 'todo', past = gw(c.endTerm || c.term, c.e2 || c.w2) < now, live = !past && gw(c.term, c.w1) <= now;
      return '<div class="rvrow' + (past && st === 'todo' ? ' due' : '') + '"><span class="rvid">' + esc(c.id || '') + '</span><span class="rvn"><b>' + esc(c.n) + '</b><span>' + esc(c.when || (c.term.k + ', Wks ' + c.w1 + '–' + c.w2)) + (live ? ' · running now' : past && st === 'todo' ? ' · ended, not marked' : '') + '</span></span>' +
        '<span class="seg" role="group" aria-label="Status of ' + esc(c.n) + '">' + [['done', 'Done'], ['todo', 'Not yet'], ['skip', 'Skip']].map(function (o) { return '<button type="button" data-rk="' + esc(c.key) + '" data-rs="' + o[0] + '" aria-pressed="' + (st === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</span></div>';
    }).join('') + '</div>' +
    '<div class="rvfoot"><button type="button" class="btn ghost sm" id="rvPast">Mark everything that has ended as done</button>' +
    '<span class="rvshift"><label for="rvT">Restart the cycles not done from</label><select id="rvT">' + deliv.map(function (t) { return '<option value="' + t.k + '"' + (t === defT ? ' selected' : '') + '>' + P.termLabel(t.k) + '</option>'; }).join('') + '</select><label for="rvW">Week</label><input type="number" id="rvW" min="1" max="11" value="' + defW + '"><button type="button" class="btn sm" id="rvGo">Shift the rest</button></span>' +
    '<button type="button" class="btn ghost sm" id="rvClear">Clear review</button></div>' +
    '<div class="hint">Done cycles stay where they were and their actions are marked Complete in the tracker. Skipped cycles are listed on the Plan sheet. Shifting re-spaces the rest from the week you choose; anything that no longer fits moves to "next plan".</div>';
  $$('[data-rk]').forEach(function (b) { b.onclick = function () { var R2 = rv(), k = b.dataset.rk, s = b.dataset.rs; delete R2.done[k]; delete R2.skip[k]; if (s === 'done') R2.done[k] = 1; if (s === 'skip') R2.skip[k] = 1; rvTouch(); }; });
  $('#rvPast').onclick = function () { var R2 = rv(), n = 0; p.cycles.forEach(function (c) { if (gw(c.endTerm, c.e2) < now && !R2.done[c.key]) { R2.done[c.key] = 1; n++; } }); rvTouch(); toast(n ? n + ' cycle(s) marked done.' : 'No unmarked cycles have ended yet.'); };
  $('#rvGo').onclick = function () { var R2 = rv(); R2.from = { tk: $('#rvT').value, w: Math.max(1, +$('#rvW').value || 1) }; state.edits.move = {}; rvTouch(); toast('Remaining cycles now start from ' + P.termLabel(R2.from.tk) + ', Week ' + R2.from.w + '. Meetings, walks, actions and the tracker follow.'); };
  $('#rvClear').onclick = function () { state.review = null; save(); build(true); toast('Review cleared. The plan is back to its original timeline.'); };
}
$('#dlR').onclick = function () { reviewOpen = !reviewOpen; build(true); if (reviewOpen) $('#reviewBox').scrollIntoView({ block: 'start', behavior: 'smooth' }); };

/* ---------- phone timeline: one card per term ---------- */
function renderTlCards(p) {
  var tp = todayPos();
  $('#tlCards').innerHTML = p.allTerms.map(function (t) {
    var cyc = cycViews(p, t), mt = p.meetings.filter(function (m) { return m.term === t; }), wk = p.walks.filter(function (w) { return w.term === t; }), ev = p.events.filter(function (e) { return e.term === t; });
    return '<section class="tcard"><div class="tch"><b>' + esc(P.termLabel(t.k)) + (t === p.prepTerm ? ' · prepare' : '') + '</b><span>' + dfmt(t.first) + ' – ' + dfmt(t.last) + '</span></div>' +
      (t === p.prepTerm ? '<div class="tcr"><span class="tcw">Wk ' + Math.max(1, t.weeks - 2) + '–' + t.weeks + '</span><span class="tcc prep">Plan, resources' + (p.needCurric ? ', agree curriculum' : '') + '</span></div>' : '') +
      cyc.map(function (c) { return '<div class="tcr"><span class="tcw">Wk ' + c.w1 + '–' + c.w2 + '</span><span class="tcc' + (c.status === 'done' ? ' done' : '') + '">' + (c.status === 'done' ? '✓ ' : '') + esc(c.id + ' ' + (c.sFirst ? c.n : c.n + ' (continues)')) + '</span></div>'; }).join('') +
      '<div class="tcchips">' + mt.map(function (m) { return '<span class="tcm">' + esc('M' + m.no + ' · Wk ' + m.w) + '</span>'; }).join('') + (wk.length ? '<span class="tcwk">' + (p.mode === 'check' ? 'Checks' : 'Walks') + ' · Wk ' + wk.map(function (w) { return w.w; }).join(', ') + '</span>' : '') + ev.map(function (e) { return '<span class="tce">' + esc(e.t) + '</span>'; }).join('') + (t === tp.t && tp.inTerm ? '<span class="tct">Today · Wk ' + tp.w + '</span>' : '') + '</div></section>';
  }).join('');
}

function schBand() { var R = P.SCH[state.sch] || P.SCH.p; return (R[0] === 0 ? 'F' : R[0]) + '–' + R[1]; }
/* start term options */
P.TERMS.forEach(function (t, i) { if (i === 0) return; $('#start').insertAdjacentHTML('beforeend', '<option value="' + i + '">' + P.termLabel(t.k) + (t.est ? ' (dates estimated)' : '') + '</option>'); });

/* answers */
function answers() {
  var lv = (state.levels || []).map(function (l) { return { lv: P.lvName(l.y1, l.y2), y1: l.y1, y2: l.y2, n: l.n === undefined ? '' : l.n, comp: l.y2 > l.y1 }; });
  var used = lv.filter(function (l) { return +l.n > 0; });
  if (!used.length) used = lv.map(function (l) { return { lv: l.lv, y1: l.y1, y2: l.y2, n: '', comp: l.comp }; });
  return { sch: state.sch, school: $('#school').value.trim(), students: $('#students').value, team: state.team, teamSplit: state.teamSplit, leader: (P.normTeam({ team: state.team }).filter(function (x) { return x.areas.indexOf('lead') >= 0; })[0] || {}).role, support: $('#support').value, kis: $('#kis').value.trim(), levels: used,
    rawLevels: lv, focus: state.focus.slice(), startIdx: +$('#start').value, startMode: val('smode') || 'term', startDate: $('#startDate').value || '', len: +val('len'), prep: val('prep') === 'yes', cyc: +val('cyc'), meet: +val('meet'), walk: +val('walk'), coach: val('coach'), base: state.base, curric: val('curric'), explore: state.explore, edits: state.edits, colours: state.colours, custom: state.custom, review: state.review };
}
function apply(a) {
  $('#school').value = a.school || ''; $('#students').value = a.students || ''; state.team = P.normTeam(a); state.teamSplit = a.teamSplit !== undefined ? !!a.teamSplit : state.team.length > 1; paintTeam(); $('#support').value = a.support || 'no'; $('#kis').value = a.kis || '';
  var raw = a.rawLevels || [];
  if (raw.length && raw[0].y1 !== undefined) state.levels = raw.map(function (l) { return { y1: +l.y1, y2: +l.y2, n: l.n }; });
  else { var had = raw.filter(function (l) { return +l.n > 0; }); state.levels = had.length ? had.map(function (l) { var y = P.lvYears(l); return { y1: y[0], y2: y[1], n: +l.n }; }) : null; }
  setSch(P.schOf(a), true);
  state.custom = a.custom && a.custom.t ? a.custom : null; syncCustom();
  state.focus = (a.focus || []).filter(function (k) { return P.BYID[k]; }); state.base = a.base || null;
  if (a.startIdx) $('#start').value = a.startIdx;
  setVal('smode', a.startMode === 'date' ? 'date' : 'term'); $('#startDate').value = a.startDate || ''; startUI();
  if (a.cyc !== undefined) a.cyc = Math.max(4, Math.min(10, +a.cyc || 5));
  ['len', 'cyc', 'meet', 'walk', 'coach', 'curric'].forEach(function (k) { if (a[k] !== undefined) setVal(k, a[k]); });
  setVal('prep', a.prep === false ? 'no' : 'yes');
  state.review = a.review || null; state.explore = a.explore || null; paintExplore();
  state.edits = normEdits(a.edits); if (a.colours && a.colours.main) { state.colours = a.colours; if (PRESETS) setColours(a.colours, true); }
  paintFocus(); hdr();
}
function hdr() { var v = $('#school').value.trim(); $('#hdrSchool').textContent = v || 'Made by the regional workforce to support schools'; try { paintSums(); } catch (e) {} }
$('#school').oninput = function () { hdr(); save(); };
/* start: a term, or a date */
(function () { var f = P.TERMS[0].mon.toISOString().slice(0, 10), l = P.TERMS[P.TERMS.length - 1].last.toISOString().slice(0, 10); $('#startDate').min = f; $('#startDate').max = l; })();
function startUI() {
  var date = val('smode') === 'date';
  $('#start').classList.toggle('hide', date); $('#startDate').classList.toggle('hide', !date);
  if (date && !$('#startDate').value) { var t = P.TERMS[+$('#start').value] || P.TERMS[1]; $('#startDate').value = t.first.toISOString().slice(0, 10); }
  var a = { startMode: date ? 'date' : 'term', startDate: $('#startDate').value, startIdx: +$('#start').value }, st = P.startOf(a), t = P.TERMS[st.si];
  $('#startHint').textContent = date ? (st.moved ? 'That date is in the holidays, so delivery starts in ' + P.termLabel(t.k) + ', Week 1 (' + dfmt(t.first) + ').' : 'Delivery starts in ' + P.termLabel(t.k) + ', Week ' + st.w + '. A ' + ({ 1: '1-term', 2: '1-semester', 4: '12-month', 6: '18-month', 8: '2-year' })[+val('len')] + ' plan ends the week before the same point ' + ({ 1: 'next term', 2: 'two terms on', 4: 'next year', 6: 'eighteen months on', 8: 'two years on' })[+val('len')] + '.') + (st.w > 1 && val('prep') === 'yes' ? ' Preparation happens in the term before.' : '') : 'Delivery starts in Week ' + (val('prep') === 'yes' ? '1' : '3') + ' of the term.';
}
$$('input[name="smode"]').forEach(function (i) { i.addEventListener('change', function () { startUI(); save(); }); });
$('#startDate').addEventListener('change', function () { startUI(); save(); });
$('#start').addEventListener('change', startUI);
document.addEventListener('change', function (e) { if (e.target.name === 'len' || e.target.name === 'prep') startUI(); });
function moreSum() {
  var a = answers(), cyc = a.cyc ? cycName(a.cyc) : '', coach = { none: 'no coaching', opt: 'optional coaching', all: 'coaching for every teacher' }[a.coach] || '';
  $('#moreSum').textContent = [a.prep === false ? 'prepare in Weeks 1–2' : 'prepare the term before', cyc, a.walk + ' learning walk' + (a.walk > 1 ? 's' : '') + ' a term', coach, { yes: 'curriculum agreed', partly: 'curriculum in progress', no: 'curriculum not yet agreed' }[a.curric]].filter(Boolean).join(' · ');
}
document.addEventListener('change', function () { try { moreSum(); } catch (e) {} });
document.addEventListener('change', save);

/* default start: next term after today */
(function () { var now = new Date(), idx = 1; for (var i = 1; i < P.TERMS.length; i++) { if (P.TERMS[i].first > now) { idx = i; break; } } $('#start').value = idx; })();
PL = loadPlans(); persist();
if (cur()) { loading = true; try { apply(cur().answers); } catch (e) {} loading = false; }
if (!state.team) paintTeam();
if (!state.levels) paintLevels();
try { moreSum(); } catch (e) {}
paintCustomCard();
paintFocus();


/* ---------- leadership team ---------- */
function paintTeam() {
  if (!state.team) state.team = P.normTeam({});
  if (!state.teamSplit) { state.team = [state.team[0]]; state.team[0].areas = ALL_BUT_OPS.slice(); }
  var used = {}, split = state.teamSplit;
  $('#team').classList.toggle('single', !split);
  $('#teamAdd').classList.toggle('hide', !split);
  $('#teamSplit').textContent = split ? 'Back to one lead' : 'Share the roles';
  $('#teamIntro').textContent = split ? 'Tag what each person leads. Actions go to whoever is tagged. Names are optional.' : 'One person leads this work. The Principal books CRT cover, meetings and school visits. Names are optional.';
  $('#team').innerHTML = state.team.map(function (x, i) {
    var custom = ROLES.indexOf(x.role) < 0;
    return '<div class="tm" data-i="' + i + '"><div class="tmwho"><select data-t="role" aria-label="Role">' + ROLES.map(function (r) { return '<option value="' + esc(r) + '"' + (r === x.role ? ' selected' : '') + '>' + esc(r === 'U.L./Curric. Leader' ? 'Not decided (U.L./Curric. Leader)' : r) + '</option>'; }).join('') + '<option value="__other"' + (custom ? ' selected' : '') + '>Other…</option></select>' +
      (custom ? '<input type="text" data-t="custom" value="' + esc(x.role) + '" placeholder="Role title" aria-label="Role title">' : '') +
      '<input type="text" data-t="name" value="' + esc(x.name || '') + '" placeholder="Name (optional)" aria-label="Name"></div>' +
      (!split ? '' : '<div class="tmtags" role="group" aria-label="What this person leads">' + P.AREAS.map(function (ar) { var on = x.areas.indexOf(ar[0]) >= 0; if (on) used[ar[0]] = (used[ar[0]] || 0) + 1; return '<button type="button" class="tag2" data-area="' + ar[0] + '" aria-pressed="' + on + '">' + esc(AREA_SHORT[ar[0]]) + '</button>'; }).join('') + '</div>') +
      (state.team.length > 1 ? '<button type="button" class="btn ghost sm" data-t="del" aria-label="Remove this person">Remove</button>' : '') + '</div>';
  }).join('');
  var miss = P.AREAS.filter(function (ar) { return !used[ar[0]]; }).map(function (ar) { return AREA_SHORT[ar[0]]; });
  $('#teamNote').textContent = !split ? '' : miss.length ? 'Not tagged yet: ' + miss.join(', ') + '. ' + (miss.indexOf('CRT cover, bookings, visits') >= 0 && miss.length === 1 ? 'The Principal will be given these actions.' : 'Untagged work goes to the overall lead' + (used.ops ? '.' : '; CRT cover and bookings go to the Principal.')) : 'Every area has someone tagged.';
  $$('#team .tm').forEach(function (row) {
    var x = state.team[+row.dataset.i];
    row.querySelector('[data-t="role"]').onchange = function (e) { var oth = e.target.value === '__other'; x.role = oth ? 'Other' : e.target.value; teamChanged(true); if (oth) { var c = $('#team .tm[data-i="' + row.dataset.i + '"] [data-t="custom"]'); if (c) { c.focus(); c.select(); } } };
    var cu = row.querySelector('[data-t="custom"]'); if (cu) cu.oninput = function () { x.role = cu.value.trim() || 'Other'; teamChanged(); };
    row.querySelector('[data-t="name"]').oninput = function (e) { x.name = e.target.value; teamChanged(); };
    row.querySelectorAll('[data-area]').forEach(function (b) { b.onclick = function () { var k = b.dataset.area, j = x.areas.indexOf(k); if (j >= 0) x.areas.splice(j, 1); else x.areas.push(k); teamChanged(true); }; });
    var d = row.querySelector('[data-t="del"]'); if (d) d.onclick = function () { state.team.splice(+row.dataset.i, 1); teamChanged(true); };
  });
}
function teamChanged(repaint) { if (repaint) paintTeam(); else { /* keep focus while typing */ } save(); }
$('#teamSplit').onclick = function () {
  state.teamSplit = !state.teamSplit;
  if (state.teamSplit && state.team.length === 1) { state.team[0].areas = ['lead', 'pl', 'walks', 'res']; state.team.push({ role: 'Leading Teacher', name: '', areas: ['coach'] }); }
  paintTeam(); save();
};
$('#teamAdd').onclick = function () { state.team.push({ role: 'Leading Teacher', name: '', areas: [] }); paintTeam(); save(); var r = $$('#team .tm'); r[r.length - 1].querySelector('input[data-t="name"]').focus(); };

/* ---------- stage 4: preview, in-tool editing and suggested changes ---------- */
var openSec = { why: false, cyc: true, meas: false, act: false }, editing = { why: false, cyc: false, meas: false, act: false }, showAllActs = false, lastP = null, rerenderT = null;
function normEdits(e) { e = e || {}; var mv = {}; Object.keys(e.move || {}).forEach(function (k) { if (k.indexOf('c:') !== 0) mv[k] = e.move[k]; }); return { f: e.f || {}, cyc: e.cyc || {}, act: e.act || {}, add: e.add || [], move: mv, cl: e.cl || {} }; }
function fe(id) { return state.edits.f[id] = state.edits.f[id] || {}; }
function pct(v) { return v === null || v === undefined || v === '' ? '' : (typeof v === 'number' ? (v <= 1 ? Math.round(v * 100) + '%' : String(v)) : String(v)); }
function parseTarget(s) { s = String(s || '').trim(); if (!s) return null; var m = s.match(/^(\d+(?:\.\d+)?)\s*%$/); if (m) return +m[1] / 100; if (/^\d+(?:\.\d+)?$/.test(s)) return +s; return s; }
function countEdits() {
  var E = state.edits, n = { why: 0, cyc: Object.keys(E.cyc).length, meas: 0, act: Object.keys(E.act).length + E.add.length };
  Object.keys(E.f).forEach(function (k) { var x = E.f[k]; if (typeof x.why === 'string' || x.toa || (x.ev && x.ev.length)) n.why++; if (x.measures) n.meas++; if (x.cyc && x.cyc.length) n.cyc++; });
  return n;
}
function tidyF(id) { var x = state.edits.f[id]; if (x && !x.toa && typeof x.why !== 'string' && !x.measures && !(x.ev && x.ev.length) && !(x.cyc && x.cyc.length)) delete state.edits.f[id]; }
function closeEditors() { Object.keys(editing).forEach(function (k) { editing[k] = false; }); }
function edited() { save(); clearTimeout(rerenderT); rerenderT = setTimeout(function () { build(true); }, 350); }

function build(keepEditors) {
  var a = answers(), p = P.plan(a); lastP = p;
  if (!p) { renderReview(null); renderAp(null); paintAdjust(); $('#tlCards').innerHTML = ''; $('#planTitle').textContent = 'Your plan'; $('#planLead').textContent = 'Choose a focus first.'; $('#timeline').innerHTML = ''; ['ideas', 'suggest', 'whyBody', 'cycBody', 'measBody', 'actBody'].forEach(function (i) { $('#' + i).innerHTML = ''; }); return; }
  var school = a.school || '[School name]';
  $('#planTitle').textContent = p.F.map(function (f) { return f.t; }).join(' + ');
  $('#planLead').textContent = school + ' · ' + planSpan(p) + ' · led by ' + p.lead + (a.kis ? ' · KIS: ' + a.kis : '');
  var visits = p.walks.length * Math.max(p.classes, 1);
  $('#stats').innerHTML = [[p.cycles.length, 'cycles'], [p.meetings.length, 'meetings'], [p.walks.length, p.mode === 'check' ? 'evidence checks' : 'learning walks'], [p.classes ? visits : '–', 'classroom visits'], [p.actions.filter(function (x) { return !x.band; }).length, 'actions']]
    .map(function (x) { return '<div class="stat"><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('');
  $('#suggest').innerHTML = p.suggest.length ? '<h3>Consider adding</h3><div class="sugg">' + p.suggest.map(function (id) { return '<button data-add="' + id + '" title="' + esc(P.BYID[id].d) + '">+ ' + esc(P.BYID[id].t) + '</button>'; }).join('') + '</div><div class="hint">Adding one makes it a second focus in this plan. Most schools build it as its own tracker instead: open a new plan after downloading this one.</div>' : '';
  $$('[data-add]').forEach(function (b) { b.onclick = function () { toggleFocus(b.dataset.add); build(); }; });
  renderExp(p); renderTimeline(p); renderTlCards(p); renderReview(p); renderAp(p); paintAdjust();
  $('#planWarn').innerHTML = p.warnings.map(function (w) { return '<div class="warn">' + esc(w) + '</div>'; }).join('') + (p.meetings.some(function (m) { return m.opt; }) ? '<div class="hint">* optional meeting</div>' : '');
  renderIdeas(p, a);
  var n = countEdits();
  [['why', renderWhy], ['cyc', renderCyc], ['meas', renderMeas], ['act', renderAct]].forEach(function (s) {
    var head = $('#sec-' + s[0]);
    head.querySelector('.edited').textContent = n[s[0]] ? n[s[0]] + ' edited' : '';
    head.querySelector('.edited').classList.toggle('hide', !n[s[0]]);
    head.querySelector('[data-reset]').classList.toggle('hide', !n[s[0]]);
    head.querySelector('[data-edit]').textContent = editing[s[0]] ? 'Done' : 'Edit';
    head.querySelector('[data-edit]').setAttribute('aria-pressed', editing[s[0]]);
    head.classList.toggle('is-editing', editing[s[0]]);
    if (editing[s[0]]) openSec[s[0]] = true;
    head.querySelector('[data-tog]').setAttribute('aria-expanded', openSec[s[0]]);
    $('#' + s[0] + 'Body').classList.toggle('closed', !openSec[s[0]]);
    if (!(keepEditors && editing[s[0]])) s[1](p);
  });
  var mv = Object.keys(state.edits.move).length, tot = n.why + n.cyc + n.meas + n.act + mv;
  $('#editNote').textContent = tot ? 'Your ' + tot + ' edit' + (tot > 1 ? 's are' : ' is') + ' included in the Excel tracker.' : 'Use Edit on any section below. Changes show straight away and go into the Excel tracker.';
  var sh = ['Read Me', 'Dashboard', 'Plan', 'Actions', 'Meetings', 'Cycles', p.walkName + (p.otr ? ' (OTR tally)' : '')];
  if (p.coach !== 'none') sh.push('Coaching'); p.F.forEach(function (f) { (f.extras || []).forEach(function (x) { sh.push(x.name); }); }); sh.push('Term Dates');
  $('#sheets').innerHTML = sh.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('');
  glossAll(); banner($('#t4').classList.contains('on'));
}

function T_has(p, t) { return p.allTerms.indexOf(t) >= 0; }
function planSpan(p) {
  var s = p.start && p.start.date && p.start.w > 1 ? P.termLabel(p.terms[0].k) + ' Week ' + p.start.w : P.termLabel(p.terms[0].k);
  var e = p.endW ? P.termLabel(p.terms[p.terms.length - 1].k) + ' Week ' + p.endW : P.termLabel(p.terms[p.terms.length - 1].k);
  var d0 = p.start && p.start.date && !p.start.moved && p.start.d ? p.start.d : (p.start && p.start.w > 1 ? P.wkDate(p.terms[0], p.start.w) : p.terms[0].first);
  return 'from ' + dfmt(d0) + ' ' + d0.getUTCFullYear() + ' (' + s + ') to ' + e;
}
function renderTimeline(p) {
  var lanes = { prep: {}, cyc: {}, meet: {}, walk: {}, coach: {}, ev: {} };
  function setL(k, t, w, span, txt, cls, d) { lanes[k][t.k + '|' + w] = { span: span, txt: txt, cls: cls, d: d }; }
  if (p.exploreTerm && T_has(p, p.exploreTerm)) setL('prep', p.exploreTerm, 1, p.exploreW, 'Explore', 'k-explore');
  if (p.prepTerm) setL('prep', p.prepTerm, Math.max(1, p.prepTerm.weeks - 2), 3, (p.needCurric ? 'Agree curriculum · ' : '') + 'Plan · Resources', 'k-prep');
  else setL('prep', p.terms[0], 1, 2, 'Prepare', 'k-prep');
  p.cycles.forEach(function (c) {
    var done = c.status === 'done', cls = done ? 'k-cyc done' : ((p.F.length > 1 && c.f.id !== p.F[0].id) ? 'k-cyc2' : 'k-cyc');
    c.parts.forEach(function (pt) {
      var txt = (done ? '✓ ' : '') + c.id + ' ' + (pt.first ? c.n : c.n + ' (continues)') + (done && pt.first ? ' (done)' : '');
      var drag = { kind: 'cyc', ref: 'c:' + c.key, ckey: c.key, tk: c.term.k, w1: c.w1, w2: c.w2, weeks: c.term.weeks, moved: c.moved, name: c.id, nodrag: done || !!c.t2 };
      setL('cyc', pt.term, pt.w1, pt.w2 - pt.w1 + 1, txt, cls, drag);
    });
    var cp = c.parts[0];
    if (p.coach !== 'none' && c.weeks >= 3 && cp.w2 - cp.w1 >= 1) setL('coach', cp.term, cp.w1 + 1, Math.max(1, c.t2 ? cp.w2 - cp.w1 : cp.w2 - cp.w1 - 1), p.coach === 'opt' ? 'Optional coaching' : 'Coaching cycle', done ? 'k-coach done' : 'k-coach');
  });
  p.meetings.forEach(function (m) { setL('meet', m.term, m.w, 1, 'M' + m.no + (m.opt ? '*' : ''), 'k-meet', { kind: 'pt', ref: m.ref, moved: m.moved, name: 'Meeting ' + m.no }); });
  p.walks.forEach(function (w) { setL('walk', w.term, w.w, 1, w.cyc === 'Baseline' ? 'Base' : w.cyc, 'k-walk', { kind: 'pt', ref: w.ref, moved: w.moved, name: (w.cyc === 'Baseline' ? 'Baseline ' : w.cyc + ' ') + p.walkWord }); });
  p.events.forEach(function (e) { setL('ev', e.term, e.w1, e.w2 - e.w1 + 1, e.t, 'k-event'); });
  var T = p.allTerms, TODAY = todayPos(), gOff = {}, acc = 0, stacked = tlView === 'stack';
  T.forEach(function (t) { gOff[t.k] = acc; acc += t.weeks; });
  var LANES = [['Prepare', 'prep'], ['Cycles', 'cyc'], ['Meetings', 'meet'], [p.mode === 'check' ? 'Checks' : 'Walks', 'walk'], ['Coaching', 'coach'], ['Key dates', 'ev']].filter(function (L) { return !(L[1] === 'coach' && p.coach === 'none') && !(L[1] === 'ev' && !p.events.length) && !(stacked && L[1] === 'prep'); });
  function wkCell(t, i) { var tw = TODAY.t === t && TODAY.inTerm && TODAY.w === i; return '<th class="wk' + (tw ? ' today' : '') + '" data-tk="' + t.k + '" data-w="' + i + '" data-gi="' + (gOff[t.k] + i - 1) + '"' + (tw ? ' title="This week"' : '') + '>' + i + '</th>'; }
  function laneCells(L, t, pad) {
    var out = '', w = 1;
    if (stacked && L[1] === 'cyc' && t === p.prepTerm) { var ps = Math.max(1, t.weeks - 2); if (p.exploreTerm === t && p.exploreW < ps) { out += '<td class="c" colspan="' + p.exploreW + '"><span class="chip k-explore" title="Explore: need, evidence, readiness, decision">Explore</span></td>'; w = p.exploreW + 1; } while (w < ps) { out += '<td class="c"></td>'; w++; } out += '<td class="c" colspan="' + (t.weeks - ps + 1) + '"><span class="chip k-prep" title="Prepare">' + esc((p.needCurric ? 'Agree curriculum · ' : '') + 'Plan · Resources') + '</span></td>'; w = t.weeks + 1; }
    while (w <= t.weeks) { var it = lanes[L[1]][t.k + '|' + w]; if (it) { var sp = Math.min(it.span, t.weeks - w + 1), d = it.d, attr = '';
      if (d) attr = ' tabindex="0" role="button" data-kind="' + d.kind + '" data-ref="' + esc(d.ref) + '"' + (d.kind === 'cyc' ? ' data-ckey="' + esc(d.ckey) + '" data-tk="' + d.tk + '" data-w1="' + d.w1 + '" data-w2="' + d.w2 + '" data-weeks="' + d.weeks + '"' : '') + ' aria-label="' + esc(d.name) + ', ' + esc(P.termLabel(t.k)) + ' week ' + w + (d.kind === 'cyc' ? ' to ' + d.w2 + '. Enter to edit its weeks and look-fors' + (d.nodrag ? '' : '; arrow keys move it, Shift and arrow keys change the end') : '. Use arrow keys to move') + '."';
      var tipTx = d ? (d.kind === 'cyc' ? ' – click to change its weeks and look-fors' + (d.nodrag ? '' : '; drag to move or drag an end to resize') : ' – drag to move') : '';
      out += '<td class="c" colspan="' + sp + '"><span class="chip ' + it.cls + (d && !d.nodrag ? ' drag' : '') + (d && d.kind === 'cyc' ? ' cedit' : '') + (d && d.moved ? ' moved' : '') + '"' + attr + ' title="' + esc(it.txt) + (d && d.moved ? ' (changed)' : '') + tipTx + '">' + esc(it.txt) + '</span></td>'; w += sp; } else { out += '<td class="c"></td>'; w++; } }
    return out + pad;
  }
  var h;
  if (stacked) {
    var MAXW = Math.max.apply(null, T.map(function (t) { return t.weeks; }));
    h = T.map(function (t) {
      var extra = MAXW - t.weeks, wk = '';
      for (var i = 1; i <= t.weeks; i++) wk += wkCell(t, i);
      for (var j = t.weeks + 1; j <= MAXW; j++) wk += '<th class="wk off" aria-hidden="true">' + j + '</th>';
      return '<div class="tstack"><div class="tsh"><b>' + esc(P.termLabel(t.k)) + '</b>' + (t === p.prepTerm ? '<span class="tsp">Prepare</span>' : '') + '<span>' + dfmt(t.first) + ' – ' + dfmt(t.last) + ' · ' + t.weeks + ' weeks' + (t.est ? ' · dates estimated' : '') + '</span></div>' +
        '<table><tr><th class="corner"></th>' + wk + '</tr>' + LANES.map(function (L, li) {
          var pad = extra ? (li === 0 ? '<td class="hol" colspan="' + extra + '" rowspan="' + LANES.length + '">Holidays</td>' : '') : '';
          return '<tr><td class="lane">' + L[0] + '</td>' + laneCells(L, t, pad) + '</tr>';
        }).join('') + '</table></div>';
    }).join('');
  } else {
    h = '<table><tr><th class="corner" rowspan="2"></th>' + T.map(function (t) { return '<th class="term" colspan="' + t.weeks + '">' + P.termLabel(t.k) + (t === p.prepTerm ? ' (prepare)' : '') + (t.est ? ' *' : '') + '</th>'; }).join('') + '</tr><tr>' + T.map(function (t) { var s = ''; for (var i = 1; i <= t.weeks; i++) s += wkCell(t, i); return s; }).join('') + '</tr>' +
      LANES.map(function (L) { return '<tr><td class="lane">' + L[0] + '</td>' + T.map(function (t) { return laneCells(L, t, ''); }).join('') + '</tr>'; }).join('') + '</table>';
  }
  $('#timeline').classList.toggle('stacked', stacked);
  $$('[data-tlv]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tlv === tlView); });
  var tl = $('#timeline'), sx = tl.scrollLeft;
  tl.innerHTML = h; tl.scrollLeft = stacked ? 0 : sx;
  var nMv = Object.keys(state.edits.move).length + Object.keys(state.edits.cl || {}).length;
  $('#tlReset').classList.toggle('hide', !nMv); $('#tlUndo').classList.toggle('hide', !mvHist.length);
  $('#tlHint').textContent = nMv ? nMv + ' change' + (nMv > 1 ? 's' : '') + ' to the timeline (dashed outline). Later cycles, meetings, actions and the Excel tracker follow.' : 'Click a cycle to change its start, length, name or look-fors. Drag meetings, walks and cycles to move them, or drag either end of a cycle to change its length.';
  bindDrag(p);
  $$('#timeline .chip.cedit').forEach(function (el) { if (!el.classList.contains('drag')) { el.onclick = function () { openCycPop(el.dataset.ckey, el); }; el.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCycPop(el.dataset.ckey, el); } }; } });
  if (focusRef) { var f = tl.querySelector('[data-ref="' + focusRef + '"]'); if (f) f.focus({ preventScroll: true }); focusRef = null; }
}

/* drag and keyboard moves on the timeline */
var tlView = (function () { try { return localStorage.getItem('implTlView') || 'stack'; } catch (e) { return 'stack'; } })();
$$('[data-tlv]').forEach(function (b) { b.onclick = function () { tlView = b.dataset.tlv; try { localStorage.setItem('implTlView', tlView); } catch (e) {} if (lastP) renderTimeline(lastP); }; });
var mvHist = [], drag = null, focusRef = null, tip = null;
function weekCells() { return $$('#timeline th.wk[data-gi]').map(function (th) { var r = th.getBoundingClientRect(), tr = th.closest('table').getBoundingClientRect(); return { tk: th.dataset.tk, w: +th.dataset.w, gi: +th.dataset.gi, left: r.left, right: r.right, top: r.top, btop: tr.top, bbot: tr.bottom, el: th }; }).sort(function (x, y) { return x.gi - y.gi; }); }
function cellAt(cells, x, y) { var pool = cells; if (y !== undefined && $('#timeline').classList.contains('stacked')) { var inB = cells.filter(function (c) { return y >= c.btop && y <= c.bbot; }); if (!inB.length) { var by = 1e9; cells.forEach(function (c) { var d = Math.min(Math.abs(y - c.btop), Math.abs(y - c.bbot)); if (d < by) by = d; }); inB = cells.filter(function (c) { return Math.min(Math.abs(y - c.btop), Math.abs(y - c.bbot)) === by; }); } pool = inB; } var best = pool[0], bd = 1e9; pool.forEach(function (c) { var d = x < c.left ? c.left - x : (x > c.right ? x - c.right : 0); if (d < bd) { bd = d; best = c; } }); return best; }
function commitMove(ref, val) {
  if (lastP && val.tk) {
    var list = ref.charAt(0) === 'm' ? lastP.meetings : lastP.walks, clash = list.filter(function (x) { return x.ref !== ref && x.term.k === val.tk && x.w === val.w; })[0];
    if (clash) { toast('There is already ' + (ref.charAt(0) === 'm' ? 'a meeting' : 'a ' + lastP.walkWord) + ' in ' + val.tk + ', Week ' + val.w + '. Choose another week.'); build(true); return; }
  }
  histPush();
  state.edits.move[ref] = val; focusRef = ref; save(); build(true);
}
function histPush() { mvHist.push(JSON.stringify({ move: state.edits.move, cl: state.edits.cl || {} })); if (mvHist.length > 50) mvHist.shift(); }
function commitCyc(key, ov, full) {
  histPush(); var cl = state.edits.cl = state.edits.cl || {};
  if (ov === null) delete cl[key]; else cl[key] = ov;
  focusRef = 'c:' + key; save(); build(!full);
}
function cycTarget(el, mode, delta) {
  var w1 = +el.dataset.w1, w2 = +el.dataset.w2, W = +el.dataset.weeks, len = w2 - w1, m = MINW - 1;
  if (mode === 'move') { var n1 = Math.max(1, Math.min(w1 + delta, W - len)); return { w1: n1, w2: n1 + len }; }
  if (mode === 'l') return { w1: Math.max(1, Math.min(w1 + delta, w2 - m)), w2: w2 };
  return { w1: w1, w2: Math.max(w1 + m, Math.min(w2 + delta, W)) };
}
function cycDrop(el, t) { commitCyc(el.dataset.ckey, { tk: el.dataset.tk, w: t.w1, len: t.w2 - t.w1 + 1 }); }
function bindDrag(p) {
  $$('#timeline .chip.drag').forEach(function (el) {
    el.onpointerdown = function (e) {
      if (e.button !== 0) return; e.preventDefault(); el.setPointerCapture(e.pointerId);
      var r = el.getBoundingClientRect(), mode = 'move', cells = weekCells();
      if (el.dataset.kind === 'cyc') { if (e.clientX - r.left < 10) mode = 'l'; else if (r.right - e.clientX < 10) mode = 'r'; }
      if (el.dataset.kind === 'cyc') cells = cells.filter(function (q) { return q.tk === el.dataset.tk; });
      var st = cellAt(cells, e.clientX, e.clientY);
      drag = { el: el, mode: mode, cells: cells, start: st, cur: st, w0: r.width, moved: false };
      el.classList.add('dragging');
    };
    el.onpointermove = function (e) {
      if (!drag || drag.el !== el) { if (el.dataset.kind === 'cyc') { var r = el.getBoundingClientRect(); el.style.cursor = (e.clientX - r.left < 10 || r.right - e.clientX < 10) ? 'ew-resize' : ''; } return; }
      var c = cellAt(drag.cells, e.clientX, el.dataset.kind === 'cyc' ? undefined : e.clientY), dx = c.left - drag.start.left, dy = c.top - drag.start.top; drag.cur = c; if (c !== drag.start) drag.moved = true;
      if (el.dataset.kind === 'cyc' && c.tk !== drag.start.tk) { c = drag.start; dx = 0; dy = 0; drag.cur = c; }
      if (drag.mode === 'move') el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      else if (drag.mode === 'l') { el.style.transform = 'translateX(' + dx + 'px)'; el.style.width = Math.max(18, drag.w0 - dx) + 'px'; }
      else el.style.width = Math.max(18, drag.w0 + dx) + 'px';
      drag.cells.forEach(function (q) { q.el.classList.toggle('tgt', q === c); });
      if (!tip) { tip = document.createElement('div'); tip.className = 'tlnote'; document.body.appendChild(tip); }
      var txt = c.tk + ', Wk ' + c.w;
      if (el.dataset.kind === 'cyc') { var tg = cycTarget(el, drag.mode, c.gi - drag.start.gi); txt = el.dataset.tk + ', Wks ' + tg.w1 + '–' + tg.w2 + (c.tk !== el.dataset.tk ? ' (cycles stay in their term)' : ''); }
      tip.textContent = txt; tip.style.left = (e.clientX + 12) + 'px'; tip.style.top = (e.clientY - 30) + 'px'; tip.style.display = 'block';
    };
    el.onpointerup = el.onpointercancel = function () {
      if (!drag || drag.el !== el) return;
      var d = drag; drag = null; if (tip) tip.style.display = 'none';
      d.cells.forEach(function (q) { q.el.classList.remove('tgt'); });
      el.classList.remove('dragging'); el.style.transform = ''; el.style.width = '';
      if (!d.moved) { if (el.dataset.kind === 'cyc') openCycPop(el.dataset.ckey, el); return; }
      if (el.dataset.kind === 'cyc') cycDrop(el, cycTarget(el, d.mode, d.cur.gi - d.start.gi));
      else commitMove(el.dataset.ref, { tk: d.cur.tk, w: d.cur.w });
    };
    el.onkeydown = function (e) {
      if (el.dataset.kind === 'cyc' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openCycPop(el.dataset.ckey, el); return; }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault();
      var dlt = e.key === 'ArrowLeft' ? -1 : 1;
      if (el.dataset.kind === 'cyc') { cycDrop(el, cycTarget(el, e.shiftKey ? 'r' : 'move', dlt)); return; }
      var cells = weekCells(), r = el.getBoundingClientRect(), cur = cellAt(cells, r.left + r.width / 2, r.top + r.height / 2), nx = cells.filter(function (q) { return q.gi === cur.gi + dlt; })[0];
      if (nx) commitMove(el.dataset.ref, { tk: nx.tk, w: nx.w });
    };
  });
}
$('#tlUndo').onclick = function () { if (!mvHist.length) return; var h = JSON.parse(mvHist.pop()); if (h && h.move) { state.edits.move = h.move; state.edits.cl = h.cl || {}; } else state.edits.move = h; save(); build(); toast('Change undone.'); };
$('#tlReset').onclick = function () { histPush(); state.edits.move = {}; state.edits.cl = {}; closeCycPop(); save(); build(); toast('Timeline reset to the generated plan. Undo brings your moves back.'); };

/* ---------- changing a cycle's weeks and look-fors (timeline click and Cycles editor) ---------- */
var MINW = 4, MAXW = 20;
function cycEnd(p, tk, w, len) {
  var ts = p.terms, i = ts.map(function (t) { return t.k; }).indexOf(tk); if (i < 0) return '';
  var rem = len, cw = w;
  while (i < ts.length && rem > ts[i].weeks - cw + 1) { rem -= ts[i].weeks - cw + 1; i++; cw = 1; }
  if (i >= ts.length) return 'beyond the end of the plan';
  return ts[i].k + ', Week ' + (cw + rem - 1);
}
function weeksRow(p, c) {
  var ov = (state.edits.cl || {})[c.key];
  return '<div class="cwk"><label>Starts <select data-w="tk" aria-label="Start term">' + p.terms.map(function (t) { return '<option value="' + t.k + '"' + (t === c.term ? ' selected' : '') + '>' + P.termLabel(t.k) + '</option>'; }).join('') + '</select></label>' +
    '<label>Week <input type="number" data-w="w" min="1" max="11" value="' + c.w1 + '" aria-label="Start week"></label>' +
    '<label>Length <input type="number" data-w="len" min="' + MINW + '" max="' + MAXW + '" value="' + c.weeks + '" aria-label="Length in weeks"> weeks</label>' +
    '<span class="cwkend">Ends ' + esc(c.endTerm.k + ', Week ' + c.e2) + '</span>' + (ov ? '<button type="button" class="linkbtn" data-w="reset">Back to the generated weeks</button>' : '') + '</div>';
}
function bindWeeksRow(box, key, done) {
  var row = box.querySelector('.cwk'); if (!row) return;
  function cur() { return { tk: row.querySelector('[data-w="tk"]').value, w: Math.max(1, +row.querySelector('[data-w="w"]').value || 1), len: Math.max(MINW, Math.min(MAXW, +row.querySelector('[data-w="len"]').value || MINW)) }; }
  function preview() { var o = cur(), e = row.querySelector('.cwkend'); if (e && lastP) e.textContent = 'Ends ' + cycEnd(lastP, o.tk, o.w, o.len); }
  row.querySelectorAll('select,input').forEach(function (i) { i.oninput = preview; if (done) i.onchange = function () { done(cur()); }; });
  var rs = row.querySelector('[data-w="reset"]'); if (rs) rs.onclick = function () { if (done) done(null); else { row.dataset.reset = '1'; } };
  row.cur = cur;
}
function closeCycPop() { var b = $('#cycPop'); if (b) b.remove(); }
function openCycPop(key, anchor) {
  closeCycPop(); var p = lastP; if (!p) return;
  var c = p.cycles.filter(function (x) { return x.key === key; })[0]; if (!c) return;
  var box = document.createElement('div'); box.id = 'cycPop'; box.className = 'cycpop'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Change ' + c.id);
  box.innerHTML = '<div class="cph"><b>' + esc(c.id) + '</b><span>' + esc(c.whenLong) + '</span><button type="button" class="cpx" aria-label="Close">×</button></div>' +
    weeksRow(p, c) + '<div class="hint" style="margin:2px 0 8px">Later cycles move along to fit. Lengths can be ' + MINW + ' to ' + MAXW + ' weeks.</div>' +
    '<label class="f">Cycle name</label><input type="text" data-p="n" value="' + esc(c.n) + '">' +
    '<label class="f" style="margin-top:8px">Look-fors</label>' + c.lf.map(function (l, i) { return '<div class="lf"><span>LF' + (i + 1) + '</span><input type="text" data-p="lf" data-i="' + i + '" value="' + esc(l) + '"></div>'; }).join('') +
    '<div class="cpf"><button type="button" class="btn sm" data-p="apply">Apply</button><button type="button" class="btn ghost sm" data-p="close">Cancel</button><span class="sp"></span><button type="button" class="linkbtn" data-p="steps">Edit codified steps</button>' + (/^fill:/.test(c.key) ? '' : '<button type="button" class="linkbtn danger" data-p="del">Remove cycle</button>') + '</div>';
  document.body.appendChild(box);
  var r = anchor.getBoundingClientRect(), bw = box.offsetWidth, bh = box.offsetHeight;
  var x = Math.max(8, Math.min(r.left, window.innerWidth - bw - 8)), y = r.bottom + 6; if (y + bh > window.innerHeight - 8) y = Math.max(8, r.top - bh - 6);
  box.style.left = x + 'px'; box.style.top = y + 'px';
  bindWeeksRow(box, key, null);
  var row = box.querySelector('.cwk'), start0 = JSON.stringify(row.cur());
  box.querySelector('.cpx').onclick = box.querySelector('[data-p="close"]').onclick = function () { closeCycPop(); anchor.focus && anchor.focus(); };
  box.querySelector('[data-p="steps"]').onclick = function () { closeCycPop(); openSection('cyc'); };
  var pd = box.querySelector('[data-p="del"]'); if (pd) pd.onclick = function () { if (c.own) { closeCycPop(); delOwn(c.f.id, c.own); } else delCyc(key); };
  box.querySelector('[data-p="apply"]').onclick = function () {
    var o = c.orig, e = state.edits.cyc[key] = state.edits.cyc[key] || {}, nm = box.querySelector('[data-p="n"]').value;
    if (nm.trim() && nm !== o.n) e.n = nm; else delete e.n;
    var lf = $$('#cycPop [data-p="lf"]').map(function (i, j) { return i.value.trim() && i.value !== o.lf[j] ? i.value : null; });
    if (lf.some(function (v) { return v; })) e.lf = lf; else delete e.lf;
    if (!e.n && !e.s && !e.lf) delete state.edits.cyc[key];
    var reset = row.dataset.reset === '1', now = row.cur(), changed = JSON.stringify(now) !== start0;
    closeCycPop();
    if (reset) commitCyc(key, null);
    else if (changed) commitCyc(key, now);
    else { save(); build(true); }
    toast(changed || reset ? c.id + ' updated. Later cycles, meetings and the tracker follow.' : c.id + ' updated.');
  };
  var first = box.querySelector('select'); if (first) first.focus();
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeCycPop(); });
document.addEventListener('pointerdown', function (e) { var b = $('#cycPop'); if (b && !b.contains(e.target) && !(e.target.closest && e.target.closest('.chip.cedit'))) closeCycPop(); });

/* Why and Theory of Action */
function renderWhy(p) {
  var ed = editing.why;
  $('#whyBody').innerHTML = p.F.map(function (f) {
    var T = P.BYID[f.id], lbl = ['If', 'Then', 'As a result'];
    if (!ed) return '<div class="card why">' + (p.F.length > 1 ? '<div class="ft">' + esc(f.t) + '</div>' : '') + '<p>' + esc(f.why) + '</p>' + (f.ev && f.ev.length ? '<div class="evh">Our evidence</div>' + (f.ev && f.ev.length ? '<ul class="evl">' + f.ev.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') : '') + (T.vtlm ? '<div class="vtlrow"><b>VTLM 2.0</b>' + T.vtlm.map(function (e) { return '<span><i>' + esc(e[0]) + '</i> ' + esc(e[1].join(', ')) + '</span>'; }).join('') + (T.vtlmNote ? '<span class="hint" style="margin:0">' + esc(T.vtlmNote) + '</span>' : '') + '</div>' : '') + '<dl class="toa">' + f.toa.map(function (x, i) { return '<dt>' + lbl[i] + '</dt><dd>' + esc(x) + (x !== T.toa[i] ? ' <span class="pill">Edited</span>' : '') + '</dd>'; }).join('') + '</dl></div>';
    return '<div class="card why">' + (p.F.length > 1 ? '<div class="ft">' + esc(f.t) + '</div>' : '') +
      '<label class="f">Why this focus</label><textarea data-why="' + f.id + '" rows="3">' + esc(f.why) + '</textarea>' +
      '<label class="f">Our evidence <span class="hint" style="font-weight:400">(your own data points, e.g. "42% of Year 7s below benchmark in PAT Reading")</span></label>' +
      ((state.edits.f[f.id] || {}).ev || []).map(function (x, i) { return '<div class="evrow"><input type="text" data-ev="' + f.id + '" data-i="' + i + '" value="' + esc(x) + '" aria-label="Evidence point"><button type="button" class="btn ghost sm" data-evdel="' + f.id + '" data-i="' + i + '">Remove</button></div>'; }).join('') +
      '<button type="button" class="btn ghost sm" data-evadd="' + f.id + '">+ Add evidence</button>' +
      f.toa.map(function (x, i) { return '<label class="f">' + lbl[i] + '</label><textarea data-toa="' + f.id + '" data-i="' + i + '" rows="2">' + esc(x) + '</textarea>'; }).join('') +
      '<div class="hint">Tip: name your students, your data and what teachers will do, e.g. "If every Year 3–6 teacher uses mini whiteboards daily…".</div></div>';
  }).join('');
  if (!ed) return;
  $$('[data-ev]').forEach(function (t) { t.oninput = function () { fe(t.dataset.ev).ev[+t.dataset.i] = t.value; edited(); }; });
  $$('[data-evdel]').forEach(function (b) { b.onclick = function () { var x = fe(b.dataset.evdel); x.ev.splice(+b.dataset.i, 1); if (!x.ev.length) delete x.ev; tidyF(b.dataset.evdel); save(); build(); }; });
  $$('[data-evadd]').forEach(function (b) { b.onclick = function () { var id = b.dataset.evadd, x = fe(id); (x.ev = x.ev || []).push(''); save(); build(); var t = $$('[data-ev="' + id + '"]'); if (t.length) t[t.length - 1].focus(); }; });
  $$('[data-why]').forEach(function (t) { t.oninput = function () { var id = t.dataset.why, T = P.BYID[id], x = fe(id); if (t.value.trim() && t.value !== T.why) x.why = t.value; else delete x.why; tidyF(id); edited(); }; });
  $$('[data-toa]').forEach(function (t) { t.oninput = function () {
    var id = t.dataset.toa, i = +t.dataset.i, T = P.BYID[id], x = fe(id); x.toa = x.toa || [null, null, null];
    x.toa[i] = (t.value.trim() && t.value !== T.toa[i]) ? t.value : null; if (!x.toa.some(function (v) { return v; })) delete x.toa; tidyF(id); edited(); }; });
}

/* Cycles and look-fors */
var cycOrig = {};
function renderCyc(p) {
  var ed = editing.cyc; cycOrig = {};
  p.cycles.forEach(function (c) { cycOrig[c.key] = c.orig; });
  if (!ed) {
    $('#cycBody').innerHTML = '<table class="list"><tr><th>Cycle</th><th>When</th><th>Focus and codified steps</th><th>Look-fors</th></tr>' + p.cycles.map(function (c) {
      return '<tr><td><b>' + c.id + '</b>' + (c.own ? '<div><span class="pill">Added</span></div>' : c.edited ? '<div><span class="pill">Edited</span></div>' : '') + '</td><td>' + esc(c.whenLong) + '<div class="hint">' + (c.meeting ? 'Launch: ' + c.meeting.label : 'Launch: briefing') + '</div></td><td><b>' + esc(c.n) + '</b>' + (p.F.length > 1 ? ' <span class="hint">(' + esc(c.f.t) + ')</span>' : '') + '<div class="hint">' + esc(c.s) + '</div></td><td>' + c.lf.map(function (l, i) { return 'LF' + (i + 1) + ' ' + esc(l); }).join('<br>') + '</td></tr>';
    }).join('') + '</table>' + (p.leftover.length ? '<div class="hint">Not in this timeline (next plan): ' + esc(p.leftover.map(function (x) { return x.c.n; }).join('; ')) + '</div>' : '');
    return;
  }
  $('#cycBody').innerHTML = p.cycles.map(function (c) {
    var src = c.own ? ownSrc(c.f.id, c.own) || {} : null, vn = src ? src.n || '' : c.n, vs = src ? src.s || '' : c.s;
    return '<div class="card ecyc' + (c.own ? ' own' : '') + '" data-key="' + esc(c.key) + '"' + (c.own ? ' data-own="' + esc(c.f.id + '|' + c.own) + '"' : '') + '><div class="ehead"><b>' + c.id + '</b>' + (c.own ? '<span class="pill">Added</span>' : '') + '<span class="hint">' + esc(c.whenLong) + (p.F.length > 1 ? ' · ' + esc(c.f.t) : '') + '</span>' + (c.edited && !c.own ? '<button class="btn ghost sm" data-cycreset>Undo changes</button>' : '') + (c.own ? '<button class="btn ghost sm" data-owndel>Remove cycle</button>' : /^fill:/.test(c.key) ? '' : '<button class="btn ghost sm" data-cycdel>Remove cycle</button>') + '</div>' +
      weeksRow(p, c) +
      '<div class="g2"><div><label class="f">Cycle name</label><input type="text" data-c="n" value="' + esc(vn) + '"' + (src ? ' placeholder="e.g. Think, pair, share"' : '') + '><label class="f">Codified steps</label><textarea data-c="s" rows="4"' + (src ? ' placeholder="What teachers do the same way every time"' : '') + '>' + esc(vs) + '</textarea></div>' +
      '<div><label class="f">Look-fors (what a walk will see)</label>' + c.lf.map(function (l, i) { var v = src ? ((src.lf || [])[i] || '') : l; return '<div class="lf"><span>LF' + (i + 1) + '</span><input type="text" data-c="lf" data-i="' + i + '" value="' + esc(v) + '"' + (src ? ' placeholder="' + esc(l) + '"' : '') + '></div>'; }).join('') + '</div></div></div>';
  }).join('') + cycRemoved(p) + ownLeft(p) + ownAdd(p) + '<div class="hint">Keep look-fors observable in a 5–10 minute visit. They become the LF1–LF4 columns on the ' + esc(p.walkName) + ' sheet.</div>';
  $$('[data-ownl]').forEach(function (b) { b.onclick = function () { var v = b.dataset.ownl.split('|'); delOwn(v[0], v[1]); }; });
  $$('.ownadd').forEach(function (box) { box.querySelector('button').onclick = function () {
    var id = box.dataset.f, after = box.querySelector('select').value, x = fe(id), uid = 'u' + Date.now().toString(36).slice(-5);
    (x.cyc = x.cyc || []).push({ id: uid, n: '', s: '', lf: ['', '', '', ''], after: after === 'end' ? null : (/^-?\d+$/.test(after) ? +after : after) });
    save(); build(); var c = $('.ecyc[data-own="' + id + '|' + uid + '"] [data-c="n"]'); if (c) { c.focus(); c.scrollIntoView({ block: 'center' }); } else toast('Cycle added, but it does not fit this timeline. Choose a longer plan or shorter cycles to include it.');
  }; });
  $$('.ecyc').forEach(function (box) {
    var key = box.dataset.key;
    if (box.dataset.own) {
      var ow = box.dataset.own.split('|'), src = ownSrc(ow[0], ow[1]);
      box.querySelectorAll('[data-c]').forEach(function (inp) { inp.oninput = function () { if (!src) return; var k = inp.dataset.c; if (k === 'lf') { src.lf = src.lf || ['', '', '', '']; src.lf[+inp.dataset.i] = inp.value; } else src[k] = inp.value; edited(); }; });
      box.querySelector('[data-owndel]').onclick = function () { delOwn(ow[0], ow[1]); };
      bindWeeksRow(box, key, function (ov) { commitCyc(key, ov, true); });
      return;
    }
    box.querySelectorAll('[data-c]').forEach(function (inp) { inp.oninput = function () {
      var o = cycOrig[key], e = state.edits.cyc[key] = state.edits.cyc[key] || {}, k = inp.dataset.c;
      if (k === 'lf') { e.lf = e.lf || [null, null, null, null]; var i = +inp.dataset.i; e.lf[i] = (inp.value.trim() && inp.value !== o.lf[i]) ? inp.value : null; if (!e.lf.some(function (v) { return v; })) delete e.lf; }
      else { if (inp.value.trim() && inp.value !== o[k]) e[k] = inp.value; else delete e[k]; }
      if (!e.n && !e.s && !e.lf) delete state.edits.cyc[key];
      edited(); }; });
    var r = box.querySelector('[data-cycreset]'); if (r) r.onclick = function () { delete state.edits.cyc[key]; save(); build(); };
    var rd = box.querySelector('[data-cycdel]'); if (rd) rd.onclick = function () { delCyc(key); };
    bindWeeksRow(box, key, function (ov) { commitCyc(key, ov, true); var f = $('.ecyc[data-key="' + key + '"] .cwk select'); if (f) f.focus(); });
  });
}

function ownSrc(id, uid) { var x = (state.edits.f[id] || {}).cyc || []; return x.filter(function (c) { return c.id === uid; })[0]; }
function delOwn(id, uid) { var x = fe(id); x.cyc = (x.cyc || []).filter(function (c) { return c.id !== uid; }); if (!x.cyc.length) delete x.cyc; if (state.edits.cl) delete state.edits.cl[id + ':u' + uid]; tidyF(id); save(); build(); toast('Cycle removed. Later cycles move up.'); }
/* added cycles that did not fit, and the add form for each focus */
/* remove a template cycle (kept in edits so it can be restored); the rest move up */
function delCyc(key) {
  var c = (lastP && lastP.cycles.filter(function (x) { return x.key === key; })[0]) || {};
  var e = state.edits.cyc[key] = state.edits.cyc[key] || {}; e.del = true; if (state.edits.cl) delete state.edits.cl[key];
  closeCycPop(); save(); build(); toast((c.id ? c.id + ' ' : '') + (c.n ? '(' + c.n + ') ' : '') + 'removed. Later cycles move up. Restore it from Cycles and look-fors.');
}
function cycRemoved(p) {
  var R = p.removed || []; if (!R.length) return '';
  setTimeout(function () { $$('[data-cycrest]').forEach(function (b) { b.onclick = function () { var e = state.edits.cyc[b.dataset.cycrest]; if (e) { delete e.del; if (!Object.keys(e).length) delete state.edits.cyc[b.dataset.cycrest]; } save(); build(); }; }); }, 0);
  return '<div class="card ownleft"><b>Removed cycles</b><div class="hint" style="margin:2px 0 6px">Not in the plan. Restore one to put it back in its place.</div>' + R.map(function (q) { return '<div class="evrow"><span>' + esc(q.n) + (p.F.length > 1 ? ' <span class="hint">(' + esc(q.f.t) + ')</span>' : '') + '</span><button type="button" class="btn ghost sm" data-cycrest="' + esc(q.key) + '">Restore</button></div>'; }).join('') + '</div>';
}
function ownLeft(p) {
  var l = p.leftover.filter(function (q) { return q.c.own; });
  return l.length ? '<div class="card ownleft"><b>Added cycles not in this timeline</b><div class="hint" style="margin:2px 0 6px">Choose a longer plan or shorter cycles in Key questions to bring them in.</div>' + l.map(function (q) { return '<div class="evrow"><span>' + esc(q.c.n) + (p.F.length > 1 ? ' <span class="hint">(' + esc(q.f.t) + ')</span>' : '') + '</span><button type="button" class="btn ghost sm" data-ownl="' + esc(q.f.id + '|' + q.c.own) + '">Remove</button></div>'; }).join('') + '</div>' : '';
}
function ownAdd(p) {
  return p.F.map(function (f) {
    var opts = [['-1', 'At the start']].concat(f.cycles.map(function (c, i) { return [c.own ? c.own : (c._k ? c._k.split(':')[1] : String(i)), 'After ' + c.n]; })).concat([['end', 'At the end']]);
    return '<div class="ownadd" data-f="' + f.id + '"><button type="button" class="btn ghost sm">+ Add a cycle' + (p.F.length > 1 ? ' to ' + esc(f.t) : '') + '</button><label class="hint">Place it <select aria-label="Where to place the new cycle">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === 'end' ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label></div>';
  }).join('');
}

/* Measures */
function renderMeas(p) {
  var ed = editing.meas;
  if (!ed) {
    $('#measBody').innerHTML = '<table class="list"><tr><th>Measure</th><th>How measured</th><th>Target</th></tr>' + p.F.map(function (f) {
      return (p.F.length > 1 ? '<tr class="band"><td colspan="3">' + esc(f.t) + '</td></tr>' : '') + f.measures.map(function (m) { return '<tr><td>' + esc(m[0]) + '</td><td>' + esc(m[1]) + '</td><td>' + (pct(m[2]) ? esc(pct(m[2])) : '<span class="hint">School to set from baseline</span>') + '</td></tr>'; }).join('');
    }).join('') + (p.F.some(function (f) { return f.measures.some(function (m) { return /^Fidelity across look-fors/i.test(m[0]); }); }) ? '' : '<tr><td>Fidelity across look-fors</td><td>' + esc(p.walkName) + '</td><td>80%</td></tr>') + '</table>';
    return;
  }
  $('#measBody').innerHTML = p.F.map(function (f) {
    return '<div class="card emeas" data-f="' + f.id + '">' + (p.F.length > 1 ? '<div class="ft">' + esc(f.t) + '</div>' : '') +
      '<div class="mrow mh"><span>Measure</span><span>How measured</span><span>Target</span><span></span></div>' +
      f.measures.map(function (m, i) { return '<div class="mrow" data-i="' + i + '"><input type="text" data-m="0" value="' + esc(m[0]) + '" aria-label="Measure"><input type="text" data-m="1" value="' + esc(m[1]) + '" aria-label="How measured"><input type="text" data-m="2" value="' + esc(pct(m[2])) + '" placeholder="e.g. 80% or 8" aria-label="Target"><button class="btn ghost sm" data-mdel aria-label="Remove measure">Remove</button></div>'; }).join('') +
      '<div class="row"><button class="btn ghost sm" data-madd>+ Add a measure</button>' + (state.edits.f[f.id] && state.edits.f[f.id].measures ? '<button class="btn ghost sm" data-mreset>Back to suggested measures</button>' : '') + '</div></div>';
  }).join('') + '<div class="hint">Targets: type a percentage (80%) or a number (8 OTR per minute). Leave blank for the school to set after the baseline. Fidelity across look-fors (80%) is always included.</div>';
  $$('.emeas').forEach(function (box) {
    var id = box.dataset.f;
    function cur() { return box.querySelectorAll('.mrow[data-i]').length ? Array.prototype.map.call(box.querySelectorAll('.mrow[data-i]'), function (r) { var q = r.querySelectorAll('input'); return [q[0].value, q[1].value, parseTarget(q[2].value)]; }) : []; }
    function store() { fe(id).measures = cur().filter(function (m) { return m[0].trim(); }); edited(); }
    box.querySelectorAll('input').forEach(function (i) { i.oninput = store; });
    box.querySelectorAll('[data-mdel]').forEach(function (b) { b.onclick = function () { b.parentNode.remove(); fe(id).measures = cur().filter(function (m) { return m[0].trim(); }); save(); build(); }; });
    box.querySelector('[data-madd]').onclick = function () { var m = cur(); m.push(['New measure', 'How it will be measured', null]); fe(id).measures = m; save(); build(); var last = $$('.emeas[data-f="' + id + '"] .mrow[data-i] input'); if (last.length) { last[last.length - 3].focus(); last[last.length - 3].select(); } };
    var rs = box.querySelector('[data-mreset]'); if (rs) rs.onclick = function () { delete fe(id).measures; tidyF(id); save(); build(); };
  });
}

/* Actions */
var actOrig = {};
function renderAct(p) {
  var ed = editing.act;
  if (!ed) {
    var rows = [], shown = 0, lim = showAllActs ? 1e9 : 25, total = p.actions.filter(function (x) { return !x.band; }).length;
    p.actions.forEach(function (x, j) { if (shown >= lim) return; if (x.band) { var nx = p.actions[j + 1]; rows.push('<tr class="band"><td colspan="4">' + esc(x.band) + (nx && !nx.band && !nx.added ? '<button type="button" class="linkbtn vadd noprint" data-vaddat="^' + esc(nx.id) + '">+ Add an action here</button>' : '') + '</td></tr>'); } else { shown++; rows.push('<tr><td>' + x.st + '</td><td>' + esc(x.tx) + (x.edited ? ' <span class="pill">Edited</span>' : '') + (x.added ? ' <span class="pill">Added</span>' : '') + '</td><td>' + esc(x.who).replace('U.L./Curric. Leader', '<span class="tag">U.L./Curric. Leader</span>') + '</td><td>' + x.term.k + ', Wk ' + x.w1 + (x.w2 !== x.w1 ? '–' + x.w2 : '') + '</td></tr>'); } });
    $('#actBody').innerHTML = '<table class="list"><tr><th>Stage</th><th>Action</th><th>Who</th><th>When</th></tr>' + rows.join('') + '</table>' + (total > 25 ? '<button class="btn ghost sm" id="actMore" style="margin-top:8px">' + (showAllActs ? 'Show fewer' : 'Show all ' + total + ' actions') + '</button>' : '');
    if ($('#actMore')) $('#actMore').onclick = function () { showAllActs = !showAllActs; renderAct(lastP); };
    $$('[data-vaddat]').forEach(function (b) { b.onclick = function () {
      var at = b.dataset.vaddat, ref = p.actions.filter(function (x) { return !x.band && x.id === at.slice(1); })[0] || {};
      state.edits.add.push({ st: ref.st || 'Deliver', tx: '', who: ref.who || p.lead, tk: ref.term ? ref.term.k : p.terms[0].k, w1: ref.w1 || 1, w2: ref.w2 || ref.w1 || 1, at: at });
      var n = state.edits.add.length - 1; editing.act = true; openSec.act = true; save(); build(); var t = $('.arow.add[data-ai="' + n + '"] textarea'); if (t) { t.focus(); t.scrollIntoView({ block: 'center' }); }
    }; });
    return;
  }
  /* list generated actions including ones the school removed, so they can be restored */
  var a = answers(), E = state.edits, a2 = {}; for (var k in a) a2[k] = a[k];
  var act2 = {}; Object.keys(E.act).forEach(function (id) { if (!E.act[id].del) act2[id] = E.act[id]; });
  a2.edits = { f: E.f, cyc: E.cyc, act: act2, add: [], move: E.move };
  var p2 = P.plan(a2); actOrig = {};
  var terms = (p.prepTerm ? [p.prepTerm] : []).concat(p.terms).concat(p.sustainTerm ? [p.sustainTerm] : []);
  var h = '<div class="hint">Change the wording or who is responsible, or remove an action. Use <b>+</b> on any row (or <b>+ Add here</b> on a heading) to add your own action in that spot. Dates come from the timeline; your own actions take the dates of the row you add them to, and you can change them.</div><div class="eacts">';
  function addRow(x, i) {
    return '<div class="arow add" data-ai="' + i + '"><select data-b="st" aria-label="Stage">' + ['Explore', 'Prepare', 'Deliver', 'Sustain'].map(function (s) { return '<option' + (x.st === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
      '<textarea data-b="tx" rows="2" placeholder="What needs to happen" aria-label="Action">' + esc(x.tx || '') + '</textarea>' +
      '<input type="text" data-b="who" value="' + esc(x.who || '') + '" placeholder="Who" aria-label="Who">' +
      '<span class="awhen"><select data-b="tk" aria-label="Term">' + terms.map(function (t) { return '<option value="' + t.k + '"' + (x.tk === t.k ? ' selected' : '') + '>' + t.k + '</option>'; }).join('') + '</select> Wk <input type="number" min="1" max="11" data-b="w1" value="' + (x.w1 || 1) + '" aria-label="From week"> – <input type="number" min="1" max="11" data-b="w2" value="' + (x.w2 || x.w1 || 1) + '" aria-label="To week"></span>' +
      '<button class="btn ghost sm" data-bdel>Remove</button></div>';
  }
  var placed = {}, rows = p2.actions;
  function addsAt(key) { var o = ''; E.add.forEach(function (x, i) { if ((x.at || '') === key) { placed[i] = 1; o += addRow(x, i); } }); return o; }
  rows.forEach(function (x, j) {
    if (x.band) { var nx = rows[j + 1]; h += '<div class="eband"><span>' + esc(x.band) + '</span>' + (nx && !nx.band ? '<button type="button" class="linkbtn" data-addat="^' + esc(nx.id) + '">+ Add here</button>' : '') + '</div>'; return; }
    h += addsAt('^' + x.id);
    var o = { tx: x.origTx !== undefined ? x.origTx : x.tx, who: x.origWho !== undefined ? x.origWho : x.who }; actOrig[x.id] = o;
    var del = E.act[x.id] && E.act[x.id].del;
    h += '<div class="arow' + (del ? ' del' : '') + '" data-id="' + esc(x.id) + '"><span class="aid">' + esc(x.id) + '</span>' +
      '<textarea data-a="tx" rows="2"' + (del ? ' disabled' : '') + ' aria-label="Action">' + esc(x.tx) + '</textarea>' +
      '<input type="text" data-a="who" value="' + esc(x.who) + '"' + (del ? ' disabled' : '') + ' aria-label="Who">' +
      '<span class="awhen">' + x.term.k + ', Wk ' + x.w1 + (x.w2 !== x.w1 ? '–' + x.w2 : '') + '</span>' +
      '<span class="abtns"><button class="btn ghost sm" data-adel>' + (del ? 'Restore' : 'Remove') + '</button><button type="button" class="btn ghost sm addbelow" data-addat="' + esc(x.id) + '" title="Add an action below this one" aria-label="Add an action below ' + esc(x.id) + '">+</button></span></div>';
    h += addsAt(x.id);
  });
  var rest = ''; E.add.forEach(function (x, i) { if (!placed[i]) rest += addRow(x, i); });
  if (rest) h += '<div class="eband"><span>ACTIONS ADDED BY THE SCHOOL</span></div>' + rest;
  h += '</div><button class="btn ghost sm" id="actAdd" style="margin-top:8px">+ Add an action at the end</button>';
  $('#actBody').innerHTML = h;
  $$('.arow[data-id]').forEach(function (r) {
    var id = r.dataset.id;
    function store() {
      var o = actOrig[id], tx = r.querySelector('[data-a="tx"]').value, who = r.querySelector('[data-a="who"]').value, e = E.act[id] || { orig: o.tx };
      if (tx.trim() && tx !== o.tx) e.tx = tx; else delete e.tx;
      if (who.trim() && who !== o.who) e.who = who; else delete e.who;
      if (e.tx || e.who || e.del) E.act[id] = e; else delete E.act[id]; edited();
    }
    r.querySelectorAll('[data-a]').forEach(function (i) { i.oninput = store; });
    r.querySelector('[data-adel]').onclick = function () { var e = E.act[id] || { orig: actOrig[id].tx }; e.del = !e.del; if (!e.del && !e.tx && !e.who) delete E.act[id]; else E.act[id] = e; save(); build(); };
  });
  $$('.arow[data-ai]').forEach(function (r) {
    var x = E.add[+r.dataset.ai];
    r.querySelectorAll('[data-b]').forEach(function (i) { i.oninput = i.onchange = function () { x[i.dataset.b] = i.type === 'number' ? +i.value : i.value; edited(); }; });
    r.querySelector('[data-bdel]').onclick = function () { E.add.splice(+r.dataset.ai, 1); save(); build(); };
  });
  $('#actAdd').onclick = function () { E.add.push({ st: 'Deliver', tx: '', who: p.lead, tk: p.terms[0].k, w1: 1, w2: 1 }); save(); build(); var t = $$('.arow.add textarea'); if (t.length) t[t.length - 1].focus(); };
  /* add an action in a chosen spot: it takes that row's stage, term and weeks */
  $$('[data-addat]').forEach(function (b) { b.onclick = function () {
    var at = b.dataset.addat, id = at.replace(/^\^/, ''), ref = p2.actions.filter(function (x) { return !x.band && x.id === id; })[0] || {};
    E.add.push({ st: ref.st || 'Deliver', tx: '', who: ref.who || p.lead, tk: ref.term ? ref.term.k : p.terms[0].k, w1: ref.w1 || 1, w2: ref.w2 || ref.w1 || 1, at: at });
    var n = E.add.length - 1; save(); build(); var t = $('.arow.add[data-ai="' + n + '"] textarea'); if (t) { t.focus(); t.scrollIntoView({ block: 'center' }); }
  }; });
}

/* section buttons */
$$('[data-tog]').forEach(function (b) { b.onclick = function () { var k = b.dataset.tog; openSec[k] = !openSec[k]; if (!openSec[k]) editing[k] = false; build(); }; });
$$('[data-edit]').forEach(function (b) { b.onclick = function () { var k = b.dataset.edit; editing[k] = !editing[k]; build(); if (editing[k]) { var f = $('#sec-' + k).parentNode.querySelector('.secbody textarea, .secbody input'); if (f) f.focus({ preventScroll: true }); } }; });
$$('[data-reset]').forEach(function (b) { b.onclick = function () {
  var k = b.dataset.reset, E = state.edits;
  if (k === 'cyc') { E.cyc = {}; Object.keys(E.f).forEach(function (id) { delete E.f[id].cyc; tidyF(id); }); } if (k === 'act') { E.act = {}; E.add = []; }
  if (k === 'why' || k === 'meas') Object.keys(E.f).forEach(function (id) { if (k === 'why') { delete E.f[id].why; delete E.f[id].toa; delete E.f[id].ev; } else delete E.f[id].measures; tidyF(id); });
  save(); build(); toast('Section reset to the generated wording.');
}; });
function openSection(k) { editing[k] = true; openSec[k] = true; build(); $('#sec-' + k).scrollIntoView({ behavior: 'smooth', block: 'start' }); }

/* suggested changes */
function renderIdeas(p, a) {
  var I = [], n = countEdits();
  function add(t, b, fn) { I.push({ t: t, b: b, fn: fn }); }
  var X0 = a.explore || {};
  if (!X0.decision) add('Explore is not finished: define the need, set a goal for students and record a go / not yet decision before committing.', 'Complete Explore', function () { go('tx'); });
  else if (X0.decision === 'no') add('Explore decided "not yet". Check the conditions are met before delivery starts.', 'Review Explore', function () { go('tx'); });
  if (p.leftover.length) {
    var need = p.leftover.length, opts = LENS.filter(function (x) { return x > a.len; });
    if (opts.length) add(need + ' cycle(s) do not fit (' + p.leftover.map(function (x) { return x.c.n; }).join(', ') + '). A longer plan brings them in.', 'Make it ' + LENL[opts[0]], function () { setVal('len', opts[0]); });
    if (a.cyc > 4) add('Shorter cycles fit more practices in, but leave less time for each to become a habit.', 'Use 4-week cycles', function () { setVal('cyc', 4); });
  }
  if (!n.why) add('The Theory of Action is generic. Staff own it more when it names your students, your data and what teachers will do.', 'Edit Theory of Action', function () { openSection('why'); });
  var blank = p.F.reduce(function (s, f) { return s + f.measures.filter(function (m) { return m[2] === null; }).length; }, 0);
  if (!n.meas) add('Targets are suggestions' + (blank ? ' and ' + blank + (blank > 1 ? ' are' : ' is') + ' blank' : '') + '. Set them from your baseline so they are ambitious but reachable.', 'Edit measures', function () { openSection('meas'); });
  var clash = p.cycles.filter(function (c) { return p.events.some(function (e) { return e.term === c.term && c.w1 >= e.w1 && c.w1 <= e.w2; }); });
  if (clash.length) add(clash.map(function (c) { return c.id; }).join(', ') + ' launch' + (clash.length === 1 ? 'es' : '') + ' during a key date (assessment or testing week). Consider renaming it as a lighter "consolidate" cycle or keeping launch to a short briefing.', 'Edit cycles', function () { openSection('cyc'); });
  var un = p.cycles.filter(function (c) { return !c.meeting; }).length;
  if (un && a.meet < 3) add(un + ' cycle(s) launch without a meeting. Meeting ' + (a.meet === 1 ? 'twice' : 'three times') + ' a term lets more cycles launch with modelling and rehearsal.', 'Meet ' + (a.meet === 1 ? '2' : '3') + ' times a term', function () { setVal('meet', a.meet === 1 ? 2 : 3); });
  if (p.team.some(function (x) { return x.role === 'U.L./Curric. Leader'; })) add('Some actions are tagged U.L./Curric. Leader. Once the person is decided, change the role (and add a name) in the leadership team so every action updates.', 'Go to School', function () { go('t1'); var s = $('#team select'); if (s) s.focus(); });
  var acts = p.actions.filter(function (x) { return !x.band; }), mine = acts.filter(function (x) { return x.who === p.lead; }).length;
  if (acts.length && mine / acts.length > 0.6) add(Math.round(mine / acts.length * 100) + '% of actions sit with ' + p.lead + '. Tag others in the leadership team, e.g. a Leading Teacher for coaching or the business manager for CRT cover.', 'Share the roles', function () { go('t1'); if (!state.teamSplit) $('#teamSplit').click(); $('#team').scrollIntoView({ block: 'center' }); });
  if (p.F.length > 1) add('Two focuses each move at half speed. Most schools get further with one focus per tracker.', 'Keep only ' + p.F[0].t, function () { state.focus = [p.F[0].id]; paintFocus(); });
  if (!a.prep) add('Preparing in the term before gives time for baseline ' + p.walkWord + 's and resources before staff start.', 'Prepare the term before', function () { setVal('prep', 'yes'); });
  if (a.walk === 1 && p.mode !== 'check') add('One learning walk a term gives at most one data point per cycle. Two or three learning walks a term show whether a practice is taking hold.', '3 learning walks a term', function () { setVal('walk', 3); });
  if (p.coach === 'none' && p.mode !== 'check') add('Optional coaching gives teachers who are stuck a way in, without making it compulsory.', 'Add optional coaching', function () { setVal('coach', 'opt'); });
  if (state.custom && p.F.some(function (f) { return f.id === 'custom'; })) {
    if (!String(state.custom.why || '').trim()) add('Your own focus has no "why" yet. One or two sentences on the data that led to it helps staff see the point.', 'Edit your focus', function () { go('t2'); openBuilder(); setTimeout(function () { $('#bWhy').focus(); }, 50); });
    var thin = state.custom.cycles.filter(function (x) { return String(x.lf || '').split(/\n+/).filter(function (s) { return s.trim(); }).length < 3; }).length;
    if (thin) add(thin + ' of your practices ha' + (thin > 1 ? 've' : 's') + ' fewer than 3 look-fors of your own, so general ones are used. Specific look-fors make walk data more useful.', 'Edit your focus', function () { go('t2'); openBuilder(); });
  }
  var tp0 = todayPos(), started = p.cycles.some(function (c) { return gw(c.endTerm, c.e2) < gw(tp0.t, tp0.w); });
  if (started && !(a.review && a.review.date)) add('It is ' + P.termLabel(tp0.t.k) + (tp0.inTerm ? ', Week ' + tp0.w : '') + ' and some cycles have ended. Mark what is done and shift the rest so the timeline stays honest.', 'Review progress', function () { reviewOpen = true; });
  if (!a.school) add('Add the school name so it appears on every sheet and the printed summary.', 'Go to School', function () { go('t1'); $('#school').focus(); });
  $('#ideas').innerHTML = I.length ? '<h3>Suggested changes</h3><div class="ideas">' + I.map(function (x, i) { return '<div class="idea"><p>' + esc(x.t) + '</p><button class="btn ghost sm" data-idea="' + i + '">' + esc(x.b) + '</button></div>'; }).join('') + '</div>' : '';
  $$('[data-idea]').forEach(function (b) { b.onclick = function () { var x = I[+b.dataset.idea], y = window.scrollY; x.fn(); save(); if ($('#t4').classList.contains('on')) { build(); if (!/Edit|Go to|Review/.test(x.b)) { window.scrollTo(0, y); toast('Done: ' + x.b + '.'); } } }; });
}

/* downloads */
function fname(ext) { var a = answers(); var f = a.focus.map(function (k) { return P.BYID[k].t; }).join(' + '); return ((a.school ? a.school + ' – ' : '') + f + ' Tracker').replace(/[\\/:*?"<>|]+/g, '').slice(0, 120) + ext; }
function dl(blob, name) { if (FS.h && FS.saveDl) { spSaveDl(blob, name).then(function (ok) { if (!ok) plainDl(blob, name); }); return; } plainDl(blob, name); }
function plainDl(blob, name) { var u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = name; document.body.appendChild(l); l.click(); setTimeout(function () { URL.revokeObjectURL(u); l.remove(); }, 500); }
$('#dlX').onclick = function () {
  var a = answers(); if (!a.focus.length) { toast('Choose a focus first.'); return; }
  try { var wb = P.buildWorkbook(window.ExcelJS, a);
    wb.xlsx.writeBuffer().then(function (buf) { dl(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fname('.xlsx')); toast('Tracker downloaded. Excel calculates the dates and flags when it opens.'); });
  } catch (e) { toast('Could not build the tracker: ' + e.message); }
};
$('#dlS').onclick = function () { dl(new Blob([JSON.stringify(answers(), null, 2)], { type: 'application/json' }), fname(' – answers.json')); toast('Answers saved. Open them later with "Open saved answers".'); };
$('#dlP').onclick = printFull;
/* bottom banner: download the tracker */
var banHidden = false, banDone = false;
function banner(show) {
  var b = $('#dlBanner'), p = lastP, ok = show && !banHidden && cur() && answers().focus.length;
  b.hidden = !ok; document.body.classList.toggle('has-ban', !!ok);
  if (!ok) return;
  $('#dlBanTitle').textContent = banDone ? 'Tracker downloaded' : 'Your plan is ready';
  $('#dlBanSub').textContent = banDone ? 'Changed something? Download it again to get the latest version.' : (p ? p.cycles.length + ' cycles · ' + p.meetings.length + ' meetings · ' + p.actions.filter(function (x) { return !x.band; }).length + ' actions, ready to open in Excel.' : 'Download the Excel tracker to start using it.');
  $('#dlBanGo').textContent = banDone ? 'Download again' : 'Download tracker';
}
$('#dlBanGo').onclick = function () { $('#dlX').click(); banDone = true; banner(true); };
$('#dlBanClose').onclick = function () { banHidden = true; banner(false); toast('Banner hidden. The Excel tracker button is at the top of Your plan.'); };
/* calendar (.ics): all-week reminders for meetings, walks, cycle starts and PL logistics */
function icsDate(d) { return d.toISOString().slice(0, 10).replace(/-/g, ''); }
function icsEsc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
function icsFold(l) { var o = ''; while (l.length > 74) { o += l.slice(0, 74) + '\r\n '; l = l.slice(74); } return o + l; }
$('#dlC').onclick = function () {
  var a = answers(), p = P.plan(a); if (!p) { toast('Choose a focus first.'); return; }
  var ev = [], stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), tag = (a.school ? a.school + ': ' : '') + p.F.map(function (f) { return f.t; }).join(' + ');
  function add(t, w1, w2, sum, desc) { var s = P.wkDate(t, w1), e = new Date(P.wkDate(t, w2).getTime() + 5 * 864e5); ev.push(['BEGIN:VEVENT', 'UID:' + Math.random().toString(36).slice(2) + ev.length + '@implementation-planner', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + icsDate(s), 'DTEND;VALUE=DATE:' + icsDate(e), 'SUMMARY:' + icsEsc(sum), 'DESCRIPTION:' + icsEsc(desc + '\n' + tag), 'TRANSP:TRANSPARENT', 'END:VEVENT']); }
  p.meetings.forEach(function (m) { add(m.term, m.w, m.w, m.label + ' (this week)', (m.launch.length ? 'Launch: ' + m.launch.map(function (c) { return c.id + ' ' + c.n; }).join('; ') + '. ' : '') + (m.review.length ? 'Review: ' + m.review.map(function (c) { return c.id; }).join(', ') + '. ' : '') + 'Set the day and time. Led by ' + p.whoPL + '.'); });
  p.walks.forEach(function (w) { add(w.term, w.w, w.w, (w.cyc === 'Baseline' ? 'Baseline ' : w.cyc + ' ') + p.walkWord + 's (this week)', 'Record on the ' + p.walkName + ' sheet. Year level only, no class or teacher names.'); });
  p.cycles.forEach(function (c) { add(c.term, c.w1, c.w1, c.id + ' starts: ' + c.n, c.whenLong + '. Look-fors: ' + c.lf.join('; ') + '.'); });
  p.actions.filter(function (x) { return x.id && /^L\d/.test(x.id); }).forEach(function (x) { add(x.term, x.w1, x.w2, 'PL logistics: CRT cover and bookings', x.tx + ' (' + x.who + ')'); });
  var txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Implementation Planner//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + icsEsc(tag)].concat([].concat.apply([], ev)).concat(['END:VCALENDAR']).map(icsFold).join('\r\n') + '\r\n';
  dl(new Blob([txt], { type: 'text/calendar' }), fname(' – calendar.ics'));
  toast(ev.length + ' calendar reminders downloaded. Open the file to add them to Outlook or Google Calendar.');
};
$('#loadFile').onchange = function (e) { var f = e.target.files[0]; if (!f) return; e.target.value = ''; var r = new FileReader(); r.onload = function () { try { var j = JSON.parse(r.result); if (!j || !Array.isArray(j.focus)) throw 0; var p = { id: uid(), created: Date.now(), updated: Date.now(), step: 't4', max: 4, answers: j }; PL.list.push(p); openPlan(p.id, 't4'); toast('Saved plan opened. It is now in Your plans on the home screen.'); } catch (x) { toast('That file could not be read.'); } }; r.readAsText(f); };
$('#themeBtn').onclick = function () { var r = document.documentElement, dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; r.dataset.theme = dark ? 'light' : 'dark'; };

/* ---------- colours ---------- */
var PRESETS = [
  { id: 'blue', n: 'Blue and orange', main: '#16202b', accent: '#2457d6', light: '#eaf0fd', bar: '#ffb98a' },
  { id: 'ocean2', n: 'Ocean', main: '#0b3954', accent: '#087e8b', light: '#e3f3f5' },
  { id: 'navy', n: 'Navy and baby blue', main: '#1f1646', accent: '#3e7cb1', light: '#bde0f5' },
  { id: 'det', n: 'Navy, crimson and mint', main: '#1f1646', accent: '#d40032', light: '#b8e9eb' },
  { id: 'forest', n: 'Forest', main: '#1d3b2a', accent: '#2f7d4f', light: '#dcefe2' },
  { id: 'plum', n: 'Plum', main: '#3a1f4a', accent: '#8e3b8a', light: '#f1e2f0' },
  { id: 'slate', n: 'Slate and orange', main: '#263238', accent: '#c2410c', light: '#fde8d8' },
  { id: 'sky', n: 'Sky', main: '#123a6b', accent: '#1d78c1', light: '#dcecfb' },
  { id: 'gum', n: 'Gum leaf', main: '#2c3e36', accent: '#5b8c6e', light: '#e6efe9' }
];
function h6(h) { return String(h).replace('#', '').toLowerCase(); }
function mix(a, b, t) { a = parseInt(h6(a), 16); b = parseInt(h6(b), 16); var o = '#'; [16, 8, 0].forEach(function (s) { var v = Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); o += ('0' + v.toString(16)).slice(-2); }); return o; }
function L(h) { var n = parseInt(h6(h), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
function darken(h, max) { var i = 0; while (L(h) > max && i < 20) { h = mix(h, '#000000', 0.1); i++; } return h; }
function lighten(h, min) { var i = 0; while (L(h) < min && i < 20) { h = mix(h, '#ffffff', 0.12); i++; } return h; }
function logoSvg(main, accent, light) {
  var id = 'lg' + h6(main) + h6(accent);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + accent + '"/><stop offset="1" stop-color="' + mix(main, '#000000', 0.15) + '"/></linearGradient></defs>' +
    '<rect width="48" height="48" rx="13" fill="' + accent + '"/><rect x=".75" y=".75" width="46.5" height="46.5" rx="12.3" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>' +
    '<rect x="8" y="30" width="7" height="9" rx="2" fill="#fff" fill-opacity=".38"/><rect x="16.5" y="25" width="7" height="14" rx="2" fill="#fff" fill-opacity=".55"/><rect x="25" y="20" width="7" height="19" rx="2" fill="#fff" fill-opacity=".75"/><rect x="33.5" y="15" width="7" height="24" rx="2" fill="' + light + '"/>' +
    '<path d="M11.5 24 20 19l8.5-5L36 9.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="11.5" cy="24" r="2.3" fill="#fff"/><circle cx="20" cy="19" r="2.3" fill="#fff"/><circle cx="28.5" cy="14" r="2.3" fill="#fff"/>' +
    '<path d="M32.2 8.4 37.6 8.6 35.4 13.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function setColours(col, silent) {
  var pr = PRESETS[0];
  if (col && col.preset === 'ocean') col = null; /* older default: move to the new default look */
  col = col && col.main ? col : { preset: 'blue', main: pr.main, accent: pr.accent, light: pr.light, xl: true };
  state.colours = { preset: col.preset || 'custom', main: col.main, accent: col.accent, light: col.light, xl: col.xl !== false };
  var bar = (PRESETS.filter(function (x) { return x.id === state.colours.preset; })[0] || {}).bar;
  var m = darken(col.main, 0.06), ac = darken(col.accent, 0.2), li = col.light, css = '';
  if (state.colours.preset !== 'blue') {
    var light = '--deep:' + m + ';--sea:' + ac + ';--surf:' + mix(ac, '#ffffff', 0.4) + ';--foam:' + mix(li, '#ffffff', 0.35) + ';--line:' + mix(mix(li, '#ffffff', 0.35), ac, 0.2) + ';--ink:' + mix(m, '#000000', 0.25) + ';--sand:' + mix(li, '#ffffff', 0.85);
    var dark = '--ink:' + mix(li, '#ffffff', 0.6) + ';--deep:' + lighten(mix(m, li, 0.5), 0.45) + ';--sea:' + lighten(ac, 0.32) + ';--surf:' + mix(ac, '#000000', 0.3) + ';--foam:' + mix(m, '#000000', 0.45) + ';--sand:' + mix(m, '#000000', 0.78) + ';--line:' + mix(m, '#000000', 0.2) + ';--card:' + mix(m, '#000000', 0.62);
    css = ':root{' + light + '}@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){' + dark + '}}:root[data-theme="dark"]{' + dark + '}';
  }
  $('#themeVars').textContent = css;
  $('#logo').innerHTML = logoSvg(m, ac, bar || mix(li, '#ffffff', 0.3)).replace('<svg ', '<svg aria-hidden="true" ');
  var fav = document.querySelector('link[rel="icon"]'); if (!fav) { fav = document.createElement('link'); fav.rel = 'icon'; document.head.appendChild(fav); }
  fav.href = 'data:image/svg+xml,' + encodeURIComponent(logoSvg(m, ac, bar || mix(li, '#ffffff', 0.3)));
  paintColourPanel();
  if (!silent) save();
}
function paintColourPanel() {
  var c = state.colours; if (!c) return;
  $('#swatches').innerHTML = PRESETS.map(function (p) { return '<button type="button" class="sw" data-p="' + p.id + '" aria-pressed="' + (c.preset === p.id) + '"><span class="dots"><i style="background:' + p.main + '"></i><i style="background:' + p.accent + '"></i><i style="background:' + p.light + '"></i></span>' + esc(p.n) + '</button>'; }).join('');
  $$('.sw').forEach(function (b) { b.onclick = function () { var p = PRESETS.filter(function (x) { return x.id === b.dataset.p; })[0]; setColours({ preset: p.id, main: p.main, accent: p.accent, light: p.light, xl: state.colours.xl }); if ($('#t4').classList.contains('on')) build(true); }; });
  $('#cMain').value = c.main; $('#cAccent').value = c.accent; $('#cLight').value = c.light; $('#cXl').checked = c.xl;
  var notes = [];
  if (L(c.main) > 0.06) notes.push('Main colour is light, so it is darkened slightly to keep white text readable.');
  if (L(c.accent) > 0.2) notes.push('Accent is light, so buttons use a darker shade of it.');
  $('#cNote').textContent = notes.join(' ');
}
['cMain', 'cAccent', 'cLight'].forEach(function (id) { $('#' + id).oninput = function () { setColours({ preset: 'custom', main: $('#cMain').value, accent: $('#cAccent').value, light: $('#cLight').value, xl: $('#cXl').checked }); }; });
$('#cXl').onchange = function () { state.colours.xl = $('#cXl').checked; save(); };
$('#cReset').onclick = function () { setColours(null); if ($('#t4').classList.contains('on')) build(true); };
$('#colourBtn').onclick = function (e) { e.stopPropagation(); var o = $('#colourPanel').classList.toggle('open'); $('#colourBtn').setAttribute('aria-expanded', o); };
document.addEventListener('click', function (e) { if (!$('#colourPanel').contains(e.target) && e.target !== $('#colourBtn')) { $('#colourPanel').classList.remove('open'); $('#colourBtn').setAttribute('aria-expanded', 'false'); } });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('#colourPanel').classList.remove('open'); });
if (!state.colours) setColours(null, true); else setColours(state.colours, true);

/* ---------- install as an app (Chrome and Edge; needs the published https site) ---------- */
var deferredInstall = null;
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; $('#installBtn').classList.remove('hide'); });
$('#installBtn').onclick = function () {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  deferredInstall.userChoice.then(function (c) { if (c.outcome === 'accepted') $('#installBtn').classList.add('hide'); deferredInstall = null; });
};
window.addEventListener('appinstalled', function () { $('#installBtn').classList.add('hide'); toast('Installed. Open Implementation Planner from your Start menu, dock or desktop.'); });
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(function () {});

$('#howN').textContent = P.TEMPLATES.length;
paintFocusCards();
go('t0');
glossAll();
})();
