(() => {
  "use strict";
  const form = document.getElementById("mm");
  if (!form) return;
  const keys = ["people", "lab", "pipelines", "compute", "governance"];
  const names = ["People & skills", "Lab & sequencing", "Pipelines & analysis", "Compute & data", "Governance & funding"];
  const stages = ["Starting", "Developing", "Established", "Leading"];
  const guidance = ["Build shared analytical skills and a mentoring plan.", "Standardise sample flow and quality checkpoints.", "Version the workflow, environment and reference data.", "Review shared storage, scheduling and backup recovery.", "Agree operational ownership, recurrent costs and data access."];
  const points = values => values.map((v, i) => {
    const a = (-90 + i * 72) * Math.PI / 180;
    return `${220 + Math.cos(a) * 120 * v / 4},${170 + Math.sin(a) * 120 * v / 4}`;
  }).join(" ");
  function update() {
    const data = new FormData(form);
    const values = keys.map(k => Number(data.get(k)) || 0);
    const count = values.filter(Boolean).length;
    document.getElementById("mm-poly").setAttribute("points", points(values));
    document.getElementById("mm-next").setAttribute("points", points(values.map(v => v ? Math.min(4, v + 1) : 0)));
    const summary = document.getElementById("mm-summary");
    summary.textContent = count ? `${count} of 5 dimensions selected. ${count === 5 ? "Your profile is ready to discuss." : "Complete the remaining rows to build a full profile."}` : "Choose a stage in each row to plot your profile.";
    const help = document.getElementById("mm-help");
    if (count) {
      help.replaceChildren();
      const h = document.createElement("h3"); h.className = "mm__title"; h.textContent = "Where to focus next"; help.append(h);
      values.forEach((v, i) => {
        if (!v) return;
        const p = document.createElement("p"); p.textContent = `${names[i]} · ${stages[v - 1]}: ${v < 4 ? guidance[i] : "Review consistency, resilience and knowledge transfer across teams."}`; help.append(p);
      });
    } else { help.innerHTML = '<h3 class="mm__title">Plot your organisation in five clicks.</h3><p>Choose a description in each row to map your current capacity and see a practical next step.</p><p class="small">Your answers stay in this page unless you choose to email them.</p>'; }
    const body = values.map((v, i) => `${names[i]}: ${v ? stages[v - 1] : "Not selected"}`).join("\n");
    document.getElementById("mm-email").href = "/contact.html?topic=strategic-consulting&request=chat#project-form";
    document.getElementById("mm-email").dataset.enquiryDraft = "Genomics capacity profile\n\n" + body;
  }
  form.addEventListener("change", update);
  form.addEventListener("reset", () => requestAnimationFrame(update));
  update();
})();
