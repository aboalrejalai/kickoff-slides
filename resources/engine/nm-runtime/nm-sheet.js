/* ==========================================================================
   nm-sheet.js - page numbers and the layout check for A4 exam sheets.
   Loads before nm-deck.js. Classic script, no dependencies.
   ========================================================================== */
(function () {
  'use strict';
  var root = document.documentElement;
  var pages = [].slice.call(document.querySelectorAll('.deck-stage > .slide'));
  pages.forEach(function (p, i) {
    var n = p.querySelector('.pageno');
    if (n) n.textContent = (i + 1) + ' / ' + pages.length;
  });

  // Content below the page number or outside the frame would vanish in print without a word, so flag it:
  // a red outline on screen, data-overflow on <html> for build.py.
  function check() {
    var bad = [];
    pages.forEach(function (p, i) {
      var f = p.querySelector('.frame');
      if (!f) return;
      var n = f.querySelector('.pageno'), fr = f.getBoundingClientRect(), k = fr.width / (f.offsetWidth || 1) || 1;
      var limit = n ? n.getBoundingClientRect().top : fr.bottom, over = false;
      [].forEach.call(f.children, function (c) {
        if (c !== n && c.getBoundingClientRect().bottom > limit + 0.5 * k) over = true;
      });
      [].forEach.call(f.querySelectorAll('.opt, .q-text, math, svg'), function (e) {
        var r = e.getBoundingClientRect();
        if (r.left < fr.left - 0.5 * k || r.right > fr.right + 0.5 * k) over = true;
        if (e.classList.contains('opt') && e.scrollWidth > e.clientWidth + 1) over = true;
      });
      f.classList.toggle('nm-overflow', over);
      if (over) bad.push(i + 1);
    });
    root.setAttribute('data-pages', pages.length);
    root.setAttribute('data-overflow', bad.join(','));
    if (window.NM && NM.stageHash) root.setAttribute('data-hash', NM.stageHash());
  }
  function ready() {
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () {
      setTimeout(check, 50);
    });
  }
  if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready);
})();
