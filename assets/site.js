(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Theme ---------- */
  var toggle = document.querySelector(".theme-toggle");
  var themeMeta = document.querySelector('meta[name="theme-color"]');
  var systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  function stored() {
    try {
      return localStorage.getItem("theme");
    } catch (e) {
      return null;
    }
  }

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    if (toggle) toggle.setAttribute("aria-pressed", String(theme === "dark"));
    if (themeMeta) themeMeta.setAttribute("content", theme === "dark" ? "#121317" : "#f5f2eb");
  }

  applyTheme(root.getAttribute("data-theme") === "dark" ? "dark" : "light");

  if (toggle) {
    toggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        localStorage.setItem("theme", next);
      } catch (e) {}
    });
  }

  systemDark.addEventListener("change", function (e) {
    if (!stored()) applyTheme(e.matches ? "dark" : "light");
  });

  /* ---------- External links open in a new tab ---------- */
  document.querySelectorAll('a[href^="http"]').forEach(function (a) {
    a.target = "_blank";
    a.rel = "noopener";
  });

  /* ---------- Section reveal + active nav link ---------- */
  var sections = document.querySelectorAll(".section");
  var navLinks = document.querySelectorAll('.nav-links a[href^="#"]');

  if ("IntersectionObserver" in window) {
    var revealer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            revealer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    document.querySelectorAll(".reveal").forEach(function (el) {
      revealer.observe(el);
    });

    var spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          navLinks.forEach(function (a) {
            a.classList.toggle("is-active", a.getAttribute("href") === "#" + entry.target.id);
          });
        });
      },
      { rootMargin: "-25% 0px -65% 0px" },
    );
    sections.forEach(function (s) {
      if (s.id) spy.observe(s);
    });
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) {
      el.classList.add("is-in");
    });
  }

  /* ---------- Hero canvas ---------- */
  var heroEl = document.querySelector(".hero");
  if (heroEl) mountHero(heroEl);

  function mountHero(hero) {
    var canvas = hero.querySelector(".hero-canvas");
    if (!canvas || !canvas.getContext) return;

    var ctx = canvas.getContext("2d");
    var W = 0;
    var H = 0;
    var colour = { ramp: [], base: "" };
    var pointer = null;
    var RAMP = 32;

    function triplet(name) {
      return getComputedStyle(root)
        .getPropertyValue(name)
        .split(",")
        .map(function (v) {
          return parseFloat(v);
        });
    }

    function readColours() {
      var cold = triplet("--heat-cold");
      var hot = triplet("--heat-hot");
      var ink = triplet("--heat-ink").join(",");
      colour.ramp = [];
      for (var i = 0; i < RAMP; i++) {
        var t = i / (RAMP - 1);
        var e = t * t * (3 - 2 * t);
        var c = cold.map(function (v, k) {
          return Math.round(v + (hot[k] - v) * e);
        });
        colour.ramp.push("rgba(" + c.join(",") + "," + (0.1 + 0.68 * t).toFixed(3) + ")");
      }
      colour.base = "rgba(" + ink + ",0.05)";
    }

    function shade(h) {
      return colour.ramp[Math.max(0, Math.min(RAMP - 1, (h * RAMP) | 0))];
    }

    function gauss() {
      return (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
    }

    /* Memory pages heating and cooling under simulated workloads. */
    function heatmapScene() {
      var STEP = 17;
      var CELL = 13;
      var cols, rows, heat, spots, scans;

      function touch(x, y, amount) {
        if (x < 0 || y < 0 || x >= cols || y >= rows) return;
        var i = y * cols + x;
        heat[i] = Math.min(1, heat[i] + amount);
      }

      function newScan(fresh) {
        return {
          row: (Math.random() * rows) | 0,
          x: fresh ? Math.random() * cols : -Math.random() * 12,
          speed: 0.45 + Math.random() * 0.5,
        };
      }

      function init() {
        cols = Math.ceil(W / STEP) + 1;
        rows = Math.ceil(H / STEP) + 1;
        heat = new Float32Array(cols * rows);
        spots = [];
        var n = Math.max(3, Math.round(cols / 15));
        for (var i = 0; i < n; i++) {
          spots.push({
            x: Math.random() * cols,
            y: Math.random() * rows,
            vx: (Math.random() - 0.5) * 0.09,
            vy: (Math.random() - 0.5) * 0.06,
            spread: 1.1 + Math.random() * 2.4,
            rate: 2 + ((Math.random() * 4) | 0),
          });
        }
        scans = [newScan(true), newScan(true)];
        for (var k = 0; k < 220; k++) step();
      }

      function step() {
        var i, k;
        for (i = 0; i < heat.length; i++) heat[i] *= 0.972;

        for (i = 0; i < spots.length; i++) {
          var s = spots[i];
          s.x += s.vx;
          s.y += s.vy;
          if (s.x < 0 || s.x > cols) s.vx = -s.vx;
          if (s.y < 0 || s.y > rows) s.vy = -s.vy;
          if (Math.random() < 0.003) {
            s.x = Math.random() * cols;
            s.y = Math.random() * rows;
          }
          for (k = 0; k < s.rate; k++) {
            touch(Math.round(s.x + gauss() * s.spread), Math.round(s.y + gauss() * s.spread), 0.2);
          }
        }

        for (i = 0; i < scans.length; i++) {
          var sc = scans[i];
          sc.x += sc.speed;
          touch(sc.x | 0, sc.row, 0.6);
          if (sc.x > cols) scans[i] = newScan(false);
        }

        if (pointer) {
          var cx = (pointer.x / STEP) | 0;
          var cy = (pointer.y / STEP) | 0;
          for (var dy = -3; dy <= 3; dy++) {
            for (var dx = -3; dx <= 3; dx++) {
              var d = Math.sqrt(dx * dx + dy * dy);
              if (d < 3.3) touch(cx + dx, cy + dy, 0.3 * (1 - d / 3.4));
            }
          }
        }
      }

      function draw() {
        var x, y, h;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = colour.base;
        for (y = 0; y < rows; y++) {
          for (x = 0; x < cols; x++) {
            if (heat[y * cols + x] < 0.04) ctx.fillRect(x * STEP, y * STEP, CELL, CELL);
          }
        }
        for (y = 0; y < rows; y++) {
          for (x = 0; x < cols; x++) {
            h = heat[y * cols + x];
            if (h >= 0.04) {
              ctx.fillStyle = shade(h);
              ctx.fillRect(x * STEP, y * STEP, CELL, CELL);
            }
          }
        }
      }

      return { init: init, step: step, draw: draw };
    }

    var scene = heatmapScene();

    var raf = 0;
    var last = 0;
    var onScreen = true;

    function resize() {
      var w = hero.clientWidth;
      var h = hero.clientHeight;
      if (w === W && h === H) return;
      W = w;
      H = h;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene.init();
      scene.draw();
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (now - last < 32) return;
      last = now;
      scene.step();
      scene.draw();
    }

    function sync() {
      var run = onScreen && !document.hidden && !reduceMotion.matches;
      if (run && !raf) raf = requestAnimationFrame(frame);
      if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }

    readColours();
    resize();

    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(hero);
    else window.addEventListener("resize", resize);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[0].isIntersecting;
        sync();
      }).observe(hero);
    }

    document.addEventListener("visibilitychange", sync);
    reduceMotion.addEventListener("change", sync);

    new MutationObserver(function () {
      readColours();
      scene.draw();
    }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        scene.draw();
      });
    }

    hero.addEventListener("pointermove", function (e) {
      var r = hero.getBoundingClientRect();
      pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    });
    hero.addEventListener("pointerleave", function () {
      pointer = null;
    });

    sync();
  }
})();
