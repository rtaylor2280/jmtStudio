// The import decision: one answer for every door, from what arrived and what the library holds. [B-824]
//
// The design (local/import-design, and the B-824 entry): every import first asks "do you already have any
// of this?" (a font matches or close-matches one you own; or the catalog places it in a bundle you hold).
// No: a new source. Yes: the tree picks the source it belongs to and what it adds:
//   1. More than one of your sources? Each contained in this one: it becomes the source for all of them
//      (replace). Otherwise pick one: the catalog's bundle, else the most matching files; a tie asks.
//   2. Has things your source can't explain? It does not hold all of your source, and it has files beyond
//      yours that are neither a close version of one of your fonts nor placed in your package by the
//      catalog: its own source.
//   3. Has anything your source lacks? It holds all of yours: it becomes the source (replace). Otherwise the
//      files beyond yours go in (join). Nothing beyond yours: nothing to store (review only).
// Every path then ends on the review of that source. This module only decides; it writes nothing.
'use strict';

const fs = require('fs');
const path = require('path');

const S = require('./soundFontSources');
const fh = require('./soundFontFileHash');

function _records(userData, uuid) {
  const mf = fh.readFileHashManifest(fh.fileHashManifestPath(userData, 'sources', uuid));
  return (mf && Array.isArray(mf.records)) ? mf.records : null;
}
function _hashes(records) {
  const out = new Set();
  for (const r of records || []) if (r && r.fileHash && r.fileHash !== '<empty>') out.add(r.fileHash);
  return out;
}
function _isAudio(rel) { return /\.wav$/i.test(String(rel || '')); }

// The catalog's name for a font, from its sounds (a confident match only), or null.
function _catalogName(records, candidatePath) {
  try {
    const cat = require('./fontCatalogue').current();
    const r = cat && records && cat.identifyRecords(records, candidatePath || '');
    return r && r.tier === 'fill' && r.font && r.font.name ? r.font.name : null;
  } catch { return null; }
}
// True when the catalog names this arriving font and the library font it is close to as two different fonts: two
// products on shared sounds, so it is not a version of yours. [B-822]
function catalogSaysOther(userData, arrivingRecords, candidatePath, matchName) {
  const here = _catalogName(arrivingRecords, candidatePath);
  if (!here) return false;
  try {
    const e = require('./soundFontEntries').findEntryByName(userData, matchName);
    const su = e && e.meta && e.meta.sourceUuid;
    const there = su ? _catalogName(_records(userData, su), e.meta.candidatePath) : null;
    return !!there && there.toLowerCase() !== here.toLowerCase();
  } catch { return false; }
}

// Each candidate's match against the library: the same answer the review shows. Shared by the review's
// row notes and the decision, so both read one result. [B-824]
// A run of checks against one library (a bulk analyze, which only stages) builds the library's index and its
// held sounds once. A source of the library is still left out of its own comparison.
let _libRun = null;
function beginLibraryRun(userData) { _libRun = { userData, index: null, owned: undefined }; }
function endLibraryRun() { _libRun = null; }

async function matchCandidates(userData, uuid, candidates) {
  const compare = require('./soundFontCompare');
  const mf = await S.ensureSourceManifest(userData, uuid);
  if (!mf || !Array.isArray(mf.records)) return [];
  // A staged source is not in the library, so the run's shared answers hold for it.
  const run = _libRun && _libRun.userData === userData
    && !fs.existsSync(path.join(S.sourcesRoot(userData), String(uuid), 'meta.json')) ? _libRun : null;
  const index = run ? (run.index || (run.index = compare.buildLibraryIndex(userData).index)) : compare.buildLibraryIndex(userData).index;
  if (!index.length) return [];
  let owned = null;
  if (run && run.owned !== undefined) owned = run.owned;
  else {
    try { owned = require('./soundFontContentIndex').libraryHashes(userData, { excludeSourceUuids: [uuid] }); } catch {}
    if (run) run.owned = owned;
  }
  const results = [];
  for (const c of candidates || []) {
    if (!c || c.path == null) continue;
    const m = compare.matchCandidateAgainstLibrary(mf.records, c.path, index);
    if (!m || !m.bestMatch) continue;
    compare.applyLibrarySplit(m, owned, { sourceName: (u) => S.sourceDisplayName(userData, u) });
    const label = (m.verdict === 'variant' && m.coreContainment < compare.VARIANT_DISPLAY_MIN)
      ? null
      : compare.verdictLabel(m);
    if (!label) continue;
    const _owned = compare.isFullyOwned(m);
    if (!_owned && catalogSaysOther(userData, mf.records, c.path, m.bestMatch)) continue;
    const _elsewhere = !!(m.missingSplit && m.missingSplit.fresh === 0 && m.missingSplit.elsewhere > 0);
    results.push({ name: c.name, path: c.path, verdict: m.verdict, exact: !!m.exact, label, tip: compare.verdictTip(m), fullyOwned: _owned, matchName: m.bestMatch,
      ownedElsewhere: _elsewhere,
      identical: _owned && !_elsewhere && (m.cardCoreCount || 0) === (m.libCoreCount || 0)
        && (m.cardCustCount || 0) === (m.libCustCount || 0) });
  }
  return results;
}

// The decision for a source this import just stored (uuid), given its candidates. `matches` and `catalog`
// may be passed in (tests, or a caller that already has them); otherwise they are read here.
//
// Returns { ok, q1, action, target, targets, pick, reasons, beyond, explainedBy } where action is:
//   'new'     no to the first question: an ordinary first import
//   'own'     yes, but it has things the source can't explain: its own source, shared fonts shown owned
//   'join'    the files beyond the source go into it (a staged join)
//   'replace' it holds all of the target(s): it becomes the source, their fonts re-point to it
//   'review'  nothing beyond the source: the review of that source, nothing stored
//   'ask'     a tie between sources: the person picks
// The fonts of a source of yours that this import brought: each one whose files are all here. On that
// source's review these are the rows that start ticked; the source's other fonts are there, unticked.
function _covered(userData, target, arrH) {
  const { segmentCandidateRecords } = require('./soundFontCompare');
  const meta = S.readSourceMeta(path.join(S.sourcesRoot(userData), target)) || {};
  const recs = _records(userData, target) || [];
  const out = [];
  for (const c of (Array.isArray(meta.candidates) ? meta.candidates : [])) {
    const h = _hashes(segmentCandidateRecords(recs, c.path || '').flatMap((g) => g.records));
    if (!h.size) continue;
    let all = true; for (const x of h) if (!arrH.has(x)) { all = false; break; }
    if (all) out.push(c.path || '');
  }
  return out;
}

async function decideImport({ userData, uuid, candidates, matches = null, catalog, entrySource = null, target: chosen = null }) {
  const arriving = _records(userData, uuid) || (await S.ensureSourceManifest(userData, uuid) || {}).records || [];
  const arrH = _hashes(arriving);
  if (!matches) matches = await matchCandidates(userData, uuid, candidates);
  if (catalog === undefined) {
    try { catalog = require('./soundFontBulkImport').bundleSourceFor({ userData, uuid }); } catch { catalog = null; }
  }
  // Which source each matched font of yours lives in.
  const srcOf = entrySource || ((name) => {
    try { const e = require('./soundFontEntries').findEntryByName(userData, name); return e && e.meta && e.meta.sourceUuid; } catch { return null; }
  });
  const held = new Map();   // sourceUuid -> { owned: [paths], close: [{path, matchName}] }
  const reasons = [];
  for (const m of matches || []) {
    if (!m || !m.matchName) continue;
    const su = srcOf(m.matchName);
    if (!su || su === uuid) continue;
    // A close version the catalog names as another font is not yours. [B-822]
    if (!m.fullyOwned && catalogSaysOther(userData, arriving, m.path, m.matchName)) continue;
    if (!held.has(su)) held.set(su, { owned: [], close: [] });
    // Owned means every file here is in the library; any other match is a close version of that font.
    if (m.fullyOwned) held.get(su).owned.push(m.path);
    else held.get(su).close.push({ path: m.path, matchName: m.matchName });
  }
  if (held.size) reasons.push('font');
  let catUuid = catalog && catalog.uuid && catalog.uuid !== uuid ? catalog.uuid : null;
  if (catUuid) reasons.push('catalog');
  // A file that ships in only one package, and a source of yours holds that package: the catalog places this
  // import there as surely as a bundle name does. [B-824, step 8]
  let pkg = null;
  if (!catUuid) {
    pkg = packageHeld(userData, arrH, uuid);
    if (pkg) { catUuid = pkg.uuid; reasons.push('package'); }
  }
  if (catUuid && !held.has(catUuid)) held.set(catUuid, { owned: [], close: [] });
  if (!held.size) return { ok: true, q1: false, action: 'new', reasons };

  const heldH = new Map();
  for (const su of held.keys()) heldH.set(su, _hashes(_records(userData, su)));
  const containedIn = (su) => { const h = heldH.get(su); if (!h || !h.size) return false; for (const x of h) if (!arrH.has(x)) return false; return true; };

  // 1. More than one of your sources. A source the person picked after a tie settles it.
  let target = chosen && held.has(chosen) ? chosen : null;
  if (!target && held.size > 1) {
    const all = [...held.keys()];
    if (all.every(containedIn)) return { ok: true, q1: true, action: 'replace', targets: all, target: all[0], reasons, plan: S.planReplace({ userData, uuid, targets: all }) };
    if (catUuid) target = catUuid;
    else {
      let best = null, bestN = -1, tie = false;
      for (const su of all) {
        let n = 0; for (const x of heldH.get(su)) if (arrH.has(x)) n++;
        if (n > bestN) { best = su; bestN = n; tie = false; } else if (n === bestN) tie = true;
      }
      if (tie) return { ok: true, q1: true, action: 'ask', targets: all, reasons };
      target = best;
    }
  } else if (!target) target = [...held.keys()][0];

  const tgtH = heldH.get(target) || new Set();
  const holdsAll = containedIn(target);
  // Files here that the source does not have, by content.
  const beyond = arriving.filter((r) => r && r.fileHash && r.fileHash !== '<empty>' && !tgtH.has(r.fileHash));
  // 3 first where it settles it: nothing beyond yours.
  if (!beyond.length) return { ok: true, q1: true, action: 'review', target, reasons, covers: _covered(userData, target, arrH) };
  if (holdsAll) return { ok: true, q1: true, action: 'replace', target, targets: [target], reasons, beyond: beyond.length, plan: S.planReplace({ userData, uuid, targets: [target] }) };

  // 2. Can the source explain what is beyond it? Each extra file must sit in a font that is a close version of
  // one of the source's fonts, or the catalog must place this import in the source's package.
  const closePaths = (held.get(target).close || []).map((c) => String(c.path || ''));
  const inClose = (rel) => closePaths.some((p) => p === '' || rel === p || String(rel).startsWith(p + '/'));
  // Close versions first: when they account for everything beyond your source, nothing needs to go into it,
  // each comes in as a version of the font it matches. The catalog explains what is left.
  const byClose = beyond.filter((r) => !inClose(String(r.relPath).replace(/\\/g, '/')));
  if (!byClose.length) {
    return { ok: true, q1: true, action: 'join', target, reasons, beyond: beyond.length, covers: _covered(userData, target, arrH),
      explainedBy: 'close', close: held.get(target).close };
  }
  const explained = catUuid === target;
  const unexplained = explained ? [] : byClose;
  if (unexplained.length) {
    return { ok: true, q1: true, action: 'own', target, reasons, beyond: beyond.length,
      unexplained: unexplained.slice(0, 20).map((r) => r.relPath), unexplainedAudio: unexplained.filter((r) => _isAudio(r.relPath)).length };
  }
  return { ok: true, q1: true, action: 'join', target, reasons, beyond: beyond.length, covers: _covered(userData, target, arrH),
    explainedBy: explained ? 'catalog' : 'close', close: held.get(target).close };
}

// The source of yours holding a package that files here ship in, by the files that ship in only one package.
// Each source's packages are kept until its manifest or the catalog changes. Null when nothing names one.
const _pkgCache = { cat: null, bySource: new Map() };
function packageHeld(userData, arrH, exceptUuid) {
  let cat = null;
  try { cat = require('./fontCatalogue').current(); } catch { return null; }
  if (!cat || typeof cat.packagesOf !== 'function') return null;
  const mine = cat.packagesOf(arrH);
  if (!mine.size) return null;
  if (_pkgCache.cat !== cat) { _pkgCache.cat = cat; _pkgCache.bySource.clear(); }
  let best = null;
  for (const s of S.listSources(userData)) {
    if (!s || s.uuid === exceptUuid) continue;
    let mt = 0;
    try { mt = fs.statSync(fh.fileHashManifestPath(userData, 'sources', s.uuid)).mtimeMs; } catch { continue; }
    let c = _pkgCache.bySource.get(s.uuid);
    if (!c || c.mt !== mt) { c = { mt, ps: new Set(cat.packagesOf(_hashes(_records(userData, s.uuid))).keys()) }; _pkgCache.bySource.set(s.uuid, c); }
    let n = 0, which = null;
    for (const [p, info] of mine) if (c.ps.has(p)) { n += info.count; which = which || info; }
    if (n && (!best || n > best.n)) best = { uuid: s.uuid, n, package: which };
  }
  return best;
}

// A download with no font in it: how many sound files it has, and which of your sources already hold them.
// `allIn` is a source holding every one of them; `held` ranks your sources by how many they hold; `catalog` is the
// source of the bundle the catalog places it in. A source cannot stand without a font, so sounds with something new
// join one of yours or do not come in. [B-824, step 7]
async function looseSounds({ userData, uuid }) {
  const arriving = _records(userData, uuid) || (await S.ensureSourceManifest(userData, uuid) || {}).records || [];
  const audio = arriving.filter((r) => r && _isAudio(r.relPath) && r.fileHash && r.fileHash !== '<empty>');
  const want = new Set(audio.map((r) => r.fileHash));
  const held = [];
  if (want.size) {
    for (const s of S.listSources(userData)) {
      if (!s || s.uuid === uuid) continue;
      const h = _hashes(_records(userData, s.uuid));
      let n = 0; for (const x of want) if (h.has(x)) n++;
      if (n) held.push({ uuid: s.uuid, name: S.sourceDisplayName(userData, s.uuid), count: n });
    }
    held.sort((a, b) => b.count - a.count);
  }
  const allIn = held.length && held[0].count === want.size ? held[0] : null;
  let catalog = null;
  try { const c = require('./soundFontBulkImport').bundleSourceFor({ userData, uuid }); if (c && c.uuid && c.uuid !== uuid) catalog = { uuid: c.uuid, name: S.sourceDisplayName(userData, c.uuid) }; } catch {}
  if (!catalog) { const p = packageHeld(userData, _hashes(arriving), uuid); if (p) catalog = { uuid: p.uuid, name: S.sourceDisplayName(userData, p.uuid), package: p.package.name }; }
  return { ok: true, audio: want.size, held, allIn, catalog };
}

module.exports = { beginLibraryRun, endLibraryRun, matchCandidates, decideImport, looseSounds, packageHeld, catalogSaysOther };
