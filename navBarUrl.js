// Turns what was typed in the app browser's address field into a URL to load.
// A web address loads as typed (https:// added when no scheme is given); anything else is a Google
// search. Only http and https ever load, so a typed file:, javascript: or data: address searches instead.
'use strict';

function addressToUrl(text) {
  const t = String(text == null ? '' : text).trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) {
    try { return new URL(t).href; } catch { return null; }
  }
  // A host, optionally with a port and path: no spaces, a dot or localhost before any slash.
  if (!/\s/.test(t) && !/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(t)
      && /^([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?(\/|$|\?|#)|^localhost(:\d+)?(\/|$)/i.test(t)) {
    try { return new URL('https://' + t).href; } catch {}
  }
  return 'https://www.google.com/search?q=' + encodeURIComponent(t);
}

module.exports = { addressToUrl };
