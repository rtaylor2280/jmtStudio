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
check('each welcome path sets a tip level: beginner, intermediate, expert; Skip gives expert',
  guide.chooser.paths.map(p => p.level).join() === 'beginner,intermediate,expert' && guide.chooser.skipLevel === 'expert');
check('a tip level outside beginner, intermediate and expert is refused',
  guideProblem({ ...guide, hints: [{ id: 'x', event: 'tab:styles', text: 'x', level: 'guru' }] }) !== null
  && guideProblem({ ...guide, hints: [{ id: 'x', event: 'tab:styles', text: 'x', level: 'expert' }] }) === null);
check('Settings offers Beginner, Intermediate, Expert and Off for tips',
  /id="setting-guide-tips"[\s\S]{0,400}data-choice="beginner"[\s\S]{0,200}data-choice="intermediate"[\s\S]{0,200}data-choice="expert"[\s\S]{0,200}data-choice="off"/.test(html));
check('a step link that is not https is refused',
  guideProblem({ ...guide, tours: { ...guide.tours, 'quick-start': { steps: [{ title: 't', text: 'x', link: { label: 'l', url: 'javascript:alert(1)' } }] } } }) !== null);

{
  const g3 = { ...guide, hints: [...guide.hints,
    { id: 'old', event: 'config-opened', text: 'old', maxAppVersion: '1.8.1' },
    { id: 'new', event: 'config-opened', text: 'new', minAppVersion: '1.8.2' }] };
  const ids = v => prepareGuide(g3, v).hints.map(h => h.id).filter(id => id === 'old' || id === 'new').join(',');
  check('maxAppVersion keeps an item for that version and older, minAppVersion for that version and newer',
    ids('1.8.1') === 'old' && ids('1.8.2') === 'new' && ids('1.9.0') === 'new', `${ids('1.8.1')} / ${ids('1.8.2')} / ${ids('1.9.0')}`);
}
const choiceHint = (choices) => ({ ...guide, hints: [{ id: 'b', event: 'dismissed:x', text: 'pick', choices }] });
check('a tip with up to 4 choices is taken; 5, an empty list, a missing label or a non-https link is refused',
  guideProblem(choiceHint([{ id: 'a', label: 'A', tour: 'new-to-proffie' }, { id: 'b', label: 'B', link: 'https://jmtfoundry.com/' }])) === null
  && guideProblem(choiceHint([1, 2, 3, 4, 5].map(i => ({ id: `c${i}`, label: `C${i}` })))) !== null
  && guideProblem(choiceHint([])) !== null
  && guideProblem(choiceHint([{ id: 'a' }])) !== null
  && guideProblem(choiceHint([{ id: 'a', label: 'A', link: 'javascript:alert(1)' }])) !== null);
{
  const js = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'guide.js'), 'utf8');
  check('the engine fires dismissed:<id> and chose:<id>:<choice>, and a tip that comes due while one is open waits',
    /event\(`dismissed:\$\{id\}`\)/.test(js) && /event\(`chose:\$\{hint\.id\}:\$\{c\.id\}`\)/.test(js) && /if \(hintEl\) \{ hintQueue\.push\(hint\); return; \}/.test(js));
  check('a tip button can be renamed, or turned off only on a timed tip; Got it by default',
    /hint\.button === false && hint\.seconds \? '' : `<button class="modal-btn-primary" data-ok>\$\{esc\(hint\.button \|\| L\('gotIt'\)\)\}<\/button>`/.test(js)
    && guideProblem({ ...guide, hints: [{ id: 'x', event: 'tab:styles', text: 'x', button: false, seconds: 8 }] }) === null
    && guideProblem({ ...guide, hints: [{ id: 'x', event: 'tab:styles', text: 'x', button: false }] }) !== null
    && guideProblem({ ...guide, hints: [{ id: 'x', event: 'tab:styles', text: 'x', button: 'Thanks' }] }) === null
    && guideProblem({ ...guide, hints: [{ id: 'x', event: 'tab:styles', text: 'x', button: 7 }] }) !== null);
  check('the first-run welcome waits for the data rail guide check', /checkGuideNow\?\.\(\)/.test(js));
  check('the tour card and tips use the app card background, so light mode reads', !/--c-bg-panel/.test(js) && /var\(--c-bg-card/.test(js));
}

{
  const withMarks = (helpMarks) => ({ ...guide, helpMarks });
  check('a help mark opens an existing tour or a tip; one with neither, both, or a missing tour is refused',
    guideProblem(withMarks([{ id: 'a', target: '#x', tour: 'new-to-proffie' }, { id: 'b', target: '#y', text: 'hi', dismissible: false }])) === null
    && guideProblem(withMarks([{ id: 'a', target: '#x' }])) !== null
    && guideProblem(withMarks([{ id: 'a', target: '#x', tour: 'new-to-proffie', text: 'hi' }])) !== null
    && guideProblem(withMarks([{ id: 'a', target: '#x', tour: 'nope' }])) !== null);
  check('a bad help mark is left out by itself at run time; the guide still loads',
    prepareGuide(withMarks([{ id: 'a', target: '#x', tour: 'nope' }, { id: 'b', target: '#y', text: 'hi' }]), '1.8.2').helpMarks.map(m => m.id).join() === 'b');
  const js = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'guide.js'), 'utf8');
  check('Settings has Show tips again, which clears seen tips and hidden marks',
    /id="btn-guide-reset-tips"/.test(html) && /resetTips: \(\) => \{ saveState\(\{ hintsSeen: \[\], hintCounts: \{\}, hiddenMarks: \[\] \}\)/.test(js));
  check('a tour or tip opened from a ? has a Keep showing box, checked, on every step; clearing it hides that ?',
    /keepTour: 'Keep showing this tour'/.test(js) && /keepTip: 'Keep showing this tip'/.test(js) && /running\.keep !== false \? ' checked'/.test(js)
    && /if \(running && running\.mark && running\.keep === false\) hideMark\(running\.mark\.id\);/.test(js) && !/Hide this \?/.test(js));
  check('labels can override the engine words; an unknown key or a long one is refused; the defaults stay the current words',
    guideProblem({ ...guide, labels: { keepTour: 'Keep showing this help', keepTip: 'Keep showing this help' } }) === null
    && guideProblem({ ...guide, labels: { sparkle: 'x' } }) !== null
    && guideProblem({ ...guide, labels: { next: 'x'.repeat(61) } }) !== null
    && prepareGuide({ ...guide, labels: { next: 'Onward', sparkle: 'x' } }, '1.8.2').labels.next === 'Onward'
    && !('sparkle' in prepareGuide({ ...guide, labels: { next: 'Onward', sparkle: 'x' } }, '1.8.2').labels)
    && /next: 'Next', done: 'Done', gotIt: 'Got it'/.test(js));
  check('spotlight is a mark: it darkens all but the target, dim 10 to 90 (60 if unset), and not inside a tour',
    guideProblem({ ...guide, hints: [{ id: 'x', event: 'tab:styles', text: 'x', target: '#a', mark: ['spotlight', 'ring'], spotlightDim: 70 }] }) === null
    && guideProblem({ ...guide, hints: [{ id: 'x', event: 'tab:styles', text: 'x', target: '#a', mark: 'spotlight', spotlightDim: 95 }] }) !== null
    && /marks\.includes\('spotlight'\) && !running/.test(js) && /opts\.spotlightDim == null \? 60/.test(js));
  check('the welcome opened again lists the titled mini tours', /replay: \(\) => showChooser\(true\)/.test(js) && /More tours/.test(js));
}

{
  const seg = { steps: [{ title: 'Shared A', text: 'a' }, { title: 'Shared B', text: 'b' }] };
  const t = (steps) => ({ ...guide, tours: { ...guide.tours, seg, combo: { title: 'Combo', steps } } });
  const p = prepareGuide(t([{ title: 'Own', text: 'o' }, { include: 'seg' }]), '1.8.2');
  check('an include step plays the included tour in place, as one tour',
    p.tours.combo.steps.map(s => s.title).join() === 'Own,Shared A,Shared B' && guideProblem(t([{ include: 'seg' }])) === null);
  check('an include of a missing tour, or a tour including itself, is refused by the check; at run time only the include is lost',
    guideProblem(t([{ include: 'nope' }])) !== null
    && guideProblem({ ...guide, tours: { ...guide.tours, loop: { steps: [{ title: 'x', text: 'x' }, { include: 'loop' }] } } }) !== null
    && prepareGuide(t([{ title: 'Own', text: 'o' }, { include: 'nope' }]), '1.8.2').tours.combo.steps.map(s => s.title).join() === 'Own');
}

{
  const js = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'guide.js'), 'utf8');
  const bp = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'buildPanel.js'), 'utf8');
  check('board-connected fires when a Proffieboard shows up on a port; config-changed on the first unsaved change',
    /if \(board && !_guideBoardShown\) window\.jmtGuide\?\.event\('board-connected'\)/.test(bp) && /Proffieboards, select port\$\/\.test/.test(bp)
    && /if \(v && !isDirty && fileIsOpen\) window\.jmtGuide\?\.event\('config-changed'\)/.test(html));
  check('each way of opening a config fires config-from-<source>: template, blank, card, file, restored',
    /event\(`config-from-\$\{opts\.source\}`\)/.test(html)
    && ['card', 'file', 'restored'].every(x => html.includes(`source: '${x}'`)) && html.includes(`source: choice === 'template' ? 'template' : 'blank'`));
  check('opening a source fires source-opened and a font fires font-opened; font-imported and style-added are watched',
    /'modal-sf-source-detail': 'source-opened', 'modal-sf-entry-detail': 'font-opened'/.test(js)
    && /event\('style-added'\)/.test(js) && /event\('font-imported'\)/.test(js) && /jmtGuide\?\.watchStyles\(/.test(html) && /jmtGuide\?\.watchLibrary\(/.test(html));
  check('a tip can wait for other events to have happened first (afterEvents), ever or this session',
    guideProblem({ ...guide, hints: [{ id: 'x', event: 'tab:soundfonts', text: 'x', afterEvents: ['compile-done'], afterScope: 'session' }] }) === null
    && guideProblem({ ...guide, hints: [{ id: 'x', event: 'tab:soundfonts', text: 'x', afterScope: 'forever' }] }) !== null
    && /afterOk\(h, st\)/.test(js) && /record\(name\);/.test(js) && /record\(`\$\{prefix\}:\$\{value\}`\)/.test(js));
  check('a step or tip can name a list of targets (first on screen wins) and a when of config-open or no-config',
    guideProblem({ ...guide, tours: { ...guide.tours, x: { steps: [{ title: 't', text: 'x', target: ['#a', '#b'], when: 'config-open' }] } } }) === null
    && guideProblem({ ...guide, hints: [{ id: 'h', event: 'tab:styles', text: 'x', target: ['#a', '#b'], when: 'no-config' }] }) === null
    && guideProblem({ ...guide, tours: { ...guide.tours, x: { steps: [{ title: 't', text: 'x', when: 'sometimes' }] } } }) !== null
    && guideProblem({ ...guide, tours: { ...guide.tours, x: { steps: [{ title: 't', text: 'x', target: ['#a', '#b', '#c', '#d', '#e', '#f'] }] } } }) !== null
    && /const steps = tour\.steps\.filter\(whenHolds\)/.test(js) && /whenHolds\(h\)/.test(js));
}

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
