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
const MAX_TEXT = 600;

const sha256 = text => crypto.createHash('sha256').update(text, 'utf8').digest('hex');
const isText = (s, max = MAX_TEXT) => typeof s === 'string' && s.length > 0 && s.length <= max;

// Why a guide cannot be used, or null when it can.
function guideProblem(g) {
  if (!g || typeof g !== 'object') return 'not an object';
  if (g.schema !== SCHEMA) return `schema ${g.schema}`;
  if (!Number.isInteger(g.version) || g.version < 1) return 'version';
  if (!isText(g.updated, 40)) return 'updated';
  if (!g.chooser || !isText(g.chooser.title) || !Array.isArray(g.chooser.paths) || !g.chooser.paths.length) return 'chooser';
  const tours = g.tours && typeof g.tours === 'object' ? g.tours : null;
  if (!tours) return 'tours';
  for (const p of g.chooser.paths) {
    if (!isText(p.id, 40) || !isText(p.label) || !tours[p.id]) return `path ${p && p.id}`;
  }
  for (const [id, tour] of Object.entries(tours)) {
    if (!Array.isArray(tour.steps) || !tour.steps.length || tour.steps.length > 12) return `tour ${id}`;
    for (const s of tour.steps) {
      if (!isText(s.title, 120) || !isText(s.text)) return `step in ${id}`;
      if (s.tab != null && !isText(s.tab, 20)) return `step tab in ${id}`;
      if (s.target != null && !isText(s.target, 200)) return `step target in ${id}`;
      if (s.link != null && !(isText(s.link.label, 120) && /^https:\/\//.test(s.link.url || ''))) return `step link in ${id}`;
    }
  }
  if (!Array.isArray(g.hints)) return 'hints';
  for (const h of g.hints) {
    if (!isText(h.id, 60) || !isText(h.event, 60) || !isText(h.text)) return `hint ${h && h.id}`;
    if (h.paths != null && !Array.isArray(h.paths)) return `hint paths ${h.id}`;
  }
  return null;
}

function readGuide(file) {
  try {
    const g = JSON.parse(fs.readFileSync(file, 'utf8'));
    return guideProblem(g) ? null : g;
  } catch { return null; }
}

class GuideRail {
  // opts: bundled (shipped file), kept (file to keep a newer copy in), apply(data)
  constructor(opts) {
    this.opts = opts;
    const shipped = readGuide(opts.bundled);
    const kept = readGuide(opts.kept);
    this.data = kept && (!shipped || kept.version > shipped.version) ? kept : shipped;
    this.current = this.data ? { version: this.data.version, updated: this.data.updated } : { version: 0, updated: '' };
  }

  // entry: this dataset's line from the public repo's index.json.
  async check(baseUrl, entry, get) {
    if (!entry || !(entry.version > this.current.version)) return 'current';
    try {
      const text = await get(`${baseUrl}${entry.file}`);
      if (sha256(text) !== entry.sha256) return 'failed';
      const data = JSON.parse(text);
      if (guideProblem(data) || data.version !== entry.version) return 'failed';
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

module.exports = { GuideRail, guideProblem, readGuide, DATASET, SCHEMA, ACTIONS };
