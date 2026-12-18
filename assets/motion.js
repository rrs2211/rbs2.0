/* Motion for the group and consultancy pages. See motion.css. Nothing here is needed to read
   the page: without JavaScript, or with reduced motion, everything shows as plain content. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // First-visit intro: remove it when the animation ends, or at once on a click or a key press.
  var intro = d.querySelector('.intro');
  if (intro) {
    var done = function () {
      root.classList.remove('intro-on');
      if (intro.parentNode) intro.parentNode.removeChild(intro);
      d.removeEventListener('keydown', done);
    };
    if (!root.classList.contains('intro-on') || still) done();
    else {
      intro.addEventListener('animationend', function (e) { if (e.target === intro) done(); });
      intro.addEventListener('click', done);
      d.addEventListener('keydown', done);
      setTimeout(done, 2600);
    }
  }

  // Rotating line in the hero: <span class="rot__w" data-words="a|b|c">a</span>
  Array.prototype.forEach.call(d.querySelectorAll('.rot__w[data-words]'), function (w) {
    var words = w.getAttribute('data-words').split('|'), i = 0;
    if (still || words.length < 2) return;
    setInterval(function () {
      w.classList.add('is-out');
      setTimeout(function () { i = (i + 1) % words.length; w.textContent = words[i]; w.classList.remove('is-out'); }, 300);
    }, 2600);
  });

  // Count-up figures: any .stat b whose text is a number such as "3,000+" or "36".
  function countUp(el) {
    var m = el.textContent.match(/^([^\d]*)([\d,]+)(.*)$/);
    if (!m) return;
    var end = parseInt(m[2].replace(/,/g, ''), 10), t0 = null, dur = 1400;
    var fmt = function (n) { return m[1] + (m[2].indexOf(',') >= 0 ? n.toLocaleString('en-IN') : String(n)) + m[3]; };
    el.textContent = fmt(0);
    function step(t) {
      if (!t0) t0 = t;
      var p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(Math.round(end * e));
      if (p < 1) requestAnimationFrame(step); else el.textContent = fmt(end);
    }
    requestAnimationFrame(step);
  }

  if (!still && 'IntersectionObserver' in window) {
    var sel = 'main .sh, main .card, main a.line, main .inds li, main .flow li, main .steps li, main .person, main .stat, main .case, main .quote, main .acc, main .prod, main .calc';
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        var b = e.target.matches('.stat') ? e.target.querySelector('b') : null;
        if (b) countUp(b);
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    var vh = window.innerHeight;
    Array.prototype.forEach.call(d.querySelectorAll(sel), function (el) {
      if (el.closest('.hero') || el.getBoundingClientRect().top < vh) return; // already on screen: leave it be
      var sib = el.parentNode ? Array.prototype.indexOf.call(el.parentNode.children, el) : 0;
      el.style.setProperty('--d', Math.min(sib % 6, 5) * 0.07 + 's');
      el.classList.add('rv');
      io.observe(el);
    });
  }

  // Sticky "Book a meeting" bar on phones, shown once the visitor scrolls past the hero.
  var bar = d.querySelector('.bookbar');
  if (bar) {
    d.body.classList.add('has-bookbar');
    var hero = d.querySelector('.hero'), target = d.querySelector(bar.getAttribute('data-hide-at') || '#book');
    var onScroll = function () {
      var past = hero ? hero.getBoundingClientRect().bottom < 0 : window.scrollY > 400;
      var atBook = false;
      if (target) { var r = target.getBoundingClientRect(); atBook = r.top < window.innerHeight && r.bottom > 0; }
      var on = past && !atBook;
      bar.classList.toggle('is-on', on);
      d.body.classList.toggle('bookbar-on', on);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
})();
