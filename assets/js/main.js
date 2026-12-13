/* ==========================================================================
   NSOROMA BIOTECH — site interactions (no dependencies)
   Modules: header, nav, reveal, counters, constellation, tabs, filters,
            terminal, marquee, command palette, forms, copy, tilt, misc.
   Every module is opt-in through data-attributes; see tools/COMPONENTS.md.
   ========================================================================== */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ICONS = "/assets/img/icons.svg";
  const icon = (name, cls = "icon") => `<svg class="${cls}" aria-hidden="true"><use href="${ICONS}#i-${name}"></use></svg>`;

  root.classList.add("js");

  /* ---------- Header: solid on scroll ---------- */
  function initHeader() {
    const header = $(".site-header");
    if (!header) return;
    const toTop = $(".to-top");
    const onScroll = () => {
      const y = window.scrollY;
      header.classList.toggle("is-solid", y > 24);
      if (toTop) toTop.classList.toggle("is-visible", y > 900);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    if (toTop) toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }));
  }

  /* ---------- Navigation: mobile drawer + dropdowns ---------- */
  function initNav() {
    const toggle = $(".nav-toggle");
    const items = $$(".nav__item.has-menu");
    const closeMenus = (except) => items.forEach((it) => {
      if (it === except) return;
      it.classList.remove("is-open");
      const b = $(".nav__link", it);
      if (b) { b.setAttribute("aria-expanded", "false"); delete b.dataset.hoverOpen; }
    });

    if (toggle) {
      toggle.addEventListener("click", () => {
        const open = !root.classList.contains("nav-open");
        root.classList.toggle("nav-open", open);
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
        if (!open) closeMenus();
      });
    }

    items.forEach((it) => {
      const btn = $(".nav__link", it);
      if (!btn) return;
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const open = !it.classList.contains("is-open") || btn.dataset.hoverOpen === "true";
        delete btn.dataset.hoverOpen;
        closeMenus(it);
        it.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", String(open));
      });
      const hoverNav = () => window.matchMedia("(min-width: 1200px) and (hover: hover)").matches;
      it.addEventListener("pointerenter", () => {
        if (!hoverNav()) return;
        if (!it.classList.contains("is-open")) btn.dataset.hoverOpen = "true";
        closeMenus(it); it.classList.add("is-open"); btn.setAttribute("aria-expanded", "true");
      });
      it.addEventListener("pointerleave", () => {
        if (!hoverNav() || it.contains(document.activeElement)) return;
        it.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); delete btn.dataset.hoverOpen;
      });
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".nav__item.has-menu")) closeMenus();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      closeMenus();
      if (root.classList.contains("nav-open") && toggle) toggle.click();
    });
    document.addEventListener("focusin", (e) => closeMenus(e.target.closest(".nav__item.has-menu")));
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Tab" || !root.classList.contains("nav-open")) return;
      const controls = $$(".site-header a, .site-header button").filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
      const first = controls[0], last = controls[controls.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    $$(".nav a").forEach((a) => a.addEventListener("click", () => {
      if (root.classList.contains("nav-open") && toggle) toggle.click();
    }));
    window.addEventListener("resize", () => {
      if (window.innerWidth >= 1200 && root.classList.contains("nav-open") && toggle) toggle.click();
    });
  }

  /* ---------- Scroll reveal ---------- */
  function initReveal() {
    const els = $$("[data-reveal]");
    if (!els.length) return;
    // Stagger children: <div data-reveal-stagger> ... direct children get delays
    $$("[data-reveal-stagger]").forEach((group) => {
      const step = parseFloat(group.dataset.revealStagger) || 0.08;
      Array.from(group.children).forEach((child, i) => {
        if (!child.hasAttribute("data-reveal")) child.setAttribute("data-reveal", "");
        child.style.setProperty("--reveal-delay", `${(i * step).toFixed(2)}s`);
      });
    });
    const all = $$("[data-reveal]");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      all.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    all.forEach((el) => {
      if (el.dataset.revealDelay) el.style.setProperty("--reveal-delay", `${el.dataset.revealDelay}s`);
      io.observe(el);
    });
    // Safety net: never leave content hidden (e.g. print, odd viewports)
    setTimeout(() => all.forEach((el) => el.classList.add("is-in")), 4000);
  }

  /* ---------- Animated counters: <span data-count="120" data-suffix="+"> ---------- */
  function initCounters() {
    const els = $$("[data-count]");
    if (!els.length) return;
    const fmt = (el, v) => {
      const dec = parseInt(el.dataset.decimals || "0", 10);
      el.textContent = (el.dataset.prefix || "") + v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + (el.dataset.suffix || "");
    };
    const run = (el) => {
      const end = parseFloat(el.dataset.count);
      if (reduceMotion) return fmt(el, end);
      const dur = 1600; const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const e = 1 - Math.pow(1 - p, 4);
        fmt(el, end * e);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    if (!("IntersectionObserver" in window)) return els.forEach(run);
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { run(en.target); io.unobserve(en.target); }
    }), { threshold: 0.4 });
    els.forEach((el) => io.observe(el));
  }

  /* ---------- Constellation canvas ----------
     <canvas class="constellation" data-constellation="drift|nexus" data-nexus-anchor="#id"></canvas>
     "nexus" gathers particles into the Nsoroma four-point star (an astroid) with the
     molecular cross at its heart; "drift" is an ambient data network.            */
  function Constellation(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const mode = canvas.dataset.constellation || "drift";
    const host = canvas.parentElement;
    const anchor = canvas.dataset.nexusAnchor ? document.querySelector(canvas.dataset.nexusAnchor) : null;
    const PAL = {
      blue: [79, 139, 255], sky: [130, 173, 255], green: [59, 224, 138], gold: [255, 210, 74], white: [235, 242, 255],
    };
    let w = 0, h = 0, dpr = 1, parts = [], nodes = [], running = false, visible = true, raf = 0, t = 0;
    const mouse = { x: -9999, y: -9999 };

    const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
    const rand = (a, b) => a + Math.random() * (b - a);

    function geometry() {
      // Nexus centre & radius
      let cx = w * 0.74, cy = h * 0.5, R = Math.min(h * 0.34, w * 0.2);
      if (anchor && anchor.offsetParent !== null) {
        const a = anchor.getBoundingClientRect(), c = canvas.getBoundingClientRect();
        cx = a.left - c.left + a.width / 2; cy = a.top - c.top + a.height / 2; R = Math.min(a.width, a.height) * 0.46;
      } else if (w < 1000) {
        cx = w * 0.5; cy = h * 0.3; R = Math.min(w * 0.42, h * 0.24);
      }
      return { cx, cy, R };
    }

    function build() {
      const rect = host.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, rect.width); h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = w + "px"; canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      parts = []; nodes = [];
      const area = w * h;
      const ambientCount = Math.min(mode === "nexus" ? 70 : 95, Math.round(area / (mode === "nexus" ? 22000 : 15000)));
      for (let i = 0; i < ambientCount; i++) {
        const c = [PAL.blue, PAL.green, PAL.gold, PAL.sky][i % 4];
        parts.push({ x: rand(0, w), y: rand(0, h), vx: rand(-.18, .18), vy: rand(-.18, .18), r: rand(.8, 1.9), c, star: false });
      }

      if (mode === "nexus") {
        const { cx, cy, R } = geometry();
        const N = w < 700 ? 64 : 96;
        for (let i = 0; i < N; i++) {
          const th = (i / N) * Math.PI * 2;
          const ct = Math.cos(th), st = Math.sin(th);
          // astroid: four cusps pointing up/right/down/left, like the logo
          const tx = cx + R * ct * ct * ct;
          const ty = cy - R * st * st * st;
          // colour by quadrant, mirroring the logo ribbons
          let c;
          if (ct <= 0 && st >= 0) c = PAL.blue;          // upper-left: blue ribbon
          else if (ct > 0 && st >= 0) c = PAL.gold;      // upper-right: gold ribbon
          else if (ct <= 0 && st < 0) c = PAL.green;     // lower-left: green ribbon
          else c = PAL.sky;                              // lower-right: navy ribbon (lifted for dark)
          parts.push({
            x: reduceMotion ? tx : rand(0, w), y: reduceMotion ? ty : rand(0, h), vx: 0, vy: 0,
            tx, ty, r: rand(1.3, 2.4), c, star: true, idx: i, ph: rand(0, Math.PI * 2),
          });
        }
        // molecular cross (the logo's nodes)
        const k = R * 0.3;
        nodes = [
          { x: cx, y: cy, r: R * 0.05, c: PAL.white },
          { x: cx, y: cy - k, r: R * 0.065, c: PAL.blue },
          { x: cx - k, y: cy, r: R * 0.065, c: PAL.blue },
          { x: cx + k, y: cy, r: R * 0.065, c: PAL.gold },
          { x: cx, y: cy + k, r: R * 0.065, c: PAL.white },
        ];
      }
    }

    function draw(dt) {
      ctx.clearRect(0, 0, w, h);
      t += dt;
      const linkDist = mode === "nexus" ? 110 : 130;
      const ld2 = linkDist * linkDist;

      // update
      for (const p of parts) {
        if (p.star) {
          const wob = 2.2;
          const gx = p.tx + Math.cos(t * 0.0012 + p.ph) * wob;
          const gy = p.ty + Math.sin(t * 0.0014 + p.ph) * wob;
          p.vx += (gx - p.x) * 0.012; p.vy += (gy - p.y) * 0.012;
          p.vx *= 0.86; p.vy *= 0.86;
        } else {
          p.vx += rand(-.01, .01); p.vy += rand(-.01, .01);
          p.vx = Math.max(-.35, Math.min(.35, p.vx)); p.vy = Math.max(-.35, Math.min(.35, p.vy));
          if (p.x < -20) p.x = w + 20; if (p.x > w + 20) p.x = -20;
          if (p.y < -20) p.y = h + 20; if (p.y > h + 20) p.y = -20;
        }
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 120 * 120 && d2 > 0.01) {
          const f = (1 - Math.sqrt(d2) / 120) * 0.9;
          p.vx += (dx / Math.sqrt(d2)) * f; p.vy += (dy / Math.sqrt(d2)) * f;
        }
        p.x += p.vx; p.y += p.vy;
      }

      // links
      ctx.lineWidth = 1;
      for (let i = 0; i < parts.length; i++) {
        const a = parts[i];
        for (let j = i + 1; j < parts.length; j++) {
          const b = parts[j];
          const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
          if (d2 > ld2) continue;
          const bothStar = a.star && b.star;
          const alpha = (1 - d2 / ld2) * (bothStar ? 0.42 : 0.16);
          ctx.strokeStyle = rgba(a.c, alpha);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }

      // nexus cross
      if (nodes.length) {
        const settle = Math.min(1, t / 2600);
        const [c0, ...arms] = nodes;
        ctx.strokeStyle = rgba(PAL.white, 0.75 * settle);
        ctx.lineWidth = Math.max(2, c0.r * 0.55);
        ctx.lineCap = "round";
        arms.forEach((n) => { ctx.beginPath(); ctx.moveTo(c0.x, c0.y); ctx.lineTo(n.x, n.y); ctx.stroke(); });
        nodes.forEach((n, i) => {
          const pulse = 1 + Math.sin(t * 0.002 + i) * 0.06;
          const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r * 3.2);
          g.addColorStop(0, rgba(n.c, 0.35 * settle)); g.addColorStop(1, rgba(n.c, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(n.x, n.y, n.r * 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = rgba(n.c, settle); ctx.beginPath(); ctx.arc(n.x, n.y, n.r * pulse, 0, Math.PI * 2); ctx.fill();
        });
      }

      // dots
      for (const p of parts) {
        ctx.fillStyle = rgba(p.c, p.star ? 0.95 : 0.6);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
    }

    let last = performance.now();
    function loop(now) {
      if (!running) return;
      const dt = Math.min(48, now - last); last = now;
      draw(dt);
      raf = requestAnimationFrame(loop);
    }
    function start() { if (running || reduceMotion) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    build();
    if (reduceMotion) { t = 5000; draw(0); }
    else start();

    let rt;
    const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { build(); if (reduceMotion) { t = 5000; draw(0); } }, 120); });
    ro.observe(host);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((en) => { visible = en[0].isIntersecting; visible && !document.hidden ? start() : stop(); }).observe(host);
    }
    document.addEventListener("visibilitychange", () => { document.hidden || !visible ? stop() : start(); });
    host.addEventListener("pointermove", (e) => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
    host.addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });
  }
  function initConstellations() { $$("canvas[data-constellation]").forEach((c) => Constellation(c)); }

  /* ---------- Tabs: [data-tabs] > [role=tablist] > [role=tab][aria-controls] ---------- */
  function initTabs() {
    $$("[data-tabs]").forEach((wrap) => {
      const tabs = $$('[role="tab"]', wrap);
      const select = (tab, focus) => {
        tabs.forEach((t) => {
          const on = t === tab;
          t.setAttribute("aria-selected", String(on));
          t.tabIndex = on ? 0 : -1;
          const panel = document.getElementById(t.getAttribute("aria-controls"));
          if (panel) panel.hidden = !on;
        });
        if (focus) tab.focus();
      };
      tabs.forEach((t, i) => {
        t.addEventListener("click", () => select(t));
        t.addEventListener("keydown", (e) => {
          const k = e.key;
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(k)) return;
          e.preventDefault();
          let n = i;
          if (k === "ArrowRight") n = (i + 1) % tabs.length;
          if (k === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
          if (k === "Home") n = 0;
          if (k === "End") n = tabs.length - 1;
          select(tabs[n], true);
        });
      });
      select(tabs.find((t) => t.getAttribute("aria-selected") === "true") || tabs[0]);
    });
  }

  /* ---------- Filters: [data-filter] with [data-filter-btn] buttons and [data-tags] items ---------- */
  function initFilters() {
    $$("[data-filter]").forEach((wrap) => {
      const btns = $$("[data-filter-btn]", wrap);
      const items = $$("[data-tags]", wrap);
      const count = $("[data-filter-count]", wrap);
      const apply = (val) => {
        let shown = 0;
        btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filterBtn === val)));
        items.forEach((it) => {
          const tags = (it.dataset.tags || "").split(/\s+/);
          const on = val === "all" || tags.includes(val);
          it.hidden = !on;
          if (on) { shown++; it.style.animation = "none"; void it.offsetWidth; it.style.animation = "fadeUp .45s var(--ease)"; }
        });
        if (count) count.textContent = String(shown);
      };
      btns.forEach((b) => b.addEventListener("click", () => apply(b.dataset.filterBtn)));
      const initial = btns.find((b) => b.getAttribute("aria-pressed") === "true");
      apply(initial ? initial.dataset.filterBtn : "all");
    });
  }

  /* ---------- Terminal typing: .terminal__body[data-terminal] > .t-line[data-type] ---------- */
  function initTerminals() {
    $$("[data-terminal]").forEach((body) => {
      const lines = $$(".t-line", body);
      if (!lines.length || reduceMotion) return;
      const originals = lines.map((l) => l.innerHTML);
      const typeLine = (el, html, done) => {
        const tmp = document.createElement("div"); tmp.innerHTML = html;
        const text = tmp.textContent; let i = 0;
        const prompt = el.dataset.prompt ? `<span class="t-prompt">${el.dataset.prompt}</span> ` : "";
        const step = () => {
          i++;
          el.innerHTML = prompt + text.slice(0, i).replace(/</g, "&lt;") + '<span class="terminal__cursor"></span>';
          if (i < text.length) setTimeout(step, 18 + Math.random() * 40);
          else { el.innerHTML = prompt + html; setTimeout(done, 380); }
        };
        step();
      };
      const play = () => {
        lines.forEach((l) => { l.style.display = "none"; });
        let idx = 0;
        const next = () => {
          if (idx >= lines.length) {
            if (body.dataset.terminal === "loop") setTimeout(play, 5000);
            return;
          }
          const el = lines[idx], html = originals[idx]; idx++;
          el.style.display = "";
          if (el.hasAttribute("data-type")) typeLine(el, html, next);
          else { el.innerHTML = (el.dataset.prompt ? `<span class="t-prompt">${el.dataset.prompt}</span> ` : "") + html; setTimeout(next, parseInt(el.dataset.delay || "260", 10)); }
        };
        next();
      };
      // prompts for non-JS fallback are rendered by JS only; strip markers first
      const io = new IntersectionObserver((en) => {
        if (en[0].isIntersecting) { play(); io.disconnect(); }
      }, { threshold: 0.35 });
      io.observe(body);
    });
  }

  /* ---------- Marquee: duplicate track for seamless loop ---------- */
  function initMarquee() {
    $$(".marquee__track").forEach((track) => {
      if (track.dataset.cloned) return;
      Array.from(track.children).forEach((c) => { const k = c.cloneNode(true); k.setAttribute("aria-hidden", "true"); track.appendChild(k); });
      track.dataset.cloned = "1";
    });
  }

  /* ---------- Command palette (Ctrl/⌘ + K, or "/") ---------- */
  function initPalette() {
    let data = null, results = [], sel = 0, lastFocus = null;
    const el = document.createElement("div");
    el.className = "palette"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Search the site");
    el.innerHTML = `
      <div class="palette__box">
        <div class="palette__head">${icon("search")}
          <input class="palette__input" type="search" placeholder="Search services, platforms, insights…" aria-label="Search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="palette-list">
          <kbd>Esc</kbd></div>
        <ul class="palette__list" id="palette-list" role="listbox"></ul>
        <div class="palette__foot"><span><kbd>↑</kbd> <kbd>↓</kbd> to navigate</span><span><kbd>↵</kbd> to open</span></div>
      </div>`;
    document.body.appendChild(el);
    const input = $(".palette__input", el), list = $(".palette__list", el);

    const iconFor = (g) => ({ Services: "nexus", Platforms: "layers", Insights: "book", Sections: "chevron-right" }[g] || "arrow-right");
    const norm = (s) => (s || "").toLowerCase();

    async function load() {
      if (data) return data;
      try { const r = await fetch("/assets/data/search.json", { cache: "force-cache" }); data = await r.json(); }
      catch (e) { data = $$(".nav a[href], .site-footer a[href^='/']").map((a) => ({ t: a.textContent.trim(), u: a.getAttribute("href"), g: "Pages", d: "" })); }
      return data;
    }
    function score(item, q) {
      if (!q) return item.g === "Sections" ? 0 : 1;
      const t = norm(item.t), hay = `${t} ${norm(item.d)} ${norm(item.k)} ${norm(item.p)}`;
      const toks = q.split(/\s+/).filter(Boolean);
      if (!toks.every((tk) => hay.includes(tk))) return 0;
      let s = 1;
      toks.forEach((tk) => { if (t.startsWith(tk)) s += 6; else if (t.includes(tk)) s += 3; });
      if (item.g !== "Sections") s += 1.5;
      return s;
    }
    function render() {
      const q = norm(input.value.trim());
      results = (data || []).map((it) => ({ it, s: score(it, q) })).filter((r) => r.s > 0)
        .sort((a, b) => b.s - a.s).slice(0, q ? 14 : 10).map((r) => r.it);
      sel = 0;
      if (!results.length) { input.removeAttribute("aria-activedescendant"); list.innerHTML = `<li class="palette__empty">No results for “${input.value.replace(/&/g, "&amp;").replace(/</g, "&lt;") }”. Try “genomics”, “HPC” or “training”.</li>`; return; }
      let html = "", group = "";
      results.forEach((r, i) => {
        if (r.g !== group) { group = r.g; html += `<li class="palette__group" role="presentation">${group}</li>`; }
        html += `<li class="palette__item" role="option" id="pal-${i}" aria-selected="${i === 0}"><a href="${r.u}">${icon(iconFor(r.g))}<span><span class="palette__title">${r.t}</span>${r.d ? `<span class="palette__desc">${r.d}</span>` : ""}</span></a></li>`;
      });
      list.innerHTML = html;
      input.setAttribute("aria-activedescendant", "pal-0");
    }
    function move(d) {
      const opts = $$(".palette__item", list);
      if (!opts.length) return;
      sel = (sel + d + opts.length) % opts.length;
      opts.forEach((o, i) => o.setAttribute("aria-selected", String(i === sel)));
      opts[sel].scrollIntoView({ block: "nearest" });
      input.setAttribute("aria-activedescendant", opts[sel].id);
    }
    async function open() {
      lastFocus = document.activeElement;
      el.classList.add("is-open"); document.body.style.overflow = "hidden";
      input.value = ""; await load(); render(); input.focus();
    }
    function close() {
      el.classList.remove("is-open"); document.body.style.overflow = "";
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    input.addEventListener("input", render);
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter") { const a = $$(".palette__item a", list)[sel]; if (a) window.location.href = a.getAttribute("href"); }
      else if (e.key === "Escape") close();
    });
    el.addEventListener("click", (e) => { if (e.target === el) close(); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Tab" && el.classList.contains("is-open")) {
        const focusable = $$("input, a[href]", el);
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      const typing = /input|textarea|select/i.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); el.classList.contains("is-open") ? close() : open(); }
      else if (e.key === "/" && !typing && !el.classList.contains("is-open")) { e.preventDefault(); open(); }
      else if (e.key === "Escape" && el.classList.contains("is-open")) close();
    });
    $$("[data-palette-open]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); open(); }));
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    $$("[data-palette-kbd]").forEach((k) => { k.textContent = isMac ? "⌘K" : "Ctrl K"; });
  }

  /* ---------- Forms: form[data-mailto-form] (optional data-endpoint for Formspree etc.) ---------- */
  function initForms() {
    $$("form[data-mailto-form]").forEach((form) => {
      const status = $(".form__status", form);
      const show = (msg, ok = true) => {
        if (!status) return;
        status.className = `form__status is-visible ${ok ? "form__status--ok" : "form__status--err"}`;
        status.innerHTML = msg;
        status.setAttribute("role", "status");
      };
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!form.checkValidity()) { form.reportValidity(); return; }
        const fd = new FormData(form);
        if (fd.get("_gotcha")) return; // honeypot
        const endpoint = (form.dataset.endpoint || "").trim();
        const btn = $('[type="submit"]', form);
        if (endpoint) {
          try {
            if (btn) { btn.disabled = true; btn.dataset.label = btn.innerHTML; btn.innerHTML = "Sending…"; }
            const r = await fetch(endpoint, { method: "POST", body: fd, headers: { Accept: "application/json" } });
            if (!r.ok) throw new Error(String(r.status));
            form.reset();
            show(form.dataset.success || "Thank you — your message is on its way. We reply within two working days.");
          } catch (err) {
            show(`Something went wrong sending your message. Please email us directly at <a href="mailto:${form.dataset.to}">${form.dataset.to}</a>.`, false);
          } finally {
            if (btn) { btn.disabled = false; btn.innerHTML = btn.dataset.label; }
          }
          return;
        }
        // mailto fallback: compose a structured brief
        const lines = [];
        const seen = new Set();
        $$("input, select, textarea", form).forEach((f) => {
          if (!f.name || f.name.startsWith("_") || f.type === "submit" || seen.has(f.name)) return;
          seen.add(f.name);
          const vals = fd.getAll(f.name).filter((v) => String(v).trim());
          if (!vals.length) return;
          const lab = f.closest(".field, fieldset");
          const label = (f.dataset.label || (lab && $(".field__label, legend", lab) && $(".field__label, legend", lab).textContent) || f.name).trim();
          lines.push(`${label}: ${vals.join(", ")}`);
        });
        const subjectBase = form.dataset.subject || "Project enquiry";
        const who = fd.get("organisation") || fd.get("name") || "";
        const subject = `${subjectBase}${who ? " — " + who : ""}`;
        const body = `${lines.join("\n")}\n\n— Sent from nsoroma.bio`;
        const href = `mailto:${form.dataset.to || "justiceoheneamofa@gmail.com"}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        window.location.href = href;
        show(`Your email app should open with your brief ready to send. If nothing happened, email <a href="mailto:${form.dataset.to || "justiceoheneamofa@gmail.com"}">${form.dataset.to || "justiceoheneamofa@gmail.com"}</a> directly.`);
      });
    });
  }

  /* ---------- Copy to clipboard: [data-copy="text"] ---------- */
  function initCopy() {
    $$("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copy);
        const prev = b.innerHTML;
        b.innerHTML = `${icon("check")} Copied`;
        b.classList.add("is-copied");
        setTimeout(() => { b.innerHTML = prev; b.classList.remove("is-copied"); }, 1600);
      } catch (e) { /* clipboard blocked: no-op */ }
    }));
  }

  /* ---------- Subtle 3D tilt: [data-tilt] ---------- */
  function initTilt() {
    if (reduceMotion || window.matchMedia("(hover: none)").matches) return;
    $$("[data-tilt]").forEach((el) => {
      const max = parseFloat(el.dataset.tilt) || 6;
      el.style.transition = "transform .4s var(--ease)";
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(1000px) rotateY(${x * max}deg) rotateX(${-y * max}deg)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  /* ---------- Misc ---------- */
  function initMisc() {
    $$("[data-year]").forEach((el) => { el.textContent = String(new Date().getFullYear()); });
    // Open external links safely in a new tab
    $$('a[href^="http"]').forEach((a) => {
      if (a.host === window.location.host) return;
      if (!a.target) a.target = "_blank";
      a.rel = "noopener";
    });
  }

  const boot = () => {
    [initHeader, initNav, initReveal, initCounters, initConstellations, initTabs, initFilters, initTerminals, initMarquee, initPalette, initForms, initCopy, initTilt, initMisc]
      .forEach((fn) => { try { fn(); } catch (err) { console.error(`[nsoroma] ${fn.name} failed`, err); } });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
