// The getting-started guide: the shipped copy is valid, every path in the choice has a tour, every
// step's target is an element the app has, and the rail takes a newer copy only when its checksum and
// shape check out. [B-742]
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { GuideRail, guideProblem } = require('../guideRail');

let failed = 0;
const check = (name, ok, extra) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  <- ' + (extra ?? '')}`); if (!ok) failed++; };

const shippedFile = path.join(__dirname, '..', 'guideData.json');
const guide = JSON.parse(fs.readFileSync(shippedFile, 'utf8'));
const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');

check('the shipped guide is valid', guideProblem(guide) === null, guideProblem(guide));
check('three paths: new to Proffie, new to JMT Studio, quick start',
  guide.chooser.paths.map(p => p.id).join() === 'new-to-proffie,new-to-studio,quick-start');
const tabs = new Set([...html.matchAll(/class="tab[^"]*" data-tab="([a-z]+)"/g)].map(m => m[1]));
const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]));
for (const [id, tour] of Object.entries(guide.tours)) {
  for (const s of tour.steps) {
    if (s.tab) check(`${id}: "${s.title}" switches to a tab the app has`, tabs.has(s.tab), s.tab);
    const idSel = /^#([\w-]+)$/.exec(s.target || '');
    const tabSel = /^\.tab\[data-tab="(\w+)"\]$/.exec(s.target || '');
    // A plain #id or a tab is checked against the page; any other selector is the data's to get right
    // (a step whose target is not on screen shows its card in the middle).
    if (idSel || tabSel) check(`${id}: "${s.title}" points at an element the app has`, (idSel && ids.has(idSel[1])) || (tabSel && tabs.has(tabSel[1])), s.target);
  }
}
check('the last New to Proffie step links Customizing Your Proffie',
  guide.tours['new-to-proffie'].steps.at(-1).link.url === 'https://jmtfoundry.com/proffie-basics/');
check('the gear panel has Show the tour again', ids.has('btn-guide-replay'));
check('a guide with a path that has no tour is refused',
  guideProblem({ ...guide, chooser: { ...guide.chooser, paths: [...guide.chooser.paths, { id: 'nope', label: 'x' }] } }) !== null);
check('a step place that is not one of below, above, left, right or center is refused',
  guideProblem({ ...guide, tours: { ...guide.tours, 'quick-start': { steps: [{ title: 't', text: 'x', place: 'sideways' }] } } }) !== null);
check('a step seconds outside 2 to 120 is refused, inside is taken',
  guideProblem({ ...guide, tours: { ...guide.tours, 'quick-start': { steps: [{ title: 't', text: 'x', seconds: 0.5 }] } } }) !== null
  && guideProblem({ ...guide, tours: { ...guide.tours, 'quick-start': { steps: [{ title: 't', text: 'x', seconds: 8, place: 'right' }] } } }) === null);
check('a tour of 100 steps is taken, 101 is refused',
  guideProblem({ ...guide, tours: { ...guide.tours, 'quick-start': { steps: Array.from({ length: 100 }, (_, i) => ({ title: `s${i}`, text: 'x' })) } } }) === null
  && guideProblem({ ...guide, tours: { ...guide.tours, 'quick-start': { steps: Array.from({ length: 101 }, (_, i) => ({ title: `s${i}`, text: 'x' })) } } }) !== null);
check('a step link that is not https is refused',
  guideProblem({ ...guide, tours: { ...guide.tours, 'quick-start': { steps: [{ title: 't', text: 'x', link: { label: 'l', url: 'javascript:alert(1)' } }] } } }) !== null);

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'guide-'));
  const kept = path.join(dir, 'guide.json');
  let applied = null;
  const rail = new GuideRail({ bundled: shippedFile, kept, apply: d => { applied = d; } });
  check('starts from the shipped copy', rail.current.version === guide.version);
  const newer = JSON.stringify({ ...guide, version: guide.version + 1, updated: '2026-12-14' });
  const sha = crypto.createHash('sha256').update(newer, 'utf8').digest('hex');
  check('a wrong checksum is refused', await rail.check('x/', { version: guide.version + 1, file: 'guide.json', sha256: '0'.repeat(64) }, async () => newer) === 'failed' && !applied);
  check('a newer valid copy is taken, kept and applied', await rail.check('x/', { version: guide.version + 1, file: 'guide.json', sha256: sha }, async () => newer) === 'updated'
    && applied && applied.version === guide.version + 1 && fs.existsSync(kept));
  check('the same version again is current', await rail.check('x/', { version: guide.version + 1, file: 'guide.json', sha256: sha }, async () => newer) === 'current');
  const rail2 = new GuideRail({ bundled: shippedFile, kept });
  check('the kept newer copy is used at the next start', rail2.current.version === guide.version + 1);
  fs.rmSync(dir, { recursive: true, force: true });
  if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
  console.log('\nall passed');
})();
