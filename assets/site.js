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
  var wanted = new URLSearchParams(window.location.search).get("hero");
  document.querySelectorAll(".hero").forEach(function (hero) {
    mountHero(hero, hero.getAttribute("data-hero") || wanted);
  });

  function mountHero(hero, kind) {
    var canvas = hero.querySelector(".hero-canvas");
    if (!canvas || !canvas.getContext) return;

    var ctx = canvas.getContext("2d");
    var W = 0;
    var H = 0;
    var colour = { ramp: [], base: "", line: "", label: "" };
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
      colour.line = "rgba(" + ink + ",0.16)";
      colour.label = "rgba(" + ink + ",0.5)";
    }

    function shade(h) {
      return colour.ramp[Math.max(0, Math.min(RAMP - 1, (h * RAMP) | 0))];
    }

    function gauss() {
      return (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
    }

    /* Variant 1: memory pages heating and cooling under simulated workloads. */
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

      return { init: init, step: step, draw: draw, caption: "Fig. 1 · page accesses" };
    }

    /* Variant 2: pages drifting along memory tiers, promoted when hot and demoted when cold. */
    function tiersScene() {
      var TIERS = [
        { name: "CACHE", at: 0.2, share: 0.07, speed: 2.3 },
        { name: "DRAM", at: 0.4, share: 0.19, speed: 1.4 },
        { name: "CXL", at: 0.6, share: 0.3, speed: 0.85 },
        { name: "SSD", at: 0.8, share: 0.44, speed: 0.4 },
      ];
      var dots, counts, total;

      function bandY(t) {
        return Math.round(H * TIERS[t].at) + 0.5;
      }

      function init() {
        total = Math.max(30, Math.round(W / 15));
        dots = [];
        counts = [0, 0, 0, 0];
        for (var t = 0; t < TIERS.length; t++) {
          var n = Math.max(2, Math.round(total * TIERS[t].share));
          for (var i = 0; i < n; i++) {
            dots.push({
              tier: t,
              x: Math.random() * W,
              y: bandY(t),
              from: bandY(t),
              heat: Math.random() * (1 - t * 0.28),
              pace: 0.75 + Math.random() * 0.5,
            });
            counts[t]++;
          }
        }
      }

      function move(d, to) {
        counts[d.tier]--;
        counts[to]++;
        d.from = d.y;
        d.tier = to;
      }

      function step() {
        for (var i = 0; i < dots.length; i++) {
          var d = dots[i];
          var target = bandY(d.tier);
          d.x += TIERS[d.tier].speed * d.pace;
          if (d.x > W + 8) d.x = -8;
          d.y += (target - d.y) * 0.075;
          d.heat *= 0.994;

          if (Math.random() < 0.0022) d.heat = 1;
          if (pointer) {
            var dx = d.x - pointer.x;
            var dy = d.y - pointer.y;
            if (dx * dx + dy * dy < 4200) d.heat = 1;
          }

          if (Math.abs(target - d.y) > 1.5) continue;
          var cap = total * TIERS[d.tier].share;
          if (d.tier > 0 && d.heat > 0.72 && Math.random() < 0.035) {
            if (counts[d.tier - 1] < total * TIERS[d.tier - 1].share * 1.5) move(d, d.tier - 1);
          } else if (
            d.tier < TIERS.length - 1 &&
            d.heat < 0.22 &&
            counts[d.tier] > cap * 0.8 &&
            Math.random() < 0.006
          ) {
            move(d, d.tier + 1);
          }
        }
      }

      function draw() {
        var t, i;
        ctx.clearRect(0, 0, W, H);
        var right = W - Math.max(parseFloat(getComputedStyle(root).fontSize) * 2, (W - 1180) / 2);
        ctx.font = '500 10px "IBM Plex Mono", ui-monospace, monospace';
        ctx.textAlign = "right";
        ctx.textBaseline = "alphabetic";

        for (t = 0; t < TIERS.length; t++) {
          var y = bandY(t);
          ctx.strokeStyle = colour.line;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
          ctx.fillStyle = colour.label;
          ctx.fillText(TIERS[t].name.split("").join(" "), right, y - 9);
        }

        for (i = 0; i < dots.length; i++) {
          var d = dots[i];
          var tint = shade(0.42 + d.heat * 0.58);
          if (Math.abs(d.y - d.from) > 1 && Math.abs(bandY(d.tier) - d.y) > 1.5) {
            ctx.strokeStyle = tint;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(d.x, d.from);
            ctx.lineTo(d.x, d.y);
            ctx.stroke();
          }
          ctx.fillStyle = tint;
          ctx.fillRect(Math.round(d.x) - 3, Math.round(d.y) - 3, 7, 7);
        }
      }

      return { init: init, step: step, draw: draw, caption: "Fig. 1 · pages moving between tiers" };
    }

    var scene = kind === "tiers" ? tiersScene() : heatmapScene();
    var captionEl = hero.querySelector("[data-caption]");
    if (captionEl) captionEl.textContent = scene.caption;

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
