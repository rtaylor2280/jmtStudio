// The app browser nav bar [B-757]: what a typed address loads, and that every app browser window gets
// the bar alongside its find bar.
'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { addressToUrl } = require('../navBarUrl');

const G = 'https://www.google.com/search?q=';

test('a full web address loads as typed', () => {
  assert.strictEqual(addressToUrl('https://images.google.com/'), 'https://images.google.com/');
  assert.strictEqual(addressToUrl('  http://example.com/a?b=1  '), 'http://example.com/a?b=1');
});

test('a bare host gets https', () => {
  assert.strictEqual(addressToUrl('kyberphonic.com'), 'https://kyberphonic.com/');
  assert.strictEqual(addressToUrl('www.fett263.com/styles?x=1'), 'https://www.fett263.com/styles?x=1');
  assert.strictEqual(addressToUrl('localhost:8080/x'), 'https://localhost:8080/x');
});

test('words search Google', () => {
  assert.strictEqual(addressToUrl('red saber blade'), G + 'red%20saber%20blade');
  assert.strictEqual(addressToUrl('proffieboard'), G + 'proffieboard');
});

test('other schemes never load; they search', () => {
  for (const t of ['javascript:alert(1)', 'file:///C:/Windows/win.ini', 'data:text/html,hi']) {
    assert.ok(addressToUrl(t).startsWith(G), t);
  }
});

test('empty input loads nothing', () => {
  assert.strictEqual(addressToUrl(''), null);
  assert.strictEqual(addressToUrl('   '), null);
  assert.strictEqual(addressToUrl(undefined), null);
});

test('every window with a find bar also gets the nav bar', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const finds = (src.match(/^\s*_attachFindBar\(bw\);/gm) || []).length;
  const navs = (src.match(/^\s*_attachNavBar\(bw\);/gm) || []).length;
  assert.ok(finds >= 2, 'expected the app browser windows to attach a find bar');
  assert.strictEqual(navs, finds);
});

test('the bar page and its bridge ship', () => {
  for (const f of ['navBarPreload.js', 'navBarUrl.js', path.join('renderer', 'nav-bar.html')]) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
  }
});
