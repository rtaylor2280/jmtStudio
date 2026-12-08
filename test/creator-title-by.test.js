// A readme whose first line is "<Title> by <Name>" suggests the creator. [B-508]
//
// Runs the real detectVendor over readme text. The title line is only ever a
// suggestion (confidence 'structural', matchType 'titleBy'): the strict
// "by NAME" line still fills the field, and the title line is read on the
// first non-blank line only.
'use strict';

const fs = require('fs');
const path = require('path');
const V = require('../soundFontVendors.js');

let failed = 0;
const ok = (name, cond, why) => {
  if (!cond) failed++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}` + (cond || !why ? '' : `\n       ${why}`));
};

const srcOf = (files) => ({
  meta: { originalName: 'x.zip' },
  listAll: async () => Object.keys(files).map(f => ({ fileName: f, isDir: false, size: files[f].length })),
  readFile: async (f) => Buffer.from(files[f], 'utf8'),
});
const detect = (files, opts) => V.detectVendor(srcOf(files), opts);

// Invented names, so no curated row can match first.
const NAME = 'Quill Harrow Jr';
const OTHER = 'Lantern Hollow Audio';
for (const n of [NAME, OTHER]) {
  ok(`PRECONDITION: ${JSON.stringify(n)} is not in the curated table`,
     !V.vendors.some(v => String(v.displayName).toLowerCase() === n.toLowerCase()));
}

// The shape seen in the real archive: title, then "by", then the creator.
const FALLEN = [
  `FALLEN MASTER by ${NAME}`,
  '',
  "Inspired by Darth Vader's lightsaber as heard in Star Wars Rebels, you can relive the duel.",
  'Converted for Proffieboard.',
  '',
  `-${NAME}.`,
].join('\n');

(async () => {
  const r = await detect({ 'Fallen_Master/README.txt': FALLEN });
  ok('title line suggests the creator', r.vendor === NAME, `got ${JSON.stringify(r.vendor)}`);
  ok('as a suggestion, not a fill', r.confidence === 'structural', `got ${r.confidence}`);
  ok('tagged titleBy', r.matchType === 'titleBy', `got ${r.matchType}`);
  ok('says which file', r.matchedAt === 'Fallen_Master/README.txt', `got ${r.matchedAt}`);

  // Strict lines still fill, as before.
  for (const [line, want] of [
    ['by Mara Velling (http://example.com)', 'Mara Velling'],
    ['Created by Joe Smith', 'Joe Smith'],
    ['Author: Jane Doe', 'Jane Doe'],
    ['Font by Greyscale Fonts', 'Greyscale Fonts'],
  ]) {
    const s = await detect({ 'ReadMe.txt': `${line}\nmore text` });
    ok(`strict "${line}" still fills`, s.vendor === want && s.confidence === 'content' && s.matchType === 'genericCreator',
       `got ${JSON.stringify([s.vendor, s.confidence, s.matchType])}`);
  }

  // A strict line anywhere in the first eight wins over the title line.
  const both = await detect({ 'README.txt': `FALLEN MASTER by ${NAME}\nnotes\nCreated by Joe Smith` });
  ok('a strict line further down wins over the title line', both.vendor === 'Joe Smith' && both.confidence === 'content',
     `got ${JSON.stringify([both.vendor, both.confidence])}`);

  // First non-blank line only.
  const second = await detect({ 'README.txt': `Fallen Master\nFALLEN MASTER by ${NAME}` });
  ok('a title line that is not the first line suggests nothing', !second.vendor, `got ${JSON.stringify(second.vendor)}`);
  const blankFirst = await detect({ 'README.txt': `\n\n   \nFALLEN MASTER by ${NAME}` });
  ok('blank lines before the title line are skipped', blankFirst.vendor === NAME, `got ${JSON.stringify(blankFirst.vendor)}`);

  // Prose with a comma after the name does not match.
  const prose = await detect({ 'README.txt': "Inspired by Darth Vader's lightsaber as heard in Star Wars Rebels, you can relive it." });
  ok('a sentence that continues past a comma suggests nothing', !prose.vendor, `got ${JSON.stringify(prose.vendor)}`);

  // A lowercase name is not a name.
  const lower = await detect({ 'README.txt': 'sound pack made by me' });
  ok('a lowercase name suggests nothing', !lower.vendor, `got ${JSON.stringify(lower.vendor)}`);

  // Only readme-shaped files are read.
  const style = await detect({ 'Blade_Style.txt': `BLUE BLADE by ${NAME}` });
  ok('a non-readme file is not read', !style.vendor, `got ${JSON.stringify(style.vendor)}`);

  // A trailing site in parentheses becomes the website; anything else does not.
  const site = await detect({ 'README.txt': `FALLEN MASTER by ${NAME} (https://quill.example)` });
  ok('a parenthesised site is kept', site.vendor === NAME && site.vendorWebsite === 'https://quill.example',
     `got ${JSON.stringify([site.vendor, site.vendorWebsite])}`);
  const note = await detect({ 'README.txt': `FALLEN MASTER by ${NAME} (free version)` });
  ok('a parenthesised note is not a site', note.vendor === NAME && !note.vendorWebsite,
     `got ${JSON.stringify([note.vendor, note.vendorWebsite])}`);

  // Real first-line shapes measured across 1,065 readmes: the name stops before a date,
  // a note or an email, and an all-caps lead-in is not a title.
  for (const [line, want] of [
    [`'Tanos Blade' by ${NAME} - 01/07/2021`, NAME],
    [`'Dark Ani' by ${NAME} -2/21/2022`, NAME],
    [`'Dark Side' by ${NAME} - Created: 4/20/2022`, NAME],
    [`Free Sound Font For Proffie "Cybernetic Cerebrum" By ${NAME}. Requires OS8 with #define ENABLE_IDLE_SOUND`, NAME],
    [`"Z-6 Riot Baton HD" CF9 Saber Font by ${NAME} - October 2018`, NAME],
    [`Teensy - a SmoothSwing V2 font by ${NAME}.`, NAME],
    [`Some Tool is maintained by ${NAME} <someone@example.com>`, null],
    ['CREATED BY YOUR FRIENDLY NEIGHBORHOOD', null],
  ]) {
    const s = await detect({ 'README.txt': line });
    ok(`${JSON.stringify(line.slice(0, 50))} -> ${JSON.stringify(want)}`, (s.vendor || null) === want,
       `got ${JSON.stringify(s.vendor)}`);
  }

  // A creator the user already labelled, named in the readme, wins over the title line.
  const learned = V.learnedVendorsFrom([{ uuid: 'a', meta: { vendor: OTHER } }]);
  const l = await detect({ 'README.txt': `FALLEN MASTER by ${NAME}\nThanks to ${OTHER} for the hum.` }, { learned });
  ok('a learned creator named in the readme wins over the title line', l.vendor === OTHER && l.matchType === 'learnedVendor',
     `got ${JSON.stringify([l.vendor, l.matchType])}`);

  // The import review says where the suggestion came from.
  const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
  ok('the review names the first line of the readme', /titleBy \? \(v\.matchedAt \? `, from the first line of \$\{v\.matchedAt\}`/.test(html));

  if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
  console.log('\nall creator title-line tests passed');
})();
