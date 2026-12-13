/* About page interactions: on-this-page scrollspy, logo anatomy highlights,
   ecosystem diagram highlights. No dependencies; progressive enhancement only. */
(() => {
  "use strict";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- On-this-page nav: highlight the section in view ---------- */
  function initPageNav() {
    const nav = document.querySelector("[data-about-nav]");
    if (!nav) return;
    const list = nav.querySelector(".about-nav__list");
    const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
    const sections = links.map((a) => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);
    let current = "";
    let ticking = false;

    const setActive = (id) => {
      if (id === current) return;
      current = id;
      links.forEach((a) => {
        const on = a.getAttribute("href") === `#${id}`;
        a.classList.toggle("is-active", on);
        if (on) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
        if (on && list && list.scrollWidth > list.clientWidth) {
          const left = a.offsetLeft - (list.clientWidth - a.offsetWidth) / 2;
          list.scrollTo({ left: Math.max(0, left), behavior: reduceMotion ? "auto" : "smooth" });
        }
      });
    };

    const update = () => {
      ticking = false;
      const line = window.innerHeight * 0.38;
      let id = "";
      for (const s of sections) if (s.getBoundingClientRect().top <= line) id = s.id;
      setActive(id);
    };
    window.addEventListener("scroll", () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* ---------- Logo anatomy: notes highlight overlays on the mark ---------- */
  function initAnatomy() {
    document.querySelectorAll("[data-anatomy]").forEach((wrap) => {
      const notes = Array.from(wrap.querySelectorAll("[data-anatomy-note]"));
      if (!notes.length) return;
      let active = parseInt(wrap.dataset.active || "1", 10);
      let locked = false;
      let hovering = false;
      let inView = false;

      const set = (n) => {
        active = parseInt(n, 10);
        wrap.dataset.active = String(active);
        notes.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.anatomyNote === String(active))));
      };

      notes.forEach((b) => {
        b.addEventListener("click", () => { locked = true; set(b.dataset.anatomyNote); });
        b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hovering = true; set(b.dataset.anatomyNote); } });
        b.addEventListener("pointerleave", () => { hovering = false; });
        b.addEventListener("focus", () => {
          let kb = true;
          try { kb = b.matches(":focus-visible"); } catch (e) { /* older browsers */ }
          if (kb) { locked = true; set(b.dataset.anatomyNote); }
        });
      });
      set(active);

      if (reduceMotion) return;
      if ("IntersectionObserver" in window) {
        new IntersectionObserver((en) => { inView = en[0].isIntersecting; }, { threshold: 0.35 }).observe(wrap);
      } else inView = true;
      setInterval(() => {
        if (locked || hovering || !inView || document.hidden) return;
        set((active % notes.length) + 1);
      }, 3600);
    });
  }

  /* ---------- Ecosystem: list rows highlight their node in the diagram ---------- */
  function initEcosystem() {
    document.querySelectorAll("[data-eco]").forEach((wrap) => {
      const items = Array.from(wrap.querySelectorAll("[data-eco-key]"));
      const set = (key) => {
        if (key) wrap.dataset.active = key;
        else delete wrap.dataset.active;
        items.forEach((i) => i.classList.toggle("is-active", i.dataset.ecoKey === key));
      };
      items.forEach((i) => {
        i.addEventListener("pointerenter", () => set(i.dataset.ecoKey));
        i.addEventListener("pointerleave", () => set(null));
        i.addEventListener("focus", () => set(i.dataset.ecoKey));
        i.addEventListener("blur", () => set(null));
      });
    });
  }

  const boot = () => {
    [initPageNav, initAnatomy, initEcosystem].forEach((fn) => {
      try { fn(); } catch (err) { console.error(`[nsoroma/about] ${fn.name} failed`, err); }
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
