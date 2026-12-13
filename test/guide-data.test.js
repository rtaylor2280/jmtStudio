// The getting-started guide: the shipped copy is valid, every path in the choice has a tour, every
// step's target is an element the app has, and the rail takes a newer copy only when its checksum and
// shape check out. [B-742]
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { GuideRail, guideProblem, prepareGuide } = require('../guideRail');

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
{
  // At run time one item cannot take the whole guide away.
  const qs = guide.tours['quick-start'].steps;
  const g2 = { ...guide, tours: { ...guide.tours, 'quick-start': { steps: [...qs, { title: 'later', text: 'x', mark: 'sparkle', minAppVersion: '1.9.0' }, { title: 'bad', text: 'x', mark: 'sparkle' }] } },
    hints: [...guide.hints, { id: 'n1', event: 'tab:styles', text: 'x', minAppVersion: '9.0.0' }, { id: 'n2', event: 'tab:styles', text: 'x', seconds: 999 }] };
  const p = prepareGuide(g2, '1.8.1');
  check('a step marked for a newer app is left out, and the rest of the tour stays', p && p.tours['quick-start'].steps.length === qs.length);
  check('a step that fails its check is dropped by itself', p && !p.tours['quick-start'].steps.some(s => s.title === 'bad'));
  check('a tip marked for a newer app, and a tip that fails its check, are each dropped by themselves',
    p && p.hints.length === guide.hints.length && !p.hints.some(h => h.id === 'n1' || h.id === 'n2'));
  const p19 = prepareGuide(g2, '1.9.0');
  check('on the app it was marked for, a mark this build does not know still drops only that step', p19 && p19.tours['quick-start'].steps.some(s => s.title === 'later') === false);
  check('a path whose tour has nothing left is left out; no paths at all refuses the guide',
    prepareGuide({ ...guide, tours: { ...guide.tours, 'quick-start': { steps: [{ title: 'bad', text: 'x', mark: 'sparkle' }] } } }, '1.8.1').chooser.paths.length === 2
    && prepareGuide({ ...guide, chooser: { ...guide.chooser, paths: [] } }, '1.8.1') === null);
}
check('each welcome path sets a tip level: beginner, intermediate, expert; Skip gives intermediate',
  guide.chooser.paths.map(p => p.level).join() === 'beginner,intermediate,expert' && guide.chooser.skipLevel === 'intermediate');
check('a tip level outside beginner, intermediate and expert is refused',
  guideProblem({ ...guide, hints: [{ id: 'x', event: 'tab:styles', text: 'x', level: 'guru' }] }) !== null
  && guideProblem({ ...guide, hints: [{ id: 'x', event: 'tab:styles', text: 'x', level: 'expert' }] }) === null);
check('Settings offers Beginner, Intermediate, Expert and Off for tips',
  /id="setting-guide-tips"[\s\S]{0,400}data-choice="beginner"[\s\S]{0,200}data-choice="intermediate"[\s\S]{0,200}data-choice="expert"[\s\S]{0,200}data-choice="off"/.test(html));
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
