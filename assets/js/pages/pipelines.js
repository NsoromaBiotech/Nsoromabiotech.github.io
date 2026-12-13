/* Pipeline & Resource Development: page-scoped behaviour.
   main.js wires the tabs (click, Left/Right/Home/End). This adds what a
   vertical "file tree" tablist needs: Up/Down keys, "Next part" buttons, and
   bringing the panel into view on small screens where it sits below the tree. */
(() => {
  "use strict";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.querySelectorAll("[data-tabs-vertical]").forEach((wrap) => {
    const tabs = Array.from(wrap.querySelectorAll('[role="tab"]'));
    if (!tabs.length) return;

    const reveal = (tab) => {
      if (window.innerWidth >= 960) return;
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      if (!panel) return;
      const r = panel.getBoundingClientRect();
      if (r.top < 80 || r.top > window.innerHeight * 0.7) {
        panel.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      }
    };

    tabs.forEach((tab, i) => {
      tab.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        const next = tabs[(i + (e.key === "ArrowDown" ? 1 : -1) + tabs.length) % tabs.length];
        next.click();
        next.focus();
      });
      tab.addEventListener("click", (e) => { if (e.isTrusted) reveal(tab); });
    });

    wrap.querySelectorAll("[data-goto]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.dataset.goto);
        if (!target) return;
        target.click();
        const panel = document.getElementById(target.getAttribute("aria-controls"));
        if (panel) {
          panel.focus({ preventScroll: true });
          const r = panel.getBoundingClientRect();
          if (r.top < 80) panel.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
        }
      });
    });
  });
})();
