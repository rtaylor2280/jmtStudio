// The getting-started guide: the welcome tour, its paths and the hints that follow it. It ships with
// the app (guideData.json) and a newer copy comes from the public data repo, so its steps and words
// change without a release. It is content only: every step names an action the app already has
// (renderer/guide.js), and nothing in it is run as code. [B-742]

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SCHEMA = 1;
const DATASET = 'guide';
const ACTIONS = new Set(['tab', 'highlight', 'link', 'settings']);
const LEVELS = ['beginner', 'intermediate', 'expert'];
const MARKS = ['none', 'ring', 'pulse', 'zoom', 'highlight', 'underline', 'spotlight'];
// One mark name, or a list of them.
const markOk = m => (Array.isArray(m) ? m.length > 0 && m.length <= 5 && m.every(x => MARKS.includes(x)) : MARKS.includes(m));
const MAX_TEXT = 2000;   // a step's or tip's words; well past anything a card should hold

const sha256 = text => crypto.createHash('sha256').update(text, 'utf8').digest('hex');
const isText = (s, max = MAX_TEXT) => typeof s === 'string' && s.length > 0 && s.length <= max;

const targetOk = (t) => (typeof t === 'string' && isText(t, 200)) || (Array.isArray(t) && t.length >= 1 && t.length <= 5 && t.every(x => isText(x, 200)));
const WHENS = ['config-open', 'no-config'];
function stepProblem(s, id) {
  if (!isText(s.title, 120) || !isText(s.text)) return `step in ${id}`;
  if (s.tab != null && !isText(s.tab, 20)) return `step tab in ${id}`;
  if (s.target != null && !targetOk(s.target)) return `step target in ${id}`;
  if (s.when != null && !WHENS.includes(s.when)) return `step when in ${id}`;
  if (s.link != null && !(isText(s.link.label, 120) && /^https:\/\//.test(s.link.url || ''))) return `step link in ${id}`;
  if (s.underlineWidth != null && !(Number.isFinite(s.underlineWidth) && s.underlineWidth >= 5 && s.underlineWidth <= 90)) return `step underlineWidth in ${id}`;
  if (['underlineBase', 'underlineTrail'].some(k => s[k] != null && !(Number.isFinite(s[k]) && s[k] >= 0 && s[k] <= 90))) return `step underline in ${id}`;
  if (s.underlineSpeed != null && !(Number.isFinite(s.underlineSpeed) && s.underlineSpeed >= 0 && s.underlineSpeed <= 10)) return `step underlineSpeed in ${id}`;
  if (s.underlineThickness != null && !(Number.isFinite(s.underlineThickness) && s.underlineThickness >= 1 && s.underlineThickness <= 8)) return `step underlineThickness in ${id}`;
  if (s.zoomFrom != null && !['auto', 'center', 'top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(s.zoomFrom)) return `step zoomFrom in ${id}`;
  if (s.zoomScale != null && !(Number.isFinite(s.zoomScale) && s.zoomScale >= 1.2 && s.zoomScale <= 3)) return `step zoomScale in ${id}`;
  if (s.zoomHold != null && !(Number.isFinite(s.zoomHold) && s.zoomHold >= 0 && s.zoomHold <= 10)) return `step zoomHold in ${id}`;
  if (s.mark != null && !markOk(s.mark)) return `step mark in ${id}`;
  if (s.pulse != null && typeof s.pulse !== 'boolean') return `step pulse in ${id}`;
  if (s.place != null && !['below', 'above', 'left', 'right', 'center'].includes(s.place)) return `step place in ${id}`;
  if (s.seconds != null && !(Number.isFinite(s.seconds) && s.seconds >= 2 && s.seconds <= 120)) return `step seconds in ${id}`;
  if (s.minAppVersion != null && !/^\d+\.\d+\.\d+$/.test(s.minAppVersion)) return `step minAppVersion in ${id}`;
  if (s.maxAppVersion != null && !/^\d+\.\d+\.\d+$/.test(s.maxAppVersion)) return `step maxAppVersion in ${id}`;
  return null;
}

function hintProblem(h) {
  if (!isText(h.id, 60) || !isText(h.event, 300) || (!h.markOnly && !isText(h.text))) return `hint ${h && h.id}`;
  if (h.markOnly && !targetOk(h.target)) return `hint markOnly needs a target ${h.id}`;
  if (h.paths != null && !Array.isArray(h.paths)) return `hint paths ${h.id}`;
  if (h.markSeconds != null && !(Number.isFinite(h.markSeconds) && h.markSeconds >= 1 && h.markSeconds <= 1800)) return `hint markSeconds ${h.id}`;
  if (h.markOnly != null && typeof h.markOnly !== 'boolean') return `hint markOnly ${h.id}`;
  if (h.untilClick != null && typeof h.untilClick !== 'boolean') return `hint untilClick ${h.id}`;
  if (h.seconds != null && !(Number.isFinite(h.seconds) && h.seconds >= 2 && h.seconds <= 120)) return `hint seconds ${h.id}`;
  if (h.dwell != null && !(Number.isFinite(h.dwell) && h.dwell >= 0.3 && h.dwell <= 30)) return `hint dwell ${h.id}`;
  if (h.underlineWidth != null && !(Number.isFinite(h.underlineWidth) && h.underlineWidth >= 5 && h.underlineWidth <= 90)) return `hint underlineWidth ${h.id}`;
  if (['underlineBase', 'underlineTrail'].some(k => h[k] != null && !(Number.isFinite(h[k]) && h[k] >= 0 && h[k] <= 90))) return `hint underline ${h.id}`;
  if (h.underlineSpeed != null && !(Number.isFinite(h.underlineSpeed) && h.underlineSpeed >= 0 && h.underlineSpeed <= 10)) return `hint underlineSpeed ${h.id}`;
  if (h.underlineThickness != null && !(Number.isFinite(h.underlineThickness) && h.underlineThickness >= 1 && h.underlineThickness <= 8)) return `hint underlineThickness ${h.id}`;
  if (h.zoomFrom != null && !['auto', 'center', 'top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(h.zoomFrom)) return `hint zoomFrom ${h.id}`;
  if (h.zoomScale != null && !(Number.isFinite(h.zoomScale) && h.zoomScale >= 1.2 && h.zoomScale <= 3)) return `hint zoomScale ${h.id}`;
  if (h.zoomHold != null && !(Number.isFinite(h.zoomHold) && h.zoomHold >= 0 && h.zoomHold <= 10)) return `hint zoomHold ${h.id}`;
  if (h.spotlightDim != null && !(Number.isFinite(h.spotlightDim) && h.spotlightDim >= 10 && h.spotlightDim <= 90)) return `hint spotlightDim ${h.id}`;
  if (h.mark != null && !markOk(h.mark)) return `hint mark ${h.id}`;
  if (h.pulse != null && typeof h.pulse !== 'boolean') return `hint pulse ${h.id}`;
  if (h.place != null && !['below', 'above', 'left', 'right', 'center'].includes(h.place)) return `hint place ${h.id}`;
  if (h.delay != null && !(Number.isFinite(h.delay) && h.delay >= 0 && h.delay <= 60)) return `hint delay ${h.id}`;
  if (h.count != null && !(Number.isInteger(h.count) && h.count >= 1 && h.count <= 100)) return `hint count ${h.id}`;
  if (h.after != null && !isText(h.after, 60)) return `hint after ${h.id}`;
  if (h.afterEvents != null && !(isText(h.afterEvents, 300) || (Array.isArray(h.afterEvents) && h.afterEvents.length >= 1 && h.afterEvents.length <= 5 && h.afterEvents.every(e => isText(e, 300))))) return `hint afterEvents ${h.id}`;
  if (h.afterScope != null && !['ever', 'session'].includes(h.afterScope)) return `hint afterScope ${h.id}`;
  if (h.target != null && !targetOk(h.target)) return `hint target ${h.id}`;
  if (h.when != null && !WHENS.includes(h.when)) return `hint when ${h.id}`;
  if (h.minAppVersion != null && !/^\d+\.\d+\.\d+$/.test(h.minAppVersion)) return `hint minAppVersion ${h.id}`;
  if (h.maxAppVersion != null && !/^\d+\.\d+\.\d+$/.test(h.maxAppVersion)) return `hint maxAppVersion ${h.id}`;
  if (h.level != null && !LEVELS.includes(h.level)) return `hint level ${h.id}`;
  if (h.button != null && h.button !== false && !isText(h.button, 40)) return `hint button ${h.id}`;
  if (h.button === false && !h.markOnly && !h.seconds && !h.choices) return `hint with no button needs seconds ${h.id}`;
  // `choices`: up to 4 buttons in place of Got it. Each fires chose:<hint id>:<choice id>, and can also
  // start a tour path or open a link.
  if (h.choices != null) {
    if (!Array.isArray(h.choices) || !h.choices.length || h.choices.length > 4) return `hint choices ${h.id}`;
    for (const c of h.choices) {
      if (!c || !isText(c.id, 40) || !isText(c.label, 80)) return `hint choice ${h.id}`;
      if (c.tour != null && !isText(c.tour, 40)) return `hint choice tour ${h.id}`;
      if (c.link != null && !/^https:\/\//.test(c.link)) return `hint choice link ${h.id}`;
    }
  }
  return null;
}

// x.y.z at or above min.
function atLeast(have, min) {
  const a = String(have || '0').split('.').map(Number), b = String(min).split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); }
  return true;
}

// An include step, { include: '<tour>' }, is replaced by that tour's steps when the guide loads, so a
// shared piece is written once and two tours can play as one. Nesting stops at 5 levels, a tour that
// includes itself is refused, and the 100-step limit applies to the result.
function expandSteps(tours, id, seen = []) {
  if (seen.includes(id) || seen.length >= 5) return null;
  const tour = tours[id];
  if (!tour || !Array.isArray(tour.steps)) return null;
  const out = [];
  for (const s of tour.steps) {
    if (s && typeof s === 'object' && 'include' in s) {
      const inner = typeof s.include === 'string' ? expandSteps(tours, s.include, [...seen, id]) : null;
      if (!inner) return null;
      out.push(...inner);
    } else out.push(s);
  }
  return out;
}

// `labels`: the engine's own words, each up to 60 characters. Unknown keys are refused.
const LABEL_KEYS = ['keepTour', 'keepTip', 'moreTours', 'skipTour', 'back', 'next', 'done', 'gotIt', 'dontShowTips'];
function labelsProblem(l) {
  if (l == null) return null;
  if (typeof l !== 'object' || Array.isArray(l)) return 'labels';
  for (const [k, v] of Object.entries(l)) if (!LABEL_KEYS.includes(k) || !isText(v, 60)) return `label ${k}`;
  return null;
}

// A help mark: a small ? beside `target` that opens a mini tour (`tour`, a key of tours) or a tip (`text`).
function markProblem(m, tours) {
  if (!m || !isText(m.id, 40) || !targetOk(m.target)) return `help mark ${m && m.id}`;
  if (!!m.tour === !!m.text) return `help mark needs a tour or text ${m.id}`;
  if (m.tour != null && !(isText(m.tour, 40) && tours && tours[m.tour])) return `help mark tour ${m.id}`;
  if (m.text != null && !isText(m.text)) return `help mark text ${m.id}`;
  if (m.label != null && !isText(m.label, 80)) return `help mark label ${m.id}`;
  if (m.level != null && !LEVELS.includes(m.level)) return `help mark level ${m.id}`;
  if (m.dismissible != null && typeof m.dismissible !== 'boolean') return `help mark dismissible ${m.id}`;
  if (m.place != null && !['below', 'above', 'left', 'right', 'center'].includes(m.place)) return `help mark place ${m.id}`;
  if (m.mark != null && !markOk(m.mark)) return `help mark mark ${m.id}`;
  if (m.keepLabel != null && !isText(m.keepLabel, 60)) return `help mark keepLabel ${m.id}`;
  if (m.spotlightDim != null && !(Number.isFinite(m.spotlightDim) && m.spotlightDim >= 10 && m.spotlightDim <= 90)) return `help mark spotlightDim ${m.id}`;
  for (const k of ['minAppVersion', 'maxAppVersion']) if (m[k] != null && !/^\d+\.\d+\.\d+$/.test(m[k])) return `help mark ${k} ${m.id}`;
  return null;
}

// The guide this app can use. Items marked for a newer app (minAppVersion) or only for older ones
// (maxAppVersion) are left out, and a step,
// tip or path that fails its own check is dropped by itself; only a guide whose shape is broken (no
// welcome, no paths left) is refused. guideProblem below stays strict, for checking a guide before
// it is published.
function prepareGuide(g, appVersion) {
  if (!g || typeof g !== 'object' || g.schema !== SCHEMA || !Number.isInteger(g.version) || g.version < 1 || !isText(g.updated, 40)) return null;
  if (!g.chooser || !isText(g.chooser.title) || !Array.isArray(g.chooser.paths)) return null;
  const fits = (o) => (!o.minAppVersion || atLeast(appVersion, o.minAppVersion)) && (!o.maxAppVersion || atLeast(o.maxAppVersion, appVersion));
  const tours = {};
  const rawTours = g.tours && typeof g.tours === 'object' ? g.tours : {};
  for (const [id, tour] of Object.entries(rawTours)) {
    // A tour whose include cannot be resolved keeps its own steps and loses only the include.
    const expanded = expandSteps(rawTours, id) || (Array.isArray(tour && tour.steps) ? tour.steps.filter(s => !(s && typeof s === 'object' && 'include' in s)) : []);
    const steps = expanded.filter(s => s && fits(s) && !stepProblem(s, id)).slice(0, 100);
    if (steps.length) tours[id] = { ...tour, steps };
  }
  const paths = g.chooser.paths.filter(p => p && fits(p) && isText(p.id, 40) && isText(p.label) && tours[p.id]).map(p => (p.level != null && !LEVELS.includes(p.level) ? { ...p, level: undefined } : p));
  if (!paths.length) return null;
  const hints = (Array.isArray(g.hints) ? g.hints : []).filter(h => h && fits(h) && !hintProblem(h));
  const helpMarks = (Array.isArray(g.helpMarks) ? g.helpMarks : []).filter(m => m && fits(m) && !markProblem(m, tours));
  const chooser = { ...g.chooser, paths };
  for (const [k, ok] of [['columns', v => Number.isInteger(v) && v >= 1 && v <= 4], ['align', v => ['top', 'center'].includes(v)],
    ['width', v => Number.isFinite(v) && v >= 320 && v <= 960], ['skipLevel', v => LEVELS.includes(v)], ['skipMark', v => v && isText(v.target, 200) && (v.mark == null || markOk(v.mark))]]) {
    if (chooser[k] != null && !ok(chooser[k])) delete chooser[k];
  }
  const labels = {};
  if (g.labels && typeof g.labels === 'object') for (const k of LABEL_KEYS) if (isText(g.labels[k], 60)) labels[k] = g.labels[k];
  return { ...g, chooser, tours, hints, helpMarks, labels };
}

// Why a guide cannot be used, or null when it can.
function guideProblem(g) {
  if (!g || typeof g !== 'object') return 'not an object';
  if (g.schema !== SCHEMA) return `schema ${g.schema}`;
  if (!Number.isInteger(g.version) || g.version < 1) return 'version';
  if (!isText(g.updated, 40)) return 'updated';
  if (!g.chooser || !isText(g.chooser.title) || !Array.isArray(g.chooser.paths) || !g.chooser.paths.length) return 'chooser';
  if (g.chooser.columns != null && !(Number.isInteger(g.chooser.columns) && g.chooser.columns >= 1 && g.chooser.columns <= 4)) return 'chooser columns';
  if (g.chooser.skipLevel != null && !LEVELS.includes(g.chooser.skipLevel)) return 'chooser skipLevel';
  if (g.chooser.align != null && !['top', 'center'].includes(g.chooser.align)) return 'chooser align';
  if (g.chooser.skipMark != null && !(isText(g.chooser.skipMark.target, 200)
    && (g.chooser.skipMark.mark == null || markOk(g.chooser.skipMark.mark)))) return 'chooser skipMark';
  if (g.chooser.width != null && !(Number.isFinite(g.chooser.width) && g.chooser.width >= 320 && g.chooser.width <= 960)) return 'chooser width';
  const tours = g.tours && typeof g.tours === 'object' ? g.tours : null;
  if (!tours) return 'tours';
  for (const p of g.chooser.paths) {
    if (!isText(p.id, 40) || !isText(p.label) || !tours[p.id]) return `path ${p && p.id}`;
    if (p.level != null && !LEVELS.includes(p.level)) return `path level ${p.id}`;
  }
  for (const [id, tour] of Object.entries(tours)) {
    if (!Array.isArray(tour.steps) || !tour.steps.length) return `tour ${id}`;
    const flat = expandSteps(tours, id);
    if (!flat) return `tour ${id} includes a missing tour, itself, or nests more than 5 deep`;
    if (flat.length > 100) return `tour ${id}`;
    if (tour.title != null && !isText(tour.title, 80)) return `tour title ${id}`;
    for (const s of tour.steps) {
      if (s && typeof s === 'object' && 'include' in s) continue;
      const sp = stepProblem(s, id); if (sp) return sp;
    }
  }
  if (!Array.isArray(g.hints)) return 'hints';
  for (const h of g.hints) {
    const hp = hintProblem(h); if (hp) return hp;
  }
  const lp = labelsProblem(g.labels); if (lp) return lp;
  if (g.helpMarks != null) {
    if (!Array.isArray(g.helpMarks)) return 'helpMarks';
    for (const m of g.helpMarks) { const mp = markProblem(m, tours); if (mp) return mp; }
  }
  return null;
}

function readGuide(file, appVersion) {
  try { return prepareGuide(JSON.parse(fs.readFileSync(file, 'utf8')), appVersion); } catch { return null; }
}

class GuideRail {
  // opts: bundled (shipped file), kept (file to keep a newer copy in), apply(data)
  constructor(opts) {
    this.opts = opts;
    const shipped = readGuide(opts.bundled, opts.appVersion);
    const kept = readGuide(opts.kept, opts.appVersion);
    this.data = kept && (!shipped || kept.version > shipped.version) ? kept : shipped;
    this.current = this.data ? { version: this.data.version, updated: this.data.updated } : { version: 0, updated: '' };
  }

  // entry: this dataset's line from the public repo's index.json.
  async check(baseUrl, entry, get) {
    if (!entry || !(entry.version > this.current.version)) return 'current';
    try {
      const text = await get(`${baseUrl}${entry.file}`);
      if (sha256(text) !== entry.sha256) return 'failed';
      const data = prepareGuide(JSON.parse(text), this.opts.appVersion);
      if (!data || data.version !== entry.version) return 'failed';
      fs.mkdirSync(path.dirname(this.opts.kept), { recursive: true });
      fs.writeFileSync(`${this.opts.kept}.tmp`, text);
      fs.renameSync(`${this.opts.kept}.tmp`, this.opts.kept);
      this.data = data;
      this.current = { version: data.version, updated: data.updated };
      if (this.opts.apply) this.opts.apply(data);
      return 'updated';
    } catch { return 'failed'; }
  }
}

module.exports = { GuideRail, guideProblem, prepareGuide, readGuide, DATASET, SCHEMA, ACTIONS };
