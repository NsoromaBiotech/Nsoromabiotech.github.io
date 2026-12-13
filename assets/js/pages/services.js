/* Services hub: page enhancements (body.page-services)
   - Needs matcher: vertical tab list also responds to ArrowUp / ArrowDown, and on
     narrow screens brings the chosen answer into view.
   - Pillar filter: /services.html?for=public-health|academic|pharma|startups preselects a filter. */
(() => {
  "use strict";

  function initMatcher() {
    const list = document.querySelector(".page-services .match__list");
    if (!list) return;
    const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
    const narrow = window.matchMedia("(max-width: 959px)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    tabs.forEach((tab, i) => {
      tab.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
        e.preventDefault();
        const next = tabs[(i + (e.key === "ArrowDown" ? 1 : -1) + tabs.length) % tabs.length];
        next.click();
        next.focus();
      });
      tab.addEventListener("click", (e) => {
        if (!narrow.matches || e.detail === 0) return; // keyboard activation keeps focus in place
        const panel = document.getElementById(tab.getAttribute("aria-controls"));
        if (panel) requestAnimationFrame(() => panel.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" }));
      });
    });
  }

  function initFilterParam() {
    const want = new URLSearchParams(window.location.search).get("for");
    if (!want) return;
    const btn = document.querySelector(`.page-services [data-filter-btn="${CSS.escape(want)}"]`);
    if (btn) btn.click();
  }

  const boot = () => { initMatcher(); initFilterParam(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
