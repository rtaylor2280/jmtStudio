// What a file is decides its row, never the door. [B-824, rule 1, step 3]
//
// A package carrying a font and a voicepack is one review with both kinds of row; a common folder found in it
// is built at Add to Library from the stored source; one you have already (built from this source, or the
// same sounds from another download) shows as yours. A pick with fonts in it, made through the common
// folder door, goes to the font import.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const S = require('../soundFontSources');
const C = require('../soundFontCommon');

let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return; }
  failures++;
  console.log(`  FAIL ${label}${detail ? ` - ${detail}` : ''}`);
}
function wav(tag) {
  const data = Buffer.from(String(tag).padEnd(128, '.'));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
function write(root, files) {
  for (const [rel, body] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, body);
  }
}
const VOICE = { 'boot.wav': wav('V-BOOT'), 'font.wav': wav('V-FONT'), 'mnum/1.wav': wav('V-ONE'), 'mnum/2.wav': wav('V-TWO') };
const FONT = Object.fromEntries(['hum', 'font', 'in', 'out', 'clsh1', 'swng1', 'blst1', 'boot'].map((s) => [`${s}.wav`, wav(`F-${s}`)]));

(async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jmt-b824-kind-'));
  const ud = path.join(root, 'userData');

  console.log('a package with a font and a voicepack');
  const pkg = path.join(root, 'Package');
  write(pkg, Object.assign({}, ...Object.entries(FONT).map(([k, v]) => ({ [`Hero/${k}`]: v })),
    ...Object.entries(VOICE).map(([k, v]) => ({ [`Hero_Voice/common/${k}`]: v }))));
  const a = await S.importSource({ userData: ud, sourcePath: pkg, originalName: 'Package', metadata: {} });
  check('stored', a && a.ok);
  let packs = C.commonPacksInSource(ud, a.uuid);
  check('the voicepack is a common folder row, named for the folder that holds it', packs.length === 1
    && packs[0].subPath === 'Hero_Voice/common' && packs[0].name === 'Hero_Voice' && !packs[0].owned, JSON.stringify(packs));

  const b = await C.buildCommonFromSource(ud, { sourceUuid: a.uuid, subPath: packs[0].subPath, name: packs[0].name, importedFrom: 'Package' });
  check('built at Add to Library from the stored source', b && b.ok && b.name === 'Hero_Voice', JSON.stringify(b));
  const m = C.getCommon(ud, b.uuid).meta;
  check('it points at its subtree of the source', m.sourceUuid === a.uuid && m.sourceSubPath === 'Hero_Voice/common');
  check('it holds the voicepack\'s files', fs.existsSync(path.join(C.commonRoot(ud), b.uuid, 'files', 'mnum', '2.wav')));
  packs = C.commonPacksInSource(ud, a.uuid);
  check('built from this source, the row now shows it as yours', packs[0].owned && packs[0].owned.uuid === b.uuid, JSON.stringify(packs));

  console.log('the same voicepack in another download');
  const other = path.join(root, 'Voice_Only');
  write(other, Object.fromEntries(Object.entries(VOICE).map(([k, v]) => [`Voice_Only/common/${k}`, v])));
  const o = await S.importSource({ userData: ud, sourcePath: other, originalName: 'Voice_Only', metadata: {} });
  const op = C.commonPacksInSource(ud, o.uuid);
  check('recognized as yours by its sounds', op.length === 1 && op[0].owned && op[0].owned.uuid === b.uuid, JSON.stringify(op));

  console.log('the doors');
  {
    const html = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
    const door = html.slice(html.indexOf('const _sfImportCommon = async'), html.indexOf('const _sfImportCommon = async') + 6000);
    check('the common folder door hands a pick with fonts to the font import',
      /_fp = await window\.electronAPI\.fontsInPick\(\{ path: pick\.filePath \}\)/.test(door) && /await window\._sfImportSourceFromPath\(pick\.filePath\);/.test(door));
    check('the review loads common folder rows on every path into it', (html.match(/await _sfLoadCommonPacks\(\);/g) || []).length === 3);
    check('ticked common folder rows are built at Add to Library', /await window\.electronAPI\.buildCommonFromSource\(\{ uuid: _packBase\.uuid \|\| _sfImport\.uuid/.test(html));
    check('a joined piece\'s common folder is built from where it lands in the source', /pre: `\$\{_sfImport\.stagedJoin\.as\}\/` \}/.test(html));
    check('only common folders, all yours: the short question, not an empty review',
      /if \(!\(_sfImport\.candidates \|\| \[\]\)\.length && _pk\.length && _pk\.every\(\(p\) => p\.owned\)/.test(html)
      && /const _ans = await _sfAskAlready\(\{\s*title: _pk\.length === 1 \? 'Common folder already in your library'/.test(html));
    check('a common folder built here is named in the summary', /The common folder <strong>\$\{esc\(builtCommons\[0\]\)\}<\/strong> was added\./.test(html)
      && /restoredNames\.length > 0 \|\| builtCommons\.length > 0\)\);/.test(html));
  }

    {
    const html2 = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
    const ok = (html2.match(/const inImport = new Set\(covers \|\| \[\]\);/g) || []).length === 2
      && /_sfImport\.candidates = \[\.\.\.held\.filter\(\(c\) => inImport\.has\(c\.path \|\| ''\) && !under\(c\.path \|\| ''\)\), \.\.\.piece\];/.test(html2)
      && /_sfImport\.candidates = held\.filter\(\(c\) => inImport\.has\(c\.path \|\| ''\)\);/.test(html2)
      && /_joinNoFonts \? '' : '<div class="sf-import-hint">Nothing JMT Studio can import/.test(html2)
      && /\? \(sourceLabel \? `Add more files to \$\{sourceLabel\}` : 'Add more files to source'\)/.test(html2)
      && /\} else if \(_stagedDone\) \{[\s\S]{0,400}went into \$\{sd\.into\}/.test(html2)
      && /_jUnsub = window\.electronAPI\.onSourceImportProgress\(/.test(html2);
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} a review of your source lists only what is in the import; extras with no font show no fonts section`);
    if (!ok) failures++;
  }
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
