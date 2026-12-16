// Fonts in one import that would share a name take the folders that tell them apart. [B-823]
//
// KSith x Kyberphonic "The Survivor II" ships each color as Color/Crossguard/Proffie and
// Color/Single/Proffie, so every color came out named Crossguard or Single.
'use strict';

const C = require('../soundFontCandidates.js');

let failed = 0;
const ok = (name, cond, why) => {
  if (!cond) failed++;
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}` + (cond || !why ? '' : `\n       ${why}`));
};

const FONT = ['hum.wav', 'in.wav', 'out.wav', 'font.wav', 'clsh1.wav', 'swng1.wav', 'blst1.wav', 'lock.wav', 'config.ini'];
const font = dir => FONT.map(f => `${dir}/${f}`);
function source(paths, name = 'SRC') {
  return { listAll: async () => paths.map(p => ({ fileName: p, isDir: false, size: 10 })), meta: { originalName: name } };
}
const S = C.INNER_ZIP_SEP;

(async () => {
  console.log('— the Survivor II layout, as a folder —');
  {
    const paths = [];
    for (const color of ['Blue', 'Cyan', 'Green']) {
      for (const hilt of ['Crossguard', 'Single']) {
        for (const board of ['Proffie', 'CFX-GHv3', 'Xeno3']) paths.push(...font(`${color}/${hilt}/${board}`));
      }
    }
    paths.push(...font('Party/Party/Crossguard/Proffie'), ...font('Party/Party/Single/Proffie'));
    paths.push(...font('Party/Fett263_Version/Crossguard'), ...font('Party/Fett263_Version/Single'));
    const r = await C.detectCandidates(source(paths, 'Survivor II Bundle'));
    const names = r.candidates.map(c => c.name).sort();
    const want = ['Blue_Crossguard', 'Blue_Single', 'Cyan_Crossguard', 'Cyan_Single', 'Green_Crossguard', 'Green_Single',
      'Party_Fett263_Version_Crossguard', 'Party_Fett263_Version_Single', 'Party_Crossguard', 'Party_Single'].sort();
    ok('each font takes its color (and Party its version)', names.join() === want.join(), names.join(', '));
    ok('no two fonts share a name', new Set(names.map(n => n.toLowerCase())).size === names.length, names.join(', '));
  }

  console.log('— fonts that already differ keep their names —');
  {
    const r = await C.detectCandidates(source([...font('Pack/Ahsoka'), ...font('Pack/Sabine'), ...font('Pack/Huyang')], 'Pack'));
    ok('Ahsoka, Sabine and Huyang stay as they are', r.candidates.map(c => c.name).sort().join() === 'Ahsoka,Huyang,Sabine', r.candidates.map(c => c.name).join());
  }

  console.log('— inside inner zips (the zip of zips) —');
  {
    const cands = [
      { name: 'Crossguard', path: `Blue.zip${S}Blue/Crossguard/Proffie` },
      { name: 'Crossguard', path: `Cyan.zip${S}Cyan/Crossguard/Proffie` },
      { name: 'Crossguard', path: `Party.zip${S}Party/Fett263_Version/Crossguard` },
      { name: 'Crossguard', path: `Party.zip${S}Party/Party/Crossguard/Proffie` },
      { name: 'Ahsoka', path: 'Ahsoka.zip' },
    ];
    C.nameClashingCandidates(cands);
    ok('the zip name and a folder of the same name count once',
      cands.map(c => c.name).join() === 'Blue_Crossguard,Cyan_Crossguard,Party_Fett263_Version_Crossguard,Party_Crossguard,Ahsoka',
      cands.map(c => c.name).join());
  }

  console.log('— names across a bulk run —');
  {
    ok('a source name leads the folders', C.nameSegments('Cyan/Crossguard/Proffie', 'Cyan').join('_') === 'Cyan_Crossguard',
      C.nameSegments('Cyan/Crossguard/Proffie', 'Cyan').join('_'));
    const two = C.namesThatDiffer([{ path: 'Blue/Crossguard/Proffie', leading: 'Blue' }, { path: 'Cyan/Crossguard/Proffie', leading: 'Cyan' }]);
    ok('two fonts from two zips are told apart by color', two.join() === 'Blue_Crossguard,Cyan_Crossguard', two.join());
  }

  console.log('— Party.zip on its own (bulk import of the unzipped pack) —');
  {
    const cands = [
      { name: 'Crossguard', path: 'Party/Fett263_Version/Crossguard' },
      { name: 'Single', path: 'Party/Fett263_Version/Single' },
      { name: 'Crossguard', path: 'Party/Party/Crossguard/Proffie' },
      { name: 'Single', path: 'Party/Party/Single/Proffie' },
    ];
    C.nameClashingCandidates(cands, 'Party');
    ok('a top folder named like its zip stays in the name', cands.map(c => c.name).join() ===
      'Party_Fett263_Version_Crossguard,Party_Fett263_Version_Single,Party_Crossguard,Party_Single', cands.map(c => c.name).join());
  }
  {
    const cands = [
      { name: 'Crossguard', path: 'Survivor II Bundle/Blue/Crossguard/Proffie' },
      { name: 'Crossguard', path: 'Survivor II Bundle/Cyan/Crossguard/Proffie' },
    ];
    C.nameClashingCandidates(cands, 'Downloads');
    ok('a wrapper folder named otherwise is left out', cands.map(c => c.name).join() === 'Blue_Crossguard,Cyan_Crossguard', cands.map(c => c.name).join());
  }

  console.log('— nothing to tell them apart —');
  {
    const same = C.namesThatDiffer([{ path: 'A/Font' }, { path: 'A/Font' }]);
    ok('two fonts at the same path keep their own names (the importer then numbers them)', same.every(n => n === null), String(same));
  }

  console.log(failed ? `\n${failed} FAILED` : '\nall ok');
  process.exit(failed ? 1 : 0);
})();
