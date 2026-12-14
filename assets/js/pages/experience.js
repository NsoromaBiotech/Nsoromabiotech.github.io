/* Interactions use only public, illustrative data and the visitor's current form. */
(() => {
  "use strict";
  const $ = (s, scope = document) => scope.querySelector(s);
  const $$ = (s, scope = document) => Array.from(scope.querySelectorAll(s));
  const email = "justiceoheneamofa@gmail.com";
  const downloadText = (name, text) => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  function initContact() {
    const form = $("#project-form");
    if (!form) return;
    const topics = (new URLSearchParams(location.search).get("topic") || "").split(",");
    $$("[data-topic]", form).forEach(input => { input.checked = topics.includes(input.dataset.topic); });
    $("[data-download-brief]", form).addEventListener("click", () => {
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const text = ["NSOROMA BIOTECH — PROJECT BRIEF", "", ...["kind", "name", "email", "organisation", "interests", "timeline", "engagement", "preferred_date", "preferred_time", "timezone", "project"].map(key => `${key[0].toUpperCase() + key.slice(1)}: ${data.getAll(key).join(", ")}`), "", `Send this brief to ${email}.`].join("\n");
      downloadText("nsoroma-project-brief.txt", text);
      const status = $(".form__status", form);
      status.textContent = "Your brief has been prepared for download. Attach it to an email whenever you are ready.";
      status.className = "form__status is-visible form__status--ok";
    });
  }

  function initInventory() {
    const input = $("[data-inventory-search]");
    if (!input) return;
    input.addEventListener("input", () => {
      let count = 0;
      $$("[data-inventory-row]").forEach(row => {
        row.hidden = !row.textContent.toLowerCase().includes(input.value.trim().toLowerCase());
        if (!row.hidden) count++;
      });
      $("[data-inventory-empty]").hidden = count !== 0;
      $("[data-inventory-count]").textContent = `${count} ${count === 1 ? "item" : "items"} shown`;
    });
  }

  function initSimulation() {
    const button = $("[data-simulate-run]");
    if (!button) return;
    const steps = $$("[data-run-step]");
    const status = $("[data-run-status]");
    const report = $("[data-demo-report]");
    button.addEventListener("click", async () => {
      button.disabled = true;
      button.textContent = "Simulating…";
      if (report) report.hidden = true;
      steps.forEach(step => { step.className = ""; $("span", step).textContent = "Waiting"; });
      status.textContent = "A local demonstration is running. No scientific analysis is performed.";
      for (const step of steps) {
        step.classList.add("is-running"); $("span", step).textContent = "Running";
        await new Promise(resolve => setTimeout(resolve, 650));
        step.classList.replace("is-running", "is-complete"); $("span", step).textContent = "Complete";
      }
      status.textContent = "Preview complete. A proposed production workflow would retain versions, quality checks and provenance with its report.";
      button.disabled = false; button.textContent = "Run the preview again";
      if (report) report.hidden = false;
    });
    const download = $("[data-download-demo-report]");
    if (download) download.addEventListener("click", () => {
      const record = {
        platform: "GenoFlow by Nsoroma Biotech",
        purpose: "Synthetic interface demonstration only",
        workflow: "concept-preview-v0.1",
        environment: "browser demonstration",
        scientific_analysis_performed: false,
        samples: ["DEMO-001", "DEMO-002", "DEMO-003", "DEMO-004"],
        proposed_stages: steps.map(step => step.childNodes[0].textContent.trim())
      };
      downloadText("genoflow-synthetic-run-record.json", JSON.stringify(record, null, 2));
    });
  }

  function initGlossary() {
    const input = $("[data-glossary-search]");
    if (!input) return;
    input.addEventListener("input", () => {
      let count = 0;
      $$("[data-glossary-entry]").forEach(entry => {
        entry.hidden = !entry.textContent.toLowerCase().includes(input.value.toLowerCase().trim());
        if (!entry.hidden) count++;
      });
      $("[data-glossary-count]").textContent = `${count} ${count === 1 ? "term" : "terms"} shown`;
      $("[data-glossary-empty]").hidden = count !== 0;
    });
  }

  function initReadiness() {
    const form = $("#readiness-form");
    if (!form) return;
    const dimensions = [
      ["people", "People & skills", "Cross-train a second analyst, record core tasks and agree who owns ongoing mentoring.", "Keep cross-training active and review whether the skills cover the next stage of the programme.", "/services/training-support.html"],
      ["lab", "Sample & laboratory flow", "Map sample handoffs and agree stable identifiers, quality checkpoints and documented procedures.", "Review consistency across batches and how exceptions are documented.", "/services/strategic-consulting.html"],
      ["pipelines", "Analysis & reproducibility", "Prioritise a versioned workflow, pinned environments, reference data and a small test dataset.", "Review workflow testing, release ownership and the clarity of the analytical handover.", "/services/pipelines.html"],
      ["compute", "Compute & data", "Measure representative jobs and review access, shared storage, scheduling and tested backups.", "Check capacity growth and rehearse recovery before expanding infrastructure.", "/services/hpc-cloud.html"],
      ["governance", "Governance & sustainability", "Name the operational owners and map recurrent funding, data access and review responsibilities.", "Revisit the roadmap, recurrent costs and decision-making roles with the whole programme.", "/services/strategic-consulting.html"]
    ];
    const stages = ["Starting", "Developing", "Established", "Leading"];
    const polygon = $("#readiness-polygon");
    const result = $("#assessment-recommendations");
    let report = "";
    const values = () => dimensions.map(([key]) => Number(new FormData(form).get(key)) || 0);
    function draw() {
      const vals = values();
      polygon.setAttribute("points", vals.map((value, i) => {
        const angle = (-90 + i * 72) * Math.PI / 180;
        return `${160 + Math.cos(angle) * 125 * value / 4},${155 + Math.sin(angle) * 125 * value / 4}`;
      }).join(" "));
      const answered = vals.filter(Boolean).length;
      $("#assessment-progress").textContent = `${answered} of 5 areas answered${answered === 5 ? ". Your profile is ready to review." : "."}`;
    }
    function review(scroll = false) {
      const vals = values();
      if (vals.some(value => !value)) return;
      $("#result-title").textContent = "Your next priorities, in view.";
      const ranked = dimensions.map((d, i) => ({ d, value: vals[i] })).sort((a, b) => a.value - b.value);
      result.replaceChildren();
      ranked.forEach(({ d, value }, i) => {
        const div = document.createElement("div");
        const h3 = document.createElement("h3"); h3.textContent = `${d[1]} · ${stages[value - 1]}`;
        const p = document.createElement("p"); p.textContent = value < 3 ? d[2] : d[3];
        div.append(h3, p);
        if (i < 2) { const a = document.createElement("a"); a.href = d[4]; a.textContent = "Explore relevant support"; div.append(a); }
        result.append(div);
      });
      report = ["NSOROMA BIOTECH — LAB CAPACITY PROFILE", "", ...dimensions.map((d, i) => `${d[1]}: ${stages[vals[i] - 1]}\nSuggested next step: ${vals[i] < 3 ? d[2] : d[3]}`), "", "Informal self-assessment for planning; not an audit or certification.", `Discuss this profile: ${email}`].join("\n\n");
      $("#assessment-actions").hidden = false;
      $("#assessment-email").href = "/contact.html?request=chat#project-form";
      $("#assessment-email").dataset.enquiryDraft = report;
      if (scroll && matchMedia("(max-width: 1000px)").matches) $("#assessment-result").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    }
    form.addEventListener("change", () => { draw(); if (report) review(); });
    form.addEventListener("submit", event => { event.preventDefault(); if (form.reportValidity()) { draw(); review(true); } });
    form.addEventListener("reset", () => {
      report = ""; result.replaceChildren(); $("#assessment-actions").hidden = true;
      $("#result-title").textContent = "Clarity starts with an honest picture.";
      requestAnimationFrame(draw);
    });
    $("[data-download-profile]").addEventListener("click", () => { if (report) downloadText("nsoroma-lab-capacity-profile.txt", report); });
    draw();
  }
  [initContact, initInventory, initSimulation, initGlossary, initReadiness].forEach(fn => fn());
})();
