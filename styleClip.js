// Whether copied text reads as a ProffieOS blade style. [B-756]
//
// Used while a style builder is open in the in-app browser: the clipboard is watched, and text
// that is a style (a StylePtr, a `using` line, or a bare template expression) is caught. Plain
// words, links and code that is not a style are not. Comments are allowed anywhere.
'use strict';

function stripComments(s) {
  return String(s || '').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
}

// Angle brackets nest and close, and at least one opens.
function balancedAngles(s) {
  let d = 0, opened = false;
  for (const c of s) {
    if (c === '<') { d++; opened = true; }
    else if (c === '>') { if (--d < 0) return false; }
  }
  return opened && d === 0;
}

function looksLikeStyle(text) {
  if (typeof text !== 'string' || text.length > 200000) return false;
  let s = stripComments(text).trim();
  if (s.length < 6) return false;
  // using NAME = EXPR;  ->  EXPR
  const using = s.match(/^(?:template\s*<[^>]*>\s*)?using\s+\w+\s*=\s*([\s\S]+?);?\s*$/);
  if (using) s = using[1].trim();
  // StylePtr<EXPR>(args), with an optional trailing comma or semicolon
  s = s.replace(/[;,]\s*$/, '').trim();
  const ptr = s.match(/^\w*Style\w*Ptr\s*<([\s\S]*)>\s*\([^()]*\)$/);
  if (ptr) s = ptr[1].trim();
  // A template expression: Name<...>, nothing before the name and nothing after the last >.
  if (!/^[A-Za-z_]\w*\s*<[\s\S]*>$/.test(s)) return false;
  if (/https?:\/\//i.test(s)) return false;
  if (/[{};"]/.test(s)) return false;
  return balancedAngles(s);
}

module.exports = { looksLikeStyle };
