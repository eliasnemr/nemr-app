// Falling snow (one canvas per [data-snow] section) and scroll-reveal. No dependencies.
(function () {
  var root = document.documentElement;
  root.classList.remove('no-js');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function Snow(host) {
    var canvas = document.createElement('canvas');
    canvas.className = 'snow';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var density = parseFloat(host.getAttribute('data-snow')) || 1;
    var w = 0, h = 0, flakes = [], raf = 0, last = 0, running = false;

    function make(anywhere) {
      var r = 0.8 + Math.pow(Math.random(), 2) * 3;            // mostly small, a few big flakes
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -8 - Math.random() * 40,
        r: r,
        vy: 16 + r * 15 + Math.random() * 10,                   // px per second; bigger = closer = faster
        phase: Math.random() * Math.PI * 2,
        amp: 8 + Math.random() * 22,
        a: 0.35 + (r / 3.8) * 0.55
      };
    }

    function resize() {
      var b = host.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = b.width; h = b.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(230, (w * h) / 8500 * density));
      while (flakes.length < n) flakes.push(make(true));
      flakes.length = n;
      if (!running) draw(0);
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      var wind = Math.sin(t / 5200) * 14;
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        var x = f.x + Math.sin(t / 1700 + f.phase) * f.amp + wind * (f.r / 3);
        ctx.globalAlpha = f.a;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, 6.2832);
        ctx.fill();
        if (f.r > 2.4) {                                        // soft halo on the close flakes
          ctx.globalAlpha = f.a * 0.18;
          ctx.beginPath();
          ctx.arc(x, f.y, f.r * 2.3, 0, 6.2832);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    function tick(now) {
      if (!running) return;
      var dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.vy * dt;
        if (f.y > h + 10) flakes[i] = make(false);
      }
      draw(now);
      raf = requestAnimationFrame(tick);
    }

    function start() { if (reduce || running) return; running = true; last = 0; raf = requestAnimationFrame(tick); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    resize();
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
    else window.addEventListener('resize', resize);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries[0].isIntersecting ? start() : stop();
      }, { rootMargin: '80px' }).observe(host);
    } else {
      start();
    }
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  }

  document.querySelectorAll('[data-snow]').forEach(Snow);

  // Fade sections in as they scroll into view.
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }
})();
