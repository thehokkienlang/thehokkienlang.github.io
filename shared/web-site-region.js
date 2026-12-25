(function (root) {
  'use strict';
  // The home heading names Hokkien the way the visitor's region does: "Hokkien (Fujianese)" in ASEAN,
  // "Hokkien (Taiwanese)" in Taiwan, and plain "Hokkien" elsewhere. The region comes from the browser's
  // time zone, so nothing is sent anywhere. Each <small class="home-heading-region"> carries its text per
  // region in data-region-asean / data-region-taiwan; a region with no attribute leaves it empty.

  const TAIWAN = Object.freeze(['Asia/Taipei']);
  const ASEAN = Object.freeze([
    'Asia/Singapore', 'Asia/Kuala_Lumpur', 'Asia/Kuching', 'Asia/Brunei',
    'Asia/Jakarta', 'Asia/Pontianak', 'Asia/Makassar', 'Asia/Jayapura',
    'Asia/Manila', 'Asia/Bangkok', 'Asia/Ho_Chi_Minh', 'Asia/Saigon',
    'Asia/Phnom_Penh', 'Asia/Vientiane', 'Asia/Yangon', 'Asia/Rangoon', 'Asia/Dili',
  ]);

  function regionFor(timeZone) {
    if (TAIWAN.includes(timeZone)) return 'taiwan';
    if (ASEAN.includes(timeZone)) return 'asean';
    return 'other';
  }

  function browserRegion(browser = root) {
    try { return regionFor(new browser.Intl.DateTimeFormat().resolvedOptions().timeZone); } catch (_error) { return 'other'; }
  }

  function apply(region, document = root.document) {
    document?.querySelectorAll('.home-heading-region').forEach(element => {
      element.textContent = element.dataset[`region${region[0].toUpperCase()}${region.slice(1)}`] ?? '';
    });
  }

  const api = {regionFor, browserRegion, apply};
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.TliSiteRegion = api;
  if (root.document?.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', () => apply(browserRegion()));
  else apply(browserRegion());
})(typeof window !== 'undefined' ? window : globalThis);
