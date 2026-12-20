// The home heading's region (shared/web-site-region.js): the browser time zone picks Taiwan, ASEAN or other.
const assert = require('node:assert/strict');
const path = require('node:path');
const {regionFor, browserRegion, apply} = require(path.resolve(__dirname, '../shared/web-site-region.js'));

assert.equal(regionFor('Asia/Taipei'), 'taiwan');
for (const zone of ['Asia/Singapore', 'Asia/Kuala_Lumpur', 'Asia/Jakarta', 'Asia/Manila', 'Asia/Bangkok', 'Asia/Ho_Chi_Minh']) {
  assert.equal(regionFor(zone), 'asean', zone);
}
for (const zone of ['America/New_York', 'Asia/Shanghai', 'Asia/Hong_Kong', 'Europe/London', '', undefined]) {
  assert.equal(regionFor(zone), 'other', String(zone));
}
const zoneOf = timeZone => ({Intl: {DateTimeFormat: function () { return {resolvedOptions: () => ({timeZone})}; }}});
assert.equal(browserRegion(zoneOf('Asia/Taipei')), 'taiwan');
assert.equal(browserRegion({Intl: {DateTimeFormat: function () { throw new Error('no Intl'); }}}), 'other');

const element = {dataset: {regionAsean: '（福建話）', regionTaiwan: '（台灣話）'}, textContent: ''};
const documentWith = () => ({querySelectorAll: () => [element]});
apply('asean', documentWith()); assert.equal(element.textContent, '（福建話）');
apply('taiwan', documentWith()); assert.equal(element.textContent, '（台灣話）');
apply('other', documentWith()); assert.equal(element.textContent, '');
const english = {dataset: {regionTaiwan: ' (Taiwanese)'}, textContent: ''};
apply('asean', {querySelectorAll: () => [english]}); assert.equal(english.textContent, '');
apply('taiwan', {querySelectorAll: () => [english]}); assert.equal(english.textContent, ' (Taiwanese)');
console.log('OK: the home heading follows the browser time zone for Taiwan, ASEAN and other regions.');
