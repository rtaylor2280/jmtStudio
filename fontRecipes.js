// Bundles a vendor ships collapsed, expanded the way the vendor designed them. [B-822]
//
// Some vendors ship one complete font and, for each other version, only the files that differ, with a readme that
// says how to build the rest (BKSaberSounds' Survivor2 Bundle: Blue complete, and 8 swap files per other color).
// The catalog carries a recipe for such a bundle, sealed so only someone holding it can read it. When a source holds
// everything a recipe uses, it is expanded: each version the recipe builds becomes a folder of the source, laid out
// as the vendor intended, its files linked to the ones the source already has. From then on those are ordinary fonts
// of the source. The source exports expanded; there is no collapsed form to go back to.
//
// A recipe:
//   { id, version, maker, bundle,
//     base:   { marker, markerPath, files: [hash...] }   the font every version starts from: the file `markerPath`
//                                                        inside it has hash `marker`; `files` is every file it must hold
//     pieces: [{ name, marker, files: [hash...],          the files that make one version, found by `marker`; `files`
//               ops?: [op...], build?: false }]           is every file the piece must hold; build: false only claims them
//     ops?:   [op...]                                     the default for pieces that name none: [{ op: 'replace' }]
//     output: { folder: 'Survivor2-{piece}' }             the folder each version gets, beside the base font
//     fold?:  true                                        the base's siblings for other boards ("... - CFX") are one font
//   }
// Ops, applied in order to a copy of the base font:
//   { op: 'replace' }                      each piece file replaces the base files of the same name, wherever they are
//   { op: 'add', into?: 'dir' }            each piece file is added (into a folder of the font when given)
//   { op: 'rename', from, to }             a file of the font is renamed (paths inside the font)
//   { op: 'remove', path }                 a file of the font is left out
// Hashes compare on their first 16 characters, the catalog's length.
'use strict';

const fs = require('fs');
const path = require('path');

const HASH_CHARS = 16;
const short = (h) => String(h || '').slice(0, HASH_CHARS).toLowerCase();
const norm = (p) => String(p || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
const dirOf = (p) => { const i = norm(p).lastIndexOf('/'); return i < 0 ? '' : norm(p).slice(0, i); };
const baseOf = (p) => { const n = norm(p); return n.slice(n.lastIndexOf('/') + 1); };
const join = (...p) => p.map(norm).filter(Boolean).join('/');

// What a recipe would build from these records: the base font's folder, and for each piece the source holds in full,
// the files of the version it makes ({ rel: path inside the new folder, from: source path of its file }). Null when
// the source does not hold the whole base font. Reads nothing but the records.
function planRecipe(records, recipe) {
  if (!recipe || !recipe.base || !recipe.output) return null;
  const recs = (records || []).filter((r) => r && r.fileHash && r.fileHash !== '<empty>');
  const markerPath = norm(recipe.base.markerPath);
  const hit = recs.find((r) => short(r.fileHash) === short(recipe.base.marker)
    && (norm(r.relPath) === markerPath || norm(r.relPath).endsWith(`/${markerPath}`)));
  if (!hit) return null;
  const baseDir = norm(hit.relPath).slice(0, norm(hit.relPath).length - markerPath.length).replace(/\/$/, '');
  const inBase = recs.filter((r) => !baseDir || norm(r.relPath).startsWith(`${baseDir}/`));
  const baseHashes = new Set(inBase.map((r) => short(r.fileHash)));
  if (!(recipe.base.files || []).every((h) => baseHashes.has(short(h)))) return null;
  const baseFiles = inBase.map((r) => ({ rel: norm(r.relPath).slice(baseDir ? baseDir.length + 1 : 0), from: norm(r.relPath) }));
  const parent = dirOf(baseDir);
  const versions = [];
  const pieceDirs = [];
  for (const piece of recipe.pieces || []) {
    // The piece's folders: each holding its marker and every file it must hold. A vendor can ship the same sounds
    // for several boards under each board's names; every such folder is the piece (none is offered as a font), and the
    // one the version is built from is the one whose names the base font uses.
    const baseNames = new Set(baseFiles.map((f) => baseOf(f.rel).toLowerCase()));
    const dirs = new Set(recs.filter((r) => short(r.fileHash) === short(piece.marker)).map((r) => dirOf(r.relPath)));
    // Replacing by name needs every file of the folder to name a file of the base font; a copy for another board
    // (the same sounds under its own names) claims nothing it could build, so it cannot stand in for the real one.
    const byName = (piece.ops || recipe.ops || [{ op: 'replace' }]).some((o) => o && o.op === 'replace');
    let dir = null, fit = -1;
    for (const d of dirs) {
      // A piece lies outside the base font: the base's own folders (its font folder holds the same marker) are not one.
      if (!baseDir || d === baseDir || String(d).startsWith(`${baseDir}/`)) continue;
      const here = recs.filter((r) => dirOf(r.relPath) === d);
      const hs = new Set(here.map((r) => short(r.fileHash)));
      // A piece folder holds the piece and little else: a whole font that happens to contain those sounds is not one.
      if (here.length > Math.max(2, (piece.files || []).length * 2)) continue;
      // Its folder even when incomplete: an 8-file swap missing a file is still not a font, so it is never offered.
      pieceDirs.push(d);
      if (!(piece.files || []).every((h) => hs.has(short(h)))) continue;
      const n = here.filter((r) => baseNames.has(baseOf(r.relPath).toLowerCase())).length;
      if (byName && n < here.length) continue;
      if (n > fit) { dir = d; fit = n; }
    }
    if (dir == null || piece.build === false) continue;   // build: false claims the files (not a font) and builds nothing
    const pieceFiles = recs.filter((r) => dirOf(r.relPath) === dir).map((r) => ({ name: baseOf(r.relPath), from: norm(r.relPath) }));
    let files = baseFiles.map((f) => ({ ...f }));
    for (const op of (piece.ops || recipe.ops || [{ op: 'replace' }])) files = applyOp(files, pieceFiles, op);
    const folder = String(recipe.output.folder || '{piece}').replace(/\{piece\}/g, piece.name);
    versions.push({ name: piece.name, folder: join(parent, folder), files });
  }
  return { recipe, baseDir, pieceDirs, versions };
}

function applyOp(files, pieceFiles, op) {
  const o = op || {};
  if (o.op === 'replace') {
    const byName = new Map(pieceFiles.map((p) => [p.name.toLowerCase(), p.from]));
    return files.map((f) => (byName.has(baseOf(f.rel).toLowerCase()) ? { rel: f.rel, from: byName.get(baseOf(f.rel).toLowerCase()) } : f));
  }
  if (o.op === 'add') {
    const into = norm(o.into);
    const added = pieceFiles.map((p) => ({ rel: join(into, p.name), from: p.from }));
    const taken = new Set(added.map((a) => a.rel.toLowerCase()));
    return [...files.filter((f) => !taken.has(f.rel.toLowerCase())), ...added];
  }
  if (o.op === 'rename') return files.map((f) => (f.rel.toLowerCase() === norm(o.from).toLowerCase() ? { rel: norm(o.to), from: f.from } : f));
  if (o.op === 'remove') return files.filter((f) => f.rel.toLowerCase() !== norm(o.path).toLowerCase());
  return files;
}

// Expand a stored source by the recipes the catalog has for it. Each version becomes a folder of the source, its files
// linked to the ones already there (copied only where a link cannot be made); the source's file record gains them
// without reading a file twice, and its meta records what was built and from what. A folder that already exists is
// left alone, so running this again changes nothing. Returns { expanded: [{ id, folders }] }.
async function expandSource(userData, uuid, { recipes = null } = {}) {
  const S = require('./soundFontSources');
  const fh = require('./soundFontFileHash');
  const mfPath = fh.fileHashManifestPath(userData, 'sources', uuid);
  const staged = !fs.existsSync(path.join(S.sourcesRoot(userData), uuid, 'meta.json'));
  // A staged source (a bulk item before its commit) may have no record yet: its tree is read once here.
  const mf = fh.readFileHashManifest(mfPath)
    || (staged ? { records: await fh.collectFileRecordsAsync(path.join(S.sourcesRoot(userData), uuid, 'source')) } : await S.ensureSourceManifest(userData, uuid));
  if (!mf || !Array.isArray(mf.records)) return { expanded: [] };
  if (!recipes) {
    try { recipes = require('./fontCatalogue').current().recipesFor(mf.records.map((r) => r.fileHash)); } catch { recipes = []; }
  }
  if (!recipes || !recipes.length) return { expanded: [] };
  const tree = path.join(S.sourcesRoot(userData), uuid, 'source');
  if (!fs.existsSync(tree)) return { expanded: [] };   // a source kept as a zip is not expanded in place
  const byRel = new Map(mf.records.map((r) => [norm(r.relPath), r]));
  const records = mf.records.slice();
  const done = [];
  // A recipe that opened (the bundle's marker sound is here) but could not build everything it describes: the source
  // is close to the bundle and not quite it. Said to the person, never acted on. [B-822]
  const nearMiss = [];
  const meta = S.readSourceMeta(path.join(S.sourcesRoot(userData), uuid)) || {};
  const expandedMeta = Array.isArray(meta.expanded) ? meta.expanded.slice() : [];
  for (const recipe of recipes) {
    const plan = planRecipe(records, recipe);
    const want = (recipe.pieces || []).filter((x) => x.build !== false).length;
    // Close to the bundle only when some of its pieces are here: a font exported on its own has the base and no pieces.
    if (plan && plan.pieceDirs.length && plan.versions.length < want) nearMiss.push({ id: recipe.id, maker: recipe.maker || '', bundle: recipe.bundle || '', instructions: /^https:\/\//i.test(recipe.instructions || '') ? recipe.instructions : '', built: plan ? plan.versions.length : 0, of: want });
    if (!plan || !plan.versions.length) continue;
    const folders = [];
    for (const v of plan.versions) {
      const outAbs = path.join(tree, ...v.folder.split('/'));
      if (fs.existsSync(outAbs)) continue;
      for (const f of v.files) {
        const to = path.join(outAbs, ...f.rel.split('/'));
        const from = path.join(tree, ...f.from.split('/'));
        fs.mkdirSync(path.dirname(to), { recursive: true });
        try { fs.linkSync(from, to); } catch { fs.copyFileSync(from, to); }
        const src = byRel.get(norm(f.from));
        if (src) records.push({ relPath: join(v.folder, f.rel), size: src.size, fileHash: src.fileHash });
      }
      folders.push(v.folder);
    }
    if (!folders.length) continue;
    expandedMeta.push({ id: recipe.id, version: recipe.version || 1, base: plan.baseDir, pieces: plan.pieceDirs, folders, fold: !!recipe.fold });
    done.push({ id: recipe.id, folders });
  }
  if (!done.length) return { expanded: [], nearMiss };
  records.sort((a, b) => (a.relPath < b.relPath ? -1 : a.relPath > b.relPath ? 1 : 0));
  fh.writeFileHashManifest(mfPath, records);
  const uuidDir = path.join(S.sourcesRoot(userData), uuid);
  if (!staged) {
    S.updateSourceMeta(userData, uuid, { expanded: expandedMeta });
    // The fonts it holds changed: detected again, so every door lists the built versions.
    try { await S.recomputeAndStampCandidates(userData, uuid); } catch {}
  } else {
    // Staged (a bulk item before its commit): a meta here would mark it finished, so this waits beside it.
    fs.writeFileSync(path.join(uuidDir, '.expanded.json'), JSON.stringify(expandedMeta));
  }
  return { expanded: done, nearMiss };
}

// Candidates of an expanded source: the pieces a recipe used are not fonts, and with `fold`, the base font's copies
// for other boards (its siblings named like it, "... - CFX") ride it as other flavors. Anything else is unchanged.
function applyExpanded(meta, candidates) {
  const exp = meta && Array.isArray(meta.expanded) ? meta.expanded : [];
  if (!exp.length || !Array.isArray(candidates)) return candidates;
  let out = candidates;
  for (const e of exp) {
    const pieces = new Set((e.pieces || []).map(norm));
    out = out.filter((c) => !pieces.has(norm(c.path)));
    const built = new Set((e.folders || []).map(norm));
    for (const c of out) if (built.has(norm(c.path))) { c.recipe = e.id; c.recipeBuilt = true; }
    if (!e.fold) continue;
    const base = out.find((c) => norm(c.path) === norm(e.base));
    if (!base) continue;
    const stem = (p) => baseOf(p).replace(/\s*-\s*[^-]+$/, '').toLowerCase();
    const boards = out.filter((c) => c !== base && dirOf(c.path) === dirOf(e.base) && stem(c.path) === stem(e.base));
    if (boards.length) {
      base.multiBoard = true;
      base.otherFlavors = [...new Set([...(base.otherFlavors || []), ...boards.map((c) => baseOf(c.path).replace(/^.*-\s*/, ''))])];
      const drop = new Set(boards);
      out = out.filter((c) => !drop.has(c));
    }
  }
  return out;
}

module.exports = { planRecipe, applyOp, expandSource, applyExpanded, HASH_CHARS };
