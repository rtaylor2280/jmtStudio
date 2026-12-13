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
const MARKS = ['none', 'ring', 'pulse', 'zoom', 'highlight', 'underline'];
// One mark name, or a list of them.
const markOk = m => (Array.isArray(m) ? m.length > 0 && m.length <= 5 && m.every(x => MARKS.includes(x)) : MARKS.includes(m));
const MAX_TEXT = 2000;   // a step's or tip's words; well past anything a card should hold

const sha256 = text => crypto.createHash('sha256').update(text, 'utf8').digest('hex');
const isText = (s, max = MAX_TEXT) => typeof s === 'string' && s.length > 0 && s.length <= max;

function stepProblem(s, id) {
  if (!isText(s.title, 120) || !isText(s.text)) return `step in ${id}`;
  if (s.tab != null && !isText(s.tab, 20)) return `step tab in ${id}`;
  if (s.target != null && !isText(s.target, 200)) return `step target in ${id}`;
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
  return null;
}

function hintProblem(h) {
  if (!isText(h.id, 60) || !isText(h.event, 300) || (!h.markOnly && !isText(h.text))) return `hint ${h && h.id}`;
  if (h.markOnly && !isText(h.target, 200)) return `hint markOnly needs a target ${h.id}`;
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
  if (h.mark != null && !markOk(h.mark)) return `hint mark ${h.id}`;
  if (h.pulse != null && typeof h.pulse !== 'boolean') return `hint pulse ${h.id}`;
  if (h.place != null && !['below', 'above', 'left', 'right', 'center'].includes(h.place)) return `hint place ${h.id}`;
  if (h.delay != null && !(Number.isFinite(h.delay) && h.delay >= 0 && h.delay <= 60)) return `hint delay ${h.id}`;
  if (h.count != null && !(Number.isInteger(h.count) && h.count >= 1 && h.count <= 100)) return `hint count ${h.id}`;
  if (h.after != null && !isText(h.after, 60)) return `hint after ${h.id}`;
  if (h.target != null && !isText(h.target, 200)) return `hint target ${h.id}`;
  if (h.minAppVersion != null && !/^\d+\.\d+\.\d+$/.test(h.minAppVersion)) return `hint minAppVersion ${h.id}`;
  if (h.level != null && !LEVELS.includes(h.level)) return `hint level ${h.id}`;
  return null;
}

// x.y.z at or above min.
function atLeast(have, min) {
  const a = String(have || '0').split('.').map(Number), b = String(min).split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0); }
  return true;
}

// The guide this app can use. Items marked for a newer app (minAppVersion) are left out, and a step,
// tip or path that fails its own check is dropped by itself; only a guide whose shape is broken (no
// welcome, no paths left) is refused. guideProblem below stays strict, for checking a guide before
// it is published.
function prepareGuide(g, appVersion) {
  if (!g || typeof g !== 'object' || g.schema !== SCHEMA || !Number.isInteger(g.version) || g.version < 1 || !isText(g.updated, 40)) return null;
  if (!g.chooser || !isText(g.chooser.title) || !Array.isArray(g.chooser.paths)) return null;
  const fits = (o) => !o.minAppVersion || atLeast(appVersion, o.minAppVersion);
  const tours = {};
  for (const [id, tour] of Object.entries(g.tours && typeof g.tours === 'object' ? g.tours : {})) {
    const steps = (Array.isArray(tour && tour.steps) ? tour.steps : []).filter(s => s && fits(s) && !stepProblem(s, id)).slice(0, 100);
    if (steps.length) tours[id] = { ...tour, steps };
  }
  const paths = g.chooser.paths.filter(p => p && fits(p) && isText(p.id, 40) && isText(p.label) && tours[p.id]).map(p => (p.level != null && !LEVELS.includes(p.level) ? { ...p, level: undefined } : p));
  if (!paths.length) return null;
  const hints = (Array.isArray(g.hints) ? g.hints : []).filter(h => h && fits(h) && !hintProblem(h));
  const chooser = { ...g.chooser, paths };
  for (const [k, ok] of [['columns', v => Number.isInteger(v) && v >= 1 && v <= 4], ['align', v => ['top', 'center'].includes(v)],
    ['width', v => Number.isFinite(v) && v >= 320 && v <= 960], ['skipLevel', v => LEVELS.includes(v)], ['skipMark', v => v && isText(v.target, 200) && (v.mark == null || markOk(v.mark))]]) {
    if (chooser[k] != null && !ok(chooser[k])) delete chooser[k];
  }
  return { ...g, chooser, tours, hints };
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
    if (!Array.isArray(tour.steps) || !tour.steps.length || tour.steps.length > 100) return `tour ${id}`;
    for (const s of tour.steps) {
      const sp = stepProblem(s, id); if (sp) return sp;
    }
  }
  if (!Array.isArray(g.hints)) return 'hints';
  for (const h of g.hints) {
    const hp = hintProblem(h); if (hp) return hp;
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
