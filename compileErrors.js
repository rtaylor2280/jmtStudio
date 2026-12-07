// Compile-failure summarisation. Pure text in, pure text out - no fs, no child
// process, no electron - which is the entire reason it lives in its own file.
//
// It used to live in toolchain.js, and test/compile-error-extract.test.js could
// not require toolchain (cacheManager pulls in electron), so the test carried its
// OWN COPY of every function below. That copy passed while the real one failed:
// on 2026-08-15 a genuine FLASH overflow reached the user as
//     .../ld.exe: region…
//     collect2.exe: error: ld returned 1 exit status
// with the byte count clipped away, and the suite was green the whole time.
//
// A test that reimplements the thing it tests is testing itself. One owner,
// imported by both. (2026-08-15)

'use strict';

const { resolve: _resolveMatrix } = require('./compileErrorMatrix');

const _ANSI_RE = /\[[0-9;]*[A-Za-z]/g;
function _stripAnsi(s) { return String(s).replace(_ANSI_RE, ''); }

// g++ invocation - every -D, every -I - on ONE line, so a naive tail slice is
// thousands of characters of include paths. These are never the reason a build
// failed, so they are never the summary.
const _CMD_ECHO_RE = /^>|-mcpu=|\/bin\/arm-none-eabi-|[\\/]ctags/;

// Lines that do carry a reason when no compiler diagnostic was produced at all.
const _FAILURE_SIGNAL_RE = new RegExp([
  'Error during build', 'fatal error', 'undefined reference', 'overflowed by',
  'will not fit', 'collect2', 'internal compiler error', 'cc1plus', 'Killed',
  'out of memory', 'std::bad_alloc', 'lto-wrapper',
  'No such file or directory', 'Invalid FQBN', 'not installed',
].join('|'), 'i');

// The compile failed but produced no `error:` diagnostic. The old fallback
// returned the last ten non-empty lines verbatim, which for an arduino-cli
// failure is its own post-failure "Used library / Used platform" table plus the
// echoed compiler command - presented to the user as the reason their build
// failed. Prefer lines that state a reason, drop command echoes, and clip.
// (2026-08-12)
// Toolchain diagnostics arrive prefixed with the full path to the tool that
// produced them, and that path is longer than the message. The real case:
//
//   C:/Users/.../arm-none-eabi/bin/ld.exe: region `FLASH' overflowed by 167560 bytes
//   ^------------------ 174 chars ------------------^ ^------ 41 chars ------^
//
// Clipping at 180 from the front therefore spent the whole budget on the path
// and cut the answer off one word early - the user saw "…/ld.exe: region…" on
// the one failure where the byte count is the entire point.
//
// Deliberately narrow: only strips when the path ends in an EXECUTABLE (.exe,
// or a bare `ld`/`collect2` on POSIX). A source diagnostic like
// `C:\...\my_config.h:431:1: error: …` must never match, or the summary would
// lose the file the user has to open. (2026-08-15)
const _TOOL_PATH_PREFIX_RE =
  /^(?:[A-Za-z]:)?[\\/][^\s]*?[\\/](?:ld|collect2|[^\\/\s]+\.exe):\s+/i;
function _stripToolPathPrefix(line) {
  return line.replace(_TOOL_PATH_PREFIX_RE, '');
}

function _fallbackFailureSummary(lines) {
  const MAX = 180;
  const clip = l => (l.length > MAX ? l.slice(0, MAX) + '…' : l);
  const usable = lines.filter(l =>
    l.trim() && !_CMD_ECHO_RE.test(l)
    // Was applied in extractCompileError only. This is the path an ld failure
    // actually takes, since "region `FLASH' overflowed" says neither "error"
    // nor "warning" - so the exit-status line reached the summary here even
    // though a comment three lines below explains why it must not. (2026-08-15)
    && !_LD_EXIT_NOISE_RE.test(l)
  );
  // NOT filtered here: `Error during build: exit status 1`. It is noise whenever
  // a real reason exists, but when arduino-cli reports nothing else it is the
  // only thing we can honestly say - and a test pins that. Dropping it wholesale
  // replaced a thin answer with no answer. (2026-08-15)
  const signal = usable.filter(l => _FAILURE_SIGNAL_RE.test(l));
  const picked = (signal.length ? signal : usable)
    .slice(-3)
    .map(l => clip(_stripToolPathPrefix(l.trim())));
  if (!picked.length) return 'The compiler stopped without reporting a reason.';
  return picked.join('\n');
}

// `collect2: error: ld returned 1 exit status` matches ` error: ` but is only the
// linker's exit announcement - the REASON is the line above it, e.g. "region
// `FLASH' overflowed by 5400 bytes", which says neither "error" nor "warning".
// Left in, it won the summary slot and hid the byte count on exactly the failure
// a flash-tight V2 owner most needs to read. (2026-08-12)
const _LD_EXIT_NOISE_RE = /collect2[^:]*:\s*error:\s*ld returned/i;

// ── Translated failures ────────────────────────────────────────────────────
//
// FIRST MIGRATED SIGNATURE of the error-translation matrix. The wording and the
// measurements below are not invented here - they come from `flash-overflow` in
// local/crucible/error-translations.js, which carries 44 signatures derived from
// ~180 real broken-config compiles, and whose own note reads "Backlogged as
// SURFACE THE OUT-OF-SPACE ERROR. We hold the measured numbers for the fix."
//
// It lives HERE rather than being required from local/ because local/ is not in a
// packaged build. Wiring the whole matrix in means deciding where 44 signatures
// live in a shipping app and how the git-hosted update path reaches them - real
// work, deliberately not done at once. When that lands, this function is the
// thing it replaces; do not let a second copy of these numbers appear meanwhile.
//
// WHY THIS ONE FIRST: it is the failure the per-plugin work exists for. Someone
// on a flash-tight V2.2 who picks an older Proffieboard Plugin to save space is
// exactly the person who hits this, and what they got was:
//   collect2.exe: error: ld returned 1 exit status
// (2026-08-15)
const _FLASH_OVERFLOW_RE = /region [`'"]?FLASH['"`]? overflowed by (\d+) bytes/i;

// Every number here is MEASURED, none derived.
//
// An earlier draft also quoted "one distinct style costs roughly 7,600 bytes,
// a preset about 24" from the translation corpus. Those are averages over ~180
// other people's configs, and printing them beside this user's byte count reads
// as a statement about THIS build. It is not one. Dropped.
//
// The capacity is read from boards.txt and the linker's FLASH region from the board's
// linker script; where they differ (a V3: 507,904 vs 524,288) the overflow is restated
// against the board's limit.
function _translateFlashOverflow(text, ctx) {
  const m = text.match(_FLASH_OVERFLOW_RE);
  if (!m) return null;
  // ld counts against its FLASH region; the board's limit (upload.maximum_size) is lower on a V3
  // by 16 KB. The gap is added, so the count runs to zero at the real limit and agrees with the
  // "text section exceeds available space" check that takes over below 512K. [B-739]
  const gap   = (ctx && ctx.maxFlash && ctx.linkerFlash > ctx.maxFlash)
    ? Number(ctx.linkerFlash) - Number(ctx.maxFlash) : 0;
  const n     = Number(m[1]) + gap;
  const over  = n.toLocaleString('en-US');
  // With the capacity line below, "over." needs no object - the next line names
  // the board and the limit. Without it, the sentence has to carry its own.
  const lines = [(ctx && ctx.maxFlash)
    ? `Config overflow: ${over} bytes over.`
    : `Config overflow: ${over} bytes over the board's flash.`];
  if (ctx && ctx.maxFlash) {
    const cap = Number(ctx.maxFlash);
    // capacity + overflow, with the overflow already counted against the capacity.
    // "Using X of Y available" contradicts itself - you cannot use more than is
    // available, and "of Y available" sets Y up as the pool being drawn from. A
    // reader stops on it and wonders whether the numbers are backwards. "Needs"
    // can exceed available; "using" cannot. And it takes a subject, or it is a
    // fragment the reader has to complete. (2026-08-15)
    lines.push(`Your config needs ${(cap + n).toLocaleString('en-US')} bytes. `
             + `${ctx.boardName} holds ${cap.toLocaleString('en-US')}.`);
  }
  // A BLANK LINE is how a message asks for separation. The renderer turns it into
  // a margin rather than an empty row, so the message states WHERE the break is
  // and the display decides what it costs. Messages without one are untouched.
  lines.push('', 'Reduce preset count or reuse styles across presets to fit.');
  return lines.join('\n');
}

// ── RAM overflow ───────────────────────────────────────────────────────────
//
// SECOND MIGRATED SIGNATURE, and unlike flash-overflow it has no entry in
// local/crucible/error-translations.js to migrate FROM - that matrix's 44
// signatures cover neither RAM nor a host out-of-memory. The numbers below come
// from local/crucible/ram-preset-ceiling.md, which measured the wall on both
// boards against the linker's own symbols. None is read off a datasheet.
//
// Two forms reach us and the message must not depend on which. The proffieboard
// linker script reserves 1,024 bytes of stack and asserts
// __StackLimit >= __HeapLimit, so the failure it actually produces is
// "region RAM overflowed with stack" and carries NO byte count. GNU ld's
// ordinary region form ("overflowed by N bytes") is accepted too, and the count
// is stated only when it is there.
//
// Board capacity is NOT quoted the way flash capacity is, because there is
// nothing honest to quote it from: proffieboard's boards.txt defines
// upload.maximum_size but no upload.maximum_data_size, which is the same reason
// arduino-cli prints a flash line and no RAM line.
const _RAM_OVERFLOW_RE =
  /region [`'"]?RAM['"`]? overflowed(?: by (\d+) bytes| with stack)?/i;

function _translateRamOverflow(text) {
  const m = text.match(_RAM_OVERFLOW_RE);
  if (!m) return null;
  const lines = [m[1]
    ? `Out of RAM: ${Number(m[1]).toLocaleString('en-US')} bytes over the board's memory.`
    : "Out of RAM: this config needs more memory than the board has."];
  // The whole value of this message is heading off the WRONG fix. "Out of
  // space" reads as "too many presets", and for RAM that is almost never true:
  // a preset costs 12 bytes plus 4 per blade - measured at exactly 16.0 B on a
  // single blade and linear from 1 to 8,378 presets - so the count needed to
  // fill RAM is in the thousands on both boards.
  //
  // What is deliberately NOT here is a cause. Nothing in this output names one,
  // and the obvious guess is wrong: an extra 144-LED blade's display buffer
  // costs a few hundred bytes against ~36 KB of headroom on a V2. Saying what
  // this is not, with a receipt, beats inventing what it is.
  lines.push('',
    'Presets are rarely the cause - each costs 12 bytes plus 4 per blade, so filling '
  + 'RAM takes thousands (a Proffieboard V2 links at 2,272 presets, a V3 at about '
  + '8,378, both measured). Deleting presets will not help unless you have thousands.');
  return lines.join('\n');
}

// ── The build machine ran out of memory ────────────────────────────────────
//
// THIRD MIGRATED SIGNATURE. The distinction is the entire point: every other
// "out of space" failure here is about the BOARD, and this one is about the
// computer doing the compiling. Someone who reads it as a board limit goes and
// cuts their config for no reason.
//
// Deliberately NARROWER than the `lto_oom` bucket in toolchain.js
// (_classifyCompileError), and the difference is on purpose rather than drift.
// That bucket also fires on a bare `Killed` and on `lto-wrapper ... failed`,
// which is right for sorting a metrics corpus and wrong for putting a sentence
// on screen: an LTO link prints `lto-wrapper failed` for ordinary reasons,
// including a flash overflow. Requiring explicit memory language keeps a wrong
// root cause off the screen - which the translation matrix's own resolution
// notes rank as worse than giving no answer at all.
const _HOST_OOM_RE = /out of memory|memory exhausted|std::bad_alloc/i;

function _translateHostOom(text) {
  if (!_HOST_OOM_RE.test(text)) return null;
  return [
    'Out of memory: your computer ran out of memory while compiling.',
    '',
    'This is the build machine, not the board - it does not mean the config is too '
  + 'big to fit. Close other applications and build again.',
  ].join('\n');
}

// Ordered, and the order is load-bearing. Flash is tried first because a failed
// LTO link prints its own noise beside the real reason, so the most specific
// signature has to win before anything looser is tried against the same text.
// Linked, but over the board's limit: arduino-cli's own size check. Said the same way as the
// linker's overflow, from the sizes it printed, so the count runs on to zero. [B-739]
const _SKETCH_TOO_BIG_RE = /text section exceeds available space in board/i;
const _SKETCH_USES_RE    = /Sketch uses (\d+) bytes[^\n]*?Maximum is (\d+) bytes/i;
function _translateSketchTooBig(text, ctx) {
  if (!_SKETCH_TOO_BIG_RE.test(text)) return null;
  const m = text.match(_SKETCH_USES_RE);
  if (!m) return null;
  const used = Number(m[1]), cap = Number(m[2]);
  const lines = [`Config overflow: ${(used - cap).toLocaleString('en-US')} bytes over.`,
    `Your config needs ${used.toLocaleString('en-US')} bytes. `
    + `${(ctx && ctx.boardName) || 'The board'} holds ${cap.toLocaleString('en-US')}.`];
  lines.push('', 'Reduce preset count or reuse styles across presets to fit.');
  return lines.join('\n');
}

function _translateKnownFailure(text, ctx) {
  return _translateFlashOverflow(text, ctx)
      || _translateSketchTooBig(text, ctx)
      || _translateRamOverflow(text)
      || _translateHostOom(text);
}

// The matrix's answer as a message: where, what it means, what to do. Noise is never the
// reason a build failed, so it translates to nothing.
function _translateMatrix(text, ctx) {
  const hit = _resolveMatrix(text, ctx && ctx.configText, ctx && ctx.stylesText, ctx && ctx.propFiles);
  if (!hit || hit.severity === 'noise') return null;
  const where = !hit.line ? '' : (hit.stopsAfter ? `Just before line ${hit.line}: ` : `Line ${hit.line}: `);
  return [`${where}${hit.title}`, '', hit.meaning, '', hit.fix].join('\n');
}

function extractCompileError(raw, ctx) {
  const lines = _stripAnsi(raw).split(/\r?\n/);
  // Checked before the generic paths: when we can say what a failure MEANS, the
  // compiler's own phrasing adds nothing. `ctx` carries facts the text cannot
  // supply - board capacity is never printed on a FAILED link - and is optional,
  // so every existing caller and test keeps working without it. (2026-08-15)
  const translated = _translateKnownFailure(lines.join('\n'), ctx);
  if (translated) return translated;
  const fromMatrix = _translateMatrix(lines.join('\n'), ctx);
  if (fromMatrix) return fromMatrix;
  const errorLines = lines.filter(l =>
    / error: /.test(l) && !/ note: /.test(l) && !l.startsWith('>')
      && !_LD_EXIT_NOISE_RE.test(l)
  );
  if (!errorLines.length) {
    return _fallbackFailureSummary(lines);
  }
  const MAX_MSG = 180;
  const summarize = (line) => {
    const m = line.match(/^(?:.*[\\/])?([^\\/:]+):(\d+)(?::\d+)?:\s+error:\s+(.*)$/);
    if (!m) {
      return line.length > MAX_MSG ? line.slice(0, MAX_MSG) + '…' : line;
    }
    // NO FILENAME. Settled 2026-09-14: "I don't want to see <the config>... def
    // don't want my config. that's only because of what we insert our config into the
    // file to achieve our magic. but we don't need to specify a file name at all."
    //
    // There is exactly ONE config in play and it is open on screen, so naming it adds
    // nothing. `my_config.h` was worse than nothing - it names the staging copy, a file
    // the user has never seen. [B-373] substituted their own filename instead, which was
    // an improvement and still the wrong idea.
    //
    // AND DROPPING IT MAKES THE LINE NUMBER TRUE. The @jmt block is stripped from the
    // editor on load and re-injected on save - 18 lines on a real config - so
    // a `<config>.h:102` reference was a claim about a FILE whose line 102 is something else
    // entirely. The staged copy is the EDITOR's content, so the number has always been
    // correct for the buffer. Name no file and it means what it says.
    //
    // The raw toolchain output in Build Output is untouched and still says my_config.h:
    // that is what arduino-cli printed and what gets pasted into a forum thread.
    const ln   = m[2];
    let msg    = m[3];
    if (msg.length > MAX_MSG) msg = msg.slice(0, MAX_MSG) + '…';
    return `Line ${ln} — ${msg}`;
  };
  // DEDUPE **AFTER** SUMMARISING, NOT BEFORE. summarize() drops the column, so two
  // diagnostics that gcc distinguishes only by column - 103:5 and 103:22 - become the
  // same sentence and were printed twice in a four-line dialog. Deduping the RAW lines
  // would not have caught it, because the raw lines genuinely differ.
  //
  // The count has to come from the deduped list too, or "…and 2 more" describes rows
  // nobody is being shown.
  //
  // THIS IS COSMETIC, AND THE REAL PROBLEM IS ONE LEVEL UP: five errors here are ONE
  // missing comma. Collapsing a cascade to its cause belongs to the matrix ([B-268]
  // position-before-specificity, [B-266] translate to structure), not to this formatter.
  // All this does is stop the same sentence appearing twice.
  const seen = new Set();
  const summarised = [];
  for (const line of errorLines) {
    const s = summarize(line);
    if (seen.has(s)) continue;
    seen.add(s);
    summarised.push(s);
  }
  const summary = summarised.slice(0, 3).join('\n');
  const moreCount = summarised.length - 3;
  return moreCount > 0
    ? `${summary}\n…and ${moreCount} more (full output in Build Output panel)`
    : summary;
}


module.exports = {
  extractCompileError,
  _stripAnsi,
  // Exported for tests only - each is a rule that has been got wrong once.
  _fallbackFailureSummary,
  _stripToolPathPrefix,
  _translateKnownFailure,
  _translateMatrix,
};
