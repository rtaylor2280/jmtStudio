// A cache entry keeps the flashable .dfu and leaves the .elf, .map and compile_commands.json behind;
// the B-672 linkage verdict is stamped on it; a flash from the entry uses the stored image. [B-684]
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const Module = require('module');

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'b684-'));
const _load = Module._load;
Module._load = function (req, ...rest) {
  if (req === 'electron') return { app: { getPath: () => userData, isPackaged: false, getVersion: () => '0.0.0' } };
  return _load.call(this, req, ...rest);
};
const cache = require('../cacheManager');
const tc = require('../toolchain');

let passes = 0, failures = 0;
const ok = (name, cond, extra) => {
  if (cond) { passes++; console.log('PASS ', name); }
  else { failures++; console.log('FAIL ', name, extra === undefined ? '' : `\n      ${extra}`); }
};

const bin = Buffer.alloc(300000, 7);
const dfu = tc.withDfuSuffix(bin);
const build = (name, libLine) => {
  const d = path.join(userData, name);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'ProffieOS.ino.elf'), Buffer.alloc(4 * 1024 * 1024, 1));
  fs.writeFileSync(path.join(d, 'ProffieOS.ino.map'), `Archive member included\n${libLine}\n` + 'x'.repeat(1000000));
  fs.writeFileSync(path.join(d, 'compile_commands.json'), '[]');
  fs.writeFileSync(path.join(d, 'ProffieOS.ino.dfu'), dfu);
  fs.writeFileSync(path.join(d, 'build.options.json'), '{}');
  return d;
};
const jmtLib = 'C:/Users/x/AppData/Local/JMT/4.6.0-jmt/packages/proffieboard/hardware/stm32l4/4.6/system/STM32L4xx/Lib/libstm32l452.a(foo.o)';
const stockLib = 'C:/Users/x/AppData/Local/Arduino15/packages/proffieboard/hardware/stm32l4/4.6/system/STM32L4xx/Lib/libstm32l452.a(foo.o)';
const FQBN = 'proffieboard:stm32l4:ProffieboardV3-L452RE';
const save = (out, cfg, core) => cache.cacheCompileResult(out, cfg, FQBN, 'cdc_msc', 'h', core, 'now', '1.8.1');
const hit = (cfg, core) => cache.checkOnly(cfg, FQBN, 'cdc_msc', 'h', core).hit;

(async () => {
  const out = build('out-jmt', jmtLib);
  const r = save(out, 'cfgA', '4.6.0-jmt');
  const files = fs.readdirSync(r.cacheDir);
  ok('the entry keeps the .dfu', files.includes('ProffieOS.ino.dfu'), files.join(','));
  ok('and leaves the .elf, the .map and compile_commands.json behind',
    !files.some(f => /\.(elf|map)$/.test(f)) && !files.includes('compile_commands.json'), files.join(','));
  const bytes = files.reduce((s, f) => s + fs.statSync(path.join(r.cacheDir, f)).size, 0);
  ok('the entry is under 1 MB (the build was over 5 MB)', bytes < 1024 * 1024, bytes);
  const md = JSON.parse(fs.readFileSync(path.join(r.cacheDir, 'metadata.json'), 'utf8'));
  ok('a JMT build linked to the JMT library is stamped jmtLibLinked: true', md.jmtLibLinked === true, JSON.stringify(md));
  ok('and is a cache hit with no map to read', hit('cfgA', '4.6.0-jmt'));

  const out2 = build('out-stock', stockLib);
  save(out2, 'cfgB', '4.6.0-jmt');
  ok('a JMT build linked to the stock library is never a hit (B-672 still refuses it)', !hit('cfgB', '4.6.0-jmt'));

  const out3 = build('out-plain', stockLib);
  const r3 = save(out3, 'cfgC', '4.6.0');
  const md3 = JSON.parse(fs.readFileSync(path.join(r3.cacheDir, 'metadata.json'), 'utf8'));
  ok('a stock build carries no stamp and is a hit', !('jmtLibLinked' in md3) && hit('cfgC', '4.6.0'));

  const out4 = path.join(userData, 'out-nodfu');
  fs.mkdirSync(out4); fs.writeFileSync(path.join(out4, 'ProffieOS.ino.elf'), 'e'); fs.writeFileSync(path.join(out4, 'ProffieOS.ino.map'), 'm');
  const r4 = save(out4, 'cfgD', '4.6.0');
  ok('a build with no .dfu keeps its .elf, as before', fs.readdirSync(r4.cacheDir).includes('ProffieOS.ino.elf'));

  const logs = [];
  const prep = await tc.prepareFirmware((m) => logs.push(m), r.cacheDir);
  ok('a flash from the trimmed entry is prepared', prep.ok, JSON.stringify(prep) + ' ' + logs.join(' | '));
  if (prep.ok) {
    ok('with the stored image, byte for byte', Buffer.compare(fs.readFileSync(prep.dfuPath), dfu) === 0);
    ok('and the .bin beside it that the flash record reads', Buffer.compare(fs.readFileSync(path.join(path.dirname(prep.dfuPath), 'ProffieOS.bin')), bin) === 0);
  }
  const bad = Buffer.from(dfu); bad[1000] ^= 0xff;
  fs.writeFileSync(path.join(r.cacheDir, 'ProffieOS.ino.dfu'), bad);
  const prep2 = await tc.prepareFirmware(() => {}, r.cacheDir);
  ok('a damaged stored image is refused, not flashed', !prep2.ok && /damaged/.test(prep2.error || ''), JSON.stringify(prep2));

  fs.rmSync(userData, { recursive: true, force: true });
  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
})();
