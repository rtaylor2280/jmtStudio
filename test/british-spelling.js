// British -> American spelling: the word list and the classifier behind the spelling ratchet. [B-774]
// Labels every character of a source file as code, comment, string, text, attr-key or attr-text, so a
// spelling can be checked or changed in prose without touching code names, keys or stored values.
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.join(__dirname, '..');

// Full word forms, lowercase. Only these exact words change; anything else is left alone.
const MAP = {
  behaviour: 'behavior', behaviours: 'behaviors', behavioural: 'behavioral', behaviourally: 'behaviorally',
  catalogue: 'catalog', catalogues: 'catalogs', catalogued: 'cataloged',
  grey: 'gray', greys: 'grays', greyed: 'grayed', greying: 'graying', greyscale: 'grayscale',
  labelled: 'labeled', labelling: 'labeling',
  normalise: 'normalize', normalised: 'normalized', normalises: 'normalizes', normalising: 'normalizing',
  normaliser: 'normalizer', normalisation: 'normalization',
  recognise: 'recognize', recognised: 'recognized', recognises: 'recognizes', recognisable: 'recognizable',
  recognisably: 'recognizably',
  summarise: 'summarize', summarised: 'summarized', summarises: 'summarizes', summarising: 'summarizing',
  summariser: 'summarizer', summarisation: 'summarization',
  organised: 'organized',
  initialises: 'initializes', initialised: 'initialized', initialiser: 'initializer',
  serialising: 'serializing', serialises: 'serializes', serialised: 'serialized',
  optimisation: 'optimization', optimising: 'optimizing', optimised: 'optimized',
  finalise: 'finalize', customise: 'customize', realised: 'realized',
  apologising: 'apologizing', apologises: 'apologizes',
  sanitise: 'sanitize', sanitises: 'sanitizes',
  authorise: 'authorize', authorises: 'authorizes', authorised: 'authorized',
  materialise: 'materialize', materialises: 'materializes',
  analyse: 'analyze', analysed: 'analyzed', analysing: 'analyzing', analyser: 'analyzer',
  paralysing: 'paralyzing', emphasised: 'emphasized',
  travelling: 'traveling', modelled: 'modeled', modelling: 'modeling',
  honour: 'honor', honours: 'honors', honoured: 'honored', honouring: 'honoring',
  favour: 'favor', favourite: 'favorite', favourites: 'favorites',
  colour: 'color', licence: 'license', licences: 'licenses',
  centred: 'centered', centres: 'centers', centre: 'center',
  judgement: 'judgment', judgements: 'judgments',
  artefact: 'artifact', artefacts: 'artifacts', defence: 'defense', manoeuvre: 'maneuver',
};
const WORD = new RegExp(`\\b(${Object.keys(MAP).join('|')})\\b`, 'gi');

function american(w) {
  const a = MAP[w.toLowerCase()];
  if (w === w.toUpperCase()) return a.toUpperCase();
  if (w[0] === w[0].toUpperCase()) return a[0].toUpperCase() + a.slice(1);
  return a;
}

// Never changed, in any context. Each is a name, not prose.
//  - Greyscale (capital G) is a font vendor, Greyscale Fonts.
//  - A word joined to a path or file name (font-catalogue.json, facet-dropdown-behaviour.test.js).
//  - In a string: a word joined to another by - or _ is a key ('font-catalogue', 'jmt-catalogue-key'),
//    and a string that is only the word is a value ('catalogue', 'licence', 'greyscale').
function protectedHit(src, start, end, word, kind) {
  if (word === 'Greyscale' || word === 'GREYSCALE') return 'vendor name';
  if (/^greyscale$/i.test(word) && /^\s*fonts/i.test(src.slice(end, end + 8))) return 'vendor name';
  let a = start, b = end;
  while (a > 0 && /[A-Za-z0-9_.\-\/]/.test(src[a - 1])) a--;
  while (b < src.length && /[A-Za-z0-9_.\-\/]/.test(src[b])) b++;
  const tok = src.slice(a, b).replace(/[.\-]+$/, '');
  if (/\.(js|json|txt|md|html|css|wav|ini)\b/.test(tok)) return 'file name';
  // A code name mentioned in prose: obj.catalogue, catalogue(), `grey`, catalogue: {
  if (/[.`]$/.test(src[start - 1] || '') || /^(\.\w|\(|`|\s*:\s*[{\['"])/.test(src.slice(end, end + 4))) return 'code name';
  if (kind === 'string') {
    if (/[A-Za-z0-9][-_]$/.test(src.slice(start - 2, start)) || /^[-_][A-Za-z0-9]/.test(src.slice(end, end + 2))) return 'key';
    if (/['"`]/.test(src[start - 1]) && /['"`]/.test(src[end])) return 'value';
  }
  return null;
}

// ---- tokenizer: label every character as code | comment | string | text | attr-key | attr-text
function labelJs(src, from, to, out) {
  const stack = [];   // template-literal brace depths
  let i = from, prev = '';
  const regexOk = () => prev === '' || /[(,=:[!&|?{};+\-*%<>~^]$/.test(prev) || /\b(return|typeof|case|in|of)$/.test(prev);
  while (i < to) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i); const end = e < 0 || e > to ? to : e; out.fill('comment', i, end); i = end; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); const end = e < 0 ? to : Math.min(e + 2, to); out.fill('comment', i, end); i = end; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1; while (j < to && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; }
      out.fill('string', i, j + 1); i = j + 1; prev = 'x'; continue;
    }
    if (c === '`' || (c === '}' && stack.length && stack[stack.length - 1] === 0)) {
      if (c === '}') stack.pop();
      let j = i + 1;
      while (j < to && src[j] !== '`' && !(src[j] === '$' && src[j + 1] === '{')) { if (src[j] === '\\') j++; j++; }
      out.fill('string', i, j + (src[j] === '`' ? 1 : 0));
      if (src[j] === '$') { stack.push(0); i = j + 2; prev = '{'; } else { i = j + 1; prev = 'x'; }
      continue;
    }
    if (c === '/' && regexOk()) {
      let j = i + 1, cls = false;
      while (j < to && src[j] !== '\n' && (cls || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; }
      out.fill('code', i, j + 1); i = j + 1; prev = 'x'; continue;
    }
    if (stack.length) { if (c === '{') stack[stack.length - 1]++; else if (c === '}') stack[stack.length - 1]--; }
    out[i] = 'code';
    if (!/\s/.test(c)) prev = /[A-Za-z0-9_$]/.test(c) ? (prev + c).slice(-8) : c;
    i++;
  }
}
function labelCss(src, from, to, out) {
  let i = from;
  while (i < to) {
    if (src[i] === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); const end = e < 0 ? to : Math.min(e + 2, to); out.fill('comment', i, end); i = end; }
    else { out[i] = 'code'; i++; }
  }
}
const KEY_ATTRS = /^(class|id|for|name|src|href|type|rel|data-[\w-]+|on\w+|style|lang|role|aria-controls|aria-labelledby|aria-describedby|value)$/i;
function labelHtml(src, out) {
  let i = 0;
  const n = src.length;
  while (i < n) {
    if (src.startsWith('<!--', i)) { const e = src.indexOf('-->', i); const end = e < 0 ? n : e + 3; out.fill('comment', i, end); i = end; continue; }
    const m = /^<(script|style)\b[^>]*>/i.exec(src.slice(i, i + 400));
    if (m) {
      out.fill('code', i, i + m[0].length);
      const close = src.toLowerCase().indexOf(`</${m[1].toLowerCase()}`, i + m[0].length);
      const end = close < 0 ? n : close;
      (m[1].toLowerCase() === 'script' ? labelJs : labelCss)(src, i + m[0].length, end, out);
      i = end; continue;
    }
    if (src[i] === '<' && /[A-Za-z\/!]/.test(src[i + 1] || '')) {
      let j = i + 1;
      out[i] = 'code';
      while (j < n && src[j] !== '>') {
        const am = /^([\w:-]+)\s*=\s*("[^"]*"|'[^']*')/.exec(src.slice(j, j + 4000));
        if (am) {
          out.fill('code', j, j + am[0].length);
          const vStart = j + am[0].length - am[2].length;
          out.fill(KEY_ATTRS.test(am[1]) ? 'attr-key' : 'attr-text', vStart, j + am[0].length);
          j += am[0].length; continue;
        }
        out[j] = 'code'; j++;
      }
      out[j] = 'code'; i = j + 1; continue;
    }
    out[i] = 'text'; i++;
  }
}

function label(file, src) {
  const out = new Array(src.length).fill('code');
  if (file.endsWith('.html')) labelHtml(src, out);
  else if (file.endsWith('.css')) labelCss(src, 0, src.length, out);
  else if (file.endsWith('.js')) labelJs(src, 0, src.length, out);
  else out.fill('text');   // a plain text file is all prose
  return out;
}

const CHANGE = new Set(['comment', 'string', 'text', 'attr-text']);

// The app's own source files: tracked .js, .html and .css, outside local/ and node_modules/.
function sourceFiles() {
  return execSync('git ls-files', { cwd: ROOT, maxBuffer: 1 << 28 }).toString().split(/\r?\n/).map(f => f.trim())
    .filter(f => /\.(js|html|css)$/.test(f) && !/^(local|node_modules)\//.test(f) && fs.existsSync(path.join(ROOT, f)));
}

// Every British word in one file: { word, american, kind, why, line, text }. why is set when it must stay.
// fixed is the file text with every changeable word made American.
function scan(file, src) {
  const labels = label(file, src);
  const hits = [];
  let fixed = '', last = 0;
  const re = new RegExp(WORD.source, 'gi');
  let m;
  while ((m = re.exec(src))) {
    const s = m.index, e = s + m[0].length, kind = labels[s];
    const why = protectedHit(src, s, e, m[0], kind) || (CHANGE.has(kind) ? null : kind);
    const ls = src.lastIndexOf('\n', s) + 1, le = src.indexOf('\n', s);
    hits.push({ word: m[0], american: american(m[0]), kind, why, line: src.slice(0, s).split('\n').length,
      text: src.slice(ls, le < 0 ? src.length : le).trim() });
    if (!why) { fixed += src.slice(last, s) + american(m[0]); last = e; }
  }
  return { hits, fixed: fixed + src.slice(last) };
}

module.exports = { ROOT, MAP, american, label, protectedHit, sourceFiles, scan };
