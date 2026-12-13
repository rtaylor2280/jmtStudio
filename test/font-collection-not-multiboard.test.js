// A folder of many fonts is not one font's board builds, even when two of the fonts have a board in
// their names. [B-802] The real multi-board shapes still group as one font.
//
// A real card had 193 font folders at its root; two were named proffie_debug and stranger_proffie,
// so the board rule took the whole card as one font with proffie_debug as its Proffie build.
'use strict';

const { detectCandidates } = require('../soundFontCandidates.js');

let failed = 0;
const ok = (name, cond, why) => {
  if (!cond) failed++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}` + (cond || !why ? '' : `\n       ${why}`));
};

const FONT = ['hum.wav', 'in.wav', 'out.wav', 'font.wav', 'clsh1.wav', 'swng1.wav', 'blst1.wav', 'lock.wav', 'config.ini'];
function source(paths, name = 'SRC') {
  return { listAll: async () => paths.map(p => ({ fileName: p, isDir: false, size: 10 })), meta: { originalName: name } };
}
const font = dir => FONT.map(f => `${dir}/${f}`);
const show = r => r.candidates.map(c => `${c.path}${c.multiBoard ? ' (multi-board)' : ''}`).join(', ');

(async () => {
  console.log('— a collection of fonts —');
  {
    const paths = ['gesture.ini', 'global.ini',
      ...font('proffie_debug'), ...font('stranger_proffie'),
      ...font('Father_ROTJ'), ...font('Sabine'), ...font('Ahsoka'), ...font('Kylo'),
      'tracks/track1.wav', 'common/hum.wav', 'boot/boot1.wav'];
    const r = await detectCandidates(source(paths, 'CARD'));
    const got = r.candidates.map(c => c.path).sort();
    ok('every font on the card is its own font', got.join() === ['Ahsoka', 'Father_ROTJ', 'Kylo', 'Sabine', 'proffie_debug', 'stranger_proffie'].join(), show(r));
    ok('none of them is called multi-board', r.candidates.every(c => !c.multiBoard), show(r));
  }
  {
    // A folder of font zips where two zip names carry a board (seen in a real "Original Font Files").
    const files = ['K-NO-B Proffie.zip', 'Rogue CFX SS.zip', 'Halo Blade.zip', 'Soulcleaver.zip', 'Energy.zip'];
    const r = await detectCandidates(source(files, 'Original Font Files'));
    ok('a folder of font zips offers each Proffie font, the Proffie-named one too', r.candidates.map(c => c.path).sort().join() === ['Energy.zip', 'Halo Blade.zip', 'K-NO-B Proffie.zip', 'Soulcleaver.zip'].join(), show(r));
    ok('the CFX build in that folder is not offered as a Proffie font', !r.candidates.some(c => /CFX/.test(c.path)), show(r));
  }

  console.log('— real multi-board fonts still group —');
  {
    const r = await detectCandidates(source([...font('Darksaber/Proffie'), ...font('Darksaber/CFX'), ...font('Darksaber/Asteria'), ...font('Darksaber/Xeno3')], 'Darksaber'));
    ok('Proffie, CFX, Asteria and Xeno builds are one font', r.candidates.length === 1 && r.candidates[0].multiBoard && r.candidates[0].path === 'Darksaber/Proffie', show(r));
  }
  {
    const r = await detectCandidates(source([...font('Darksaber/Proffie'), ...font('Darksaber/CFX'), 'Darksaber/Extras/poster.jpg', 'Darksaber/readme.txt'], 'Darksaber'));
    ok('with an Extras folder and a readme beside them', r.candidates.length === 1 && r.candidates[0].multiBoard, show(r));
  }
  {
    const r = await detectCandidates(source([...font('Darksaber/Proffie'), ...font('Darksaber/CFX'), ...font('Darksaber/Sounds')], 'Darksaber'));
    ok('with one unlabeled folder beside the builds', r.candidates.length === 1 && r.candidates[0].multiBoard, show(r));
  }
  {
    // B-485: the Proffie original named for the font, the conversions named for their boards.
    const r = await detectCandidates(source([...font('Absorbed/Absorbed'), 'Absorbed/Renamed_to_CFX.zip', 'Absorbed/Renamed_to_XENO3.zip'], 'Absorbed'));
    ok('one font-named original beside board conversions (B-485)', r.candidates.length === 1 && r.candidates[0].multiBoard && r.candidates[0].path === 'Absorbed/Absorbed', show(r));
  }
  {
    const r = await detectCandidates(source(['Paradise/Proffie.zip', 'Paradise/CFX-GHv3.zip', 'Paradise/Asteria.zip', 'Paradise/Verso.zip', 'Paradise/Xeno3.zip'], 'Paradise'));
    ok('board zips side by side are one font', r.candidates.length === 1 && r.candidates[0].multiBoard, show(r));
  }

  if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
  console.log('\nall passed');
})();
