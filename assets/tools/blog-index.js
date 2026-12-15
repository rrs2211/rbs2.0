(function () {
  'use strict';
  var grid = document.getElementById('bgrid');
  if (!grid) return;
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.pcard'));
  var btns = Array.prototype.slice.call(document.querySelectorAll('.bfil button'));
  var q = document.getElementById('bsearch'), empty = document.getElementById('bempty');
  var cat = 'all';
  function apply() {
    var term = (q.value || '').toLowerCase().trim(), shown = 0;
    cards.forEach(function (c) {
      var ok = (cat === 'all' || c.getAttribute('data-cat') === cat) && (!term || c.textContent.toLowerCase().indexOf(term) !== -1);
      c.hidden = !ok;
      if (ok) shown++;
    });
    empty.hidden = shown !== 0;
  }
  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      cat = b.getAttribute('data-f');
      btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      apply();
    });
  });
  q.addEventListener('input', apply);
})();
