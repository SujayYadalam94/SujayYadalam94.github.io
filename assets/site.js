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
    var colour = { ramp: [], base: "", baseTop: "", line: "", label: "", ring: "" };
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
      colour.baseTop = "rgba(" + ink + ",0.08)";
      colour.line = "rgba(" + ink + ",0.18)";
      colour.label = "rgba(" + ink + ",0.5)";
      colour.ring = "rgba(" + hot.join(",") + ",0.95)";
    }

    function shade(h) {
      return colour.ramp[Math.max(0, Math.min(RAMP - 1, (h * RAMP) | 0))];
    }

    function gauss() {
      return (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
    }

    /* Two memory tiers. Pages that stay hot in the slow tier are promoted,
       swapping places with a cold page in the fast tier. */
    function tieredScene() {
      var STEP = 17;
      var CELL = 13;
      var SPLIT = 38; // extra space between the tiers for the divider and labels
      var PROMOTE_HEAT = 0.8;
      var PROMOTE_AFTER = 16; // frames a slow-tier page must stay hot
      var MOVE_FRAMES = 30;
      var cols, rows, topRows, slots, pages, spots, hover, ghost, idle;

      function slotX(s) {
        return (s % cols) * STEP;
      }

      function slotY(s) {
        var r = (s / cols) | 0;
        return r < topRows ? r * STEP : r * STEP + SPLIT;
      }

      function ease(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      }

      function at(p) {
        if (p.t < 0) return { x: slotX(p.slot), y: slotY(p.slot) };
        var e = ease(p.t);
        return {
          x: p.fx + (slotX(p.slot) - p.fx) * e,
          y: p.fy + (slotY(p.slot) - p.fy) * e,
        };
      }

      function touch(x, y, amount) {
        if (x < 0 || y < 0 || x >= cols || y >= rows) return;
        var p = slots[y * cols + x];
        p.heat = Math.min(1, p.heat + amount);
      }

      function slotAt(px, py) {
        var c = Math.floor(px / STEP);
        if (c < 0 || c >= cols) return -1;
        var r;
        if (py < topRows * STEP) r = Math.floor(py / STEP);
        else if (py < topRows * STEP + SPLIT) return -1;
        else r = Math.floor((py - SPLIT) / STEP);
        if (r < 0 || r >= rows) return -1;
        return r * cols + c;
      }

      function init() {
        cols = Math.ceil(W / STEP) + 1;
        topRows = Math.max(2, Math.round(((H - SPLIT) / STEP) * 0.38));
        rows = topRows + Math.max(2, Math.ceil((H - topRows * STEP - SPLIT) / STEP) + 1);
        slots = [];
        pages = [];
        for (var s = 0; s < cols * rows; s++) {
          var p = { slot: s, heat: 0, decay: 0.972, streak: 0, t: -1, fx: 0, fy: 0 };
          slots.push(p);
          pages.push(p);
        }
        spots = [];
        var n = Math.max(1, Math.round(cols / 40));
        for (var i = 0; i < n; i++) {
          spots.push({
            x: cols * (0.45 + Math.random() * 0.55),
            y: Math.random() * rows,
            vx: (Math.random() - 0.5) * 0.06,
            vy: (Math.random() - 0.5) * 0.04,
            spread: 0.8 + Math.random() * 1.2,
          });
        }
        /* One more spot that stays in the fast tier, where the hot working set lives. */
        spots.push({
          x: cols * (0.5 + Math.random() * 0.4),
          y: Math.random() * topRows,
          vx: (Math.random() < 0.5 ? -1 : 1) * (0.03 + Math.random() * 0.03),
          vy: (Math.random() - 0.5) * 0.03,
          spread: 1 + Math.random() * 0.8,
          fast: true,
        });
        hover = -1;
        ghost = null;
        idle = 1e9;
        for (var k = 0; k < 150; k++) step();
        for (i = 0; i < pages.length; i++) pages[i].t = -1;
        idle = 40 + Math.random() * 60;
      }

      function moveTo(p, slot) {
        var from = at(p);
        p.fx = from.x;
        p.fy = from.y;
        p.slot = slot;
        p.t = 0;
        slots[slot] = p;
      }

      /* Swap a hot slow-tier page with a random cold fast-tier page a few
         columns away, so pages travel at an angle rather than straight up. */
      function promote(p) {
        var col = p.slot % cols;
        var picks = [];
        var coldest = null;
        for (var s = 0; s < topRows * cols; s++) {
          var q = slots[s];
          if (q.t >= 0) continue;
          if (!coldest || q.heat < coldest.heat) coldest = q;
          var c = s % cols;
          var dc = Math.abs(c - col);
          if (q.heat < 0.1 && dc >= 3 && dc <= 18 && c >= cols * 0.4) picks.push(q);
        }
        var victim = picks.length ? picks[(Math.random() * picks.length) | 0] : coldest;
        if (!victim) return;
        var from = p.slot;
        moveTo(p, victim.slot);
        moveTo(victim, from);
        p.streak = 0;
        victim.streak = 0;
        /* A promoted page stays warm for a while; a demoted one cools quickly. */
        p.heat = 1;
        p.decay = 0.993;
        victim.decay = 0.972;
      }

      /* A random slow-tier page in the visible part of the hero. */
      function randomSlowPage() {
        var last = Math.max(topRows, Math.floor((H - SPLIT - CELL) / STEP));
        var r = topRows + ((Math.random() * (last - topRows + 1)) | 0);
        var c = Math.floor(cols * (0.45 + Math.random() * 0.5));
        return slots[Math.min(rows - 1, r) * cols + Math.min(cols - 1, c)];
      }

      function step() {
        var i, p;
        for (i = 0; i < pages.length; i++) pages[i].heat *= pages[i].decay;

        /* A faint background workload: a couple of slow, sparse hot spots. */
        for (i = 0; i < spots.length; i++) {
          var s = spots[i];
          s.x += s.vx;
          s.y += s.vy;
          if (s.x < cols * 0.4 || s.x > cols) s.vx = -s.vx;
          if (s.y < 0 || s.y > (s.fast ? topRows - 1 : rows)) s.vy = -s.vy;
          if (Math.random() < (s.fast ? 0.6 : 0.4)) {
            var ty = Math.round(s.y + gauss() * s.spread);
            if (s.fast) ty = Math.max(0, Math.min(topRows - 1, ty));
            touch(Math.round(s.x + gauss() * s.spread), ty, s.fast ? 0.2 : 0.16);
          }
        }

        /* A light trickle of accesses to individual fast-tier pages. */
        if (Math.random() < 0.15) {
          var bc = Math.min(cols - 1, Math.floor(cols * (0.42 + Math.random() * 0.58)));
          touch(bc, (Math.random() * topRows) | 0, 0.35 + Math.random() * 0.35);
        }

        /* The page under the pointer heats up the longer it stays there. */
        hover = pointer ? slotAt(pointer.x, pointer.y) : -1;
        var held = hover >= 0 ? slots[hover] : null;
        if (held && held.t < 0) held.heat = Math.min(1, held.heat + 0.05);

        /* With no pointer around, now and then one slow-tier page warms up on its own. */
        if (pointer) {
          ghost = null;
        } else if (ghost) {
          if (ghost.t < 0) ghost.heat = Math.min(1, ghost.heat + 0.045);
        } else if (--idle <= 0) {
          ghost = randomSlowPage();
        }

        for (i = 0; i < pages.length; i++) {
          p = pages[i];
          if (p.t < 0) continue;
          p.t += 1 / MOVE_FRAMES;
          if (p.t >= 1) p.t = -1;
        }

        for (i = topRows * cols; i < slots.length; i++) {
          p = slots[i];
          if (p.t >= 0) {
            p.streak = 0;
            continue;
          }
          p.streak = p.heat >= PROMOTE_HEAT ? p.streak + 1 : 0;
          if (p.streak < PROMOTE_AFTER) continue;
          promote(p);
          if (p === ghost) {
            ghost = null;
            idle = 120 + Math.random() * 180;
          }
        }
      }

      function draw() {
        var i, p, h, pos;
        var top = topRows * cols;
        ctx.clearRect(0, 0, W, H);

        for (i = 0; i < slots.length; i++) {
          p = slots[i];
          if (p.t >= 0) continue;
          h = p.heat;
          ctx.fillStyle = h >= 0.04 ? shade(h) : i < top ? colour.baseTop : colour.base;
          ctx.fillRect(slotX(i), slotY(i), CELL, CELL);
        }

        /* Pages in flight, with a faint trail back to where they started. */
        ctx.lineWidth = 1;
        for (i = 0; i < pages.length; i++) {
          p = pages[i];
          if (p.t < 0) continue;
          pos = at(p);
          ctx.strokeStyle = colour.line;
          ctx.beginPath();
          ctx.moveTo(p.fx + CELL / 2, p.fy + CELL / 2);
          ctx.lineTo(pos.x + CELL / 2, pos.y + CELL / 2);
          ctx.stroke();
          ctx.fillStyle = shade(Math.max(p.heat, 0.2));
          ctx.fillRect(pos.x - 1, pos.y - 1, CELL + 2, CELL + 2);
        }

        /* Progress ring around the slow-tier page under the pointer. */
        if (hover >= top && slots[hover].t < 0) {
          p = slots[hover];
          var progress =
            p.heat < PROMOTE_HEAT
              ? (0.7 * p.heat) / PROMOTE_HEAT
              : 0.7 + (0.3 * p.streak) / PROMOTE_AFTER;
          var rx = slotX(hover) - 2.5;
          var ry = slotY(hover) - 2.5;
          var side = CELL + 5;
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = colour.line;
          ctx.strokeRect(rx, ry, side, side);
          ctx.setLineDash([side * 4 * Math.min(1, progress), side * 4]);
          ctx.strokeStyle = colour.ring;
          ctx.strokeRect(rx, ry, side, side);
          ctx.setLineDash([]);
        }

        /* Divider between the tiers, with each tier labelled at the right edge of the page column. */
        var gap = SPLIT + STEP - CELL;
        var y = Math.round(topRows * STEP - (STEP - CELL) + gap / 2) + 0.5;
        var right = W - Math.max(parseFloat(getComputedStyle(root).fontSize) * 2, (W - 1180) / 2);
        ctx.lineWidth = 1;
        ctx.strokeStyle = colour.line;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
        ctx.font = '500 10px "IBM Plex Sans", system-ui, sans-serif';
        if ("letterSpacing" in ctx) ctx.letterSpacing = "1.2px";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillStyle = colour.label;
        ctx.fillText("FAST TIER", right, y - gap / 4);
        ctx.fillText("SLOW TIER", right, y + gap / 4);
      }

      return { init: init, step: step, draw: draw };
    }

    var scene = tieredScene();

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

    function track(e) {
      var r = hero.getBoundingClientRect();
      pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    hero.addEventListener("pointermove", track);
    hero.addEventListener("pointerdown", track);
    hero.addEventListener("pointerleave", function () {
      pointer = null;
    });

    sync();
  }
})();
