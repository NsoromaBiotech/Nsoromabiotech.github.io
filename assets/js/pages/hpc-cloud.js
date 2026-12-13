/* HPC & Cloud page: interactive cluster architecture + rough sizing estimator.
   No dependencies; progressive enhancement over static HTML. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- Reference architecture diagram ---------- */
  function initArchitecture() {
    const wrap = $("[data-hc-arch]");
    if (!wrap) return;
    const svg = $(".hc-svg", wrap);
    const nodes = $$(".hc-node", svg);
    const links = $$(".hc-link", svg);
    const infos = $$(".hc-info", wrap);
    if (!nodes.length || !infos.length) return;

    // Animated "packets" travelling along the data links
    const pulses = document.createElementNS("http://www.w3.org/2000/svg", "g");
    pulses.setAttribute("aria-hidden", "true");
    links.forEach((l, i) => {
      if (l.classList.contains("hc-link--metrics") || l.classList.contains("hc-link--power")) return;
      const p = l.cloneNode(false);
      p.setAttribute("class", "hc-pulse" + (l.classList.contains("hc-link--burst") ? " hc-link--burst" : ""));
      p.style.animationDelay = `${(-i * 0.37).toFixed(2)}s`;
      pulses.appendChild(p);
    });
    $(".hc-links", svg).after(pulses);

    // Components that light up together (beyond direct links)
    const HARDWARE = ["login", "slurm", "cpu", "gpu", "storage", "backup", "monitor"];
    const EXTRA = {
      monitor: ["login", "slurm", "cpu", "gpu", "storage", "backup", "power"],
      power: HARDWARE,
    };

    const select = (id) => {
      const related = new Set(EXTRA[id] || []);
      links.forEach((l) => {
        const ends = (l.dataset.nodes || "").split(/\s+/);
        const lit = ends.includes(id);
        l.classList.toggle("is-lit", lit);
        if (lit) ends.forEach((e) => e !== id && related.add(e));
      });
      nodes.forEach((n) => {
        const on = n.dataset.node === id;
        n.classList.toggle("is-active", on);
        n.classList.toggle("is-related", !on && related.has(n.dataset.node));
        n.setAttribute("aria-pressed", String(on));
      });
      svg.classList.add("has-active");
      svg.classList.toggle("is-powered", id === "power");
      infos.forEach((a) => { a.hidden = a.dataset.for !== id; });
    };

    nodes.forEach((n) => {
      const id = n.dataset.node;
      n.addEventListener("mouseenter", () => select(id));
      n.addEventListener("focus", () => select(id));
      n.addEventListener("click", () => select(id));
      n.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(id); }
      });
    });

    select("slurm");
  }

  /* ---------- Rough sizing estimator (indicative rule of thumb, not a quote) ---------- */
  // Per-sample assumptions: core-hours, largest single job (GB RAM), raw + kept results (GB)
  const PROFILES = {
    bacterial: { name: ["bacterial isolate", "bacterial isolates"], coreH: 10, peak: 16, raw: 0.6, kept: 0.6 },
    amplicon: { name: ["viral genome", "viral genomes"], coreH: 0.75, peak: 8, raw: 0.15, kept: 0.05 },
    meta: { name: ["metagenome", "metagenomes"], coreH: 40, peak: 128, raw: 4, kept: 4 },
    rnaseq: { name: ["RNA-seq sample", "RNA-seq samples"], coreH: 12, peak: 48, raw: 3, kept: 3 },
    human: { name: ["human genome", "human genomes"], coreH: 250, peak: 64, raw: 60, kept: 25 },
  };
  const CORE_STEPS = [16, 32, 48, 64, 96, 128, 192, 256, 320, 384, 512, 640, 768, 1024, 1536, 2048];
  const RAM_STEPS = [64, 128, 192, 256, 384, 512, 768, 1024, 1536, 2048, 3072, 4096, 6144, 8192];
  const NODE_RAM_STEPS = [64, 128, 192, 256, 384, 512];
  const up = (v, steps) => steps.find((s) => s >= v) || null;
  const fmtTB = (tb) => (tb < 10 ? String(Math.round(tb * 10) / 10) : Math.round(tb).toLocaleString("en-GB"));
  const fmtGB = (gb) => (gb >= 1024 ? `${(gb / 1024).toLocaleString("en-GB", { maximumFractionDigits: 1 })} TB` : `${gb} GB`);

  function initSizer() {
    const root = $("[data-hc-sizer]");
    if (!root) return;
    const range = $("#hc-samples", root);
    const num = $("[data-hc-samples-num]", root);
    const years = $("#hc-years", root);
    const gpu = $("#hc-gpu", root);
    const out = (k) => $(`[data-out="${k}"]`, root);
    const min = parseInt(range.min, 10), max = parseInt(range.max, 10);

    const setText = (k, txt) => {
      const el = out(k);
      if (!el || el.textContent === txt) return;
      el.textContent = txt;
      const tile = el.closest(".hc-tile");
      if (tile) { tile.classList.remove("is-bump"); void tile.offsetWidth; tile.classList.add("is-bump"); }
    };

    const compute = () => {
      const n = Math.min(max, Math.max(min, parseInt(range.value, 10) || min));
      const type = ($('input[name="dtype"]:checked', root) || {}).value || "bacterial";
      const p = PROFILES[type];
      const yrs = parseInt(years.value, 10) || 3;
      range.style.setProperty("--fill", `${((n - min) / (max - min)) * 100}%`);

      // Cores: a week's batch in ~2 days (48 h) at 75% efficiency, +25% headroom
      const weeklyCoreH = n * p.coreH;
      const rawCores = (weeklyCoreH / (48 * 0.75)) * 1.25;
      const cores = up(Math.max(16, rawCores), CORE_STEPS);

      if (!cores) {
        setText("cores", "2,000+");
        setText("cores-sub", "beyond a rule of thumb: let's talk");
      } else {
        setText("cores", `≈ ${cores.toLocaleString("en-GB")}`);
        setText("cores-sub", `to analyse a week's ${n} ${p.name[n === 1 ? 0 : 1]} in about two days`);
      }

      // Memory: ~4 GB per core, never less than twice the largest job
      const c = cores || 2048;
      const ram = up(Math.max(c * 4, p.peak * 2), RAM_STEPS) || 8192;
      const nodeRam = up(Math.max(64, p.peak * 1.5), NODE_RAM_STEPS) || 512;
      setText("ram", `≈ ${fmtGB(ram)}`);
      setText("ram-sub", `with at least one node of ${nodeRam} GB or more`);

      // Storage: raw + kept results, retained for N years, +30% headroom
      const perYearTB = (n * 52 * (p.raw + p.kept)) / 1000;
      const usableTB = Math.max(2, perYearTB * yrs * 1.3);
      setText("storage", `≈ ${fmtTB(usableTB)} TB`);
      setText("storage-sub", `≈ ${fmtTB(perYearTB)} TB of new data a year, kept ${yrs} year${yrs > 1 ? "s" : ""}, plus 30% headroom`);

      // GPU
      if (gpu.checked) {
        setText("gpu", "1–2 GPUs");
        setText("gpu-sub", "data-centre cards with 24 GB+ memory each; exact choice depends on the workload");
      } else if (type === "human" && n >= 10) {
        setText("gpu", "Worth costing");
        setText("gpu-sub", "GPU-accelerated aligners and callers can replace much of this CPU time");
      } else {
        setText("gpu", "Not required");
        setText("gpu-sub", "for this workload as described");
      }

      // Overall shape
      const nodes64 = Math.ceil(c / 64);
      let shape;
      if (!cores) shape = "a national-scale system. A rule of thumb is not enough here, so let's talk it through.";
      else if (cores <= 64) shape = "one well-specified server with a separate backup target.";
      else if (nodes64 <= 4) shape = `a small cluster: a head node, about ${nodes64} compute nodes of 64 cores and shared NFS storage.`;
      else shape = `a departmental cluster: about ${nodes64} compute nodes of 64 cores, a dedicated scheduler node${usableTB > 300 ? " and a parallel filesystem such as BeeGFS" : " and well-planned shared storage"}.`;
      if (gpu.checked && cores) shape = shape.replace(/\.$/, ", plus a GPU node.");
      const shapeEl = out("shape");
      if (shapeEl) shapeEl.innerHTML = `<strong>Likely shape:</strong> ${shape}`;
    };

    range.addEventListener("input", () => { num.value = range.value; compute(); });
    num.addEventListener("input", () => {
      const v = parseInt(num.value, 10);
      if (Number.isFinite(v) && v >= min && v <= max) { range.value = String(v); compute(); }
    });
    num.addEventListener("change", () => {
      const v = Math.min(max, Math.max(min, parseInt(num.value, 10) || min));
      num.value = String(v); range.value = String(v); compute();
    });
    root.addEventListener("change", (e) => { if (e.target !== num) compute(); });
    compute();
  }

  const boot = () => {
    [initArchitecture, initSizer].forEach((fn) => { try { fn(); } catch (err) { console.error(`[hpc-cloud] ${fn.name} failed`, err); } });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
