/* Website forms use Firebase Spark Authentication and Firestore. */
(() => {
  "use strict";
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const online = window.NSOROMA_CONFIG?.backend === "firebase-spark" && !!window.NSOROMA_CONFIG?.firebase?.appId;
  const version = new URL(document.currentScript.src).search;
  const mail = "justiceoheneamofa@gmail.com";
  const uuid = () => crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));

  async function post(form, payload, key) {
    if (payload._gotcha) return { message: "Thank you. Your submission has been received." };
    let timer;
    try {
      const saving = import("./firebase-spark.js" + version).then(client => client.submit(form, payload, key));
      return await Promise.race([saving, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`We could not confirm the submission. Please retry, or email ${mail}.`)), 45000); })]);
    } catch (error) {
      if (error instanceof TypeError) throw new Error(`Online submission is unavailable. Please retry, or email ${mail}.`);
      throw error;
    } finally { clearTimeout(timer); }
  }

  function show(form, text, ok) {
    const status = $(".form__status", form);
    status.className = "form__status is-visible " + (ok ? "form__status--ok" : "form__status--err");
    status.setAttribute("role", ok ? "status" : "alert");
    status.textContent = text;
  }

  function initEnquiry() {
    const form = $("#project-form");
    if (!form) return;
    const kind = $('[name="kind"]', form);
    const meeting = $("#meeting-fields", form);
    const params = new URLSearchParams(location.search);
    if (["quote", "chat", "meeting", "general"].includes(params.get("request"))) kind.value = params.get("request");
    const zone = $('[name="timezone"]', form);
    zone.defaultValue = zone.value = Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Accra";
    function toggle() {
      const asksForTime = ["meeting", "chat"].includes(kind.value);
      meeting.hidden = !asksForTime;
      $$('[name="preferred_date"], [name="preferred_time"]', form).forEach(input => {
        input.required = kind.value === "meeting";
        input.disabled = !asksForTime;
      });
    }
    kind.addEventListener("change", toggle);
    form.addEventListener("reset", () => requestAnimationFrame(toggle));
    toggle();
    try {
      const draft = sessionStorage.getItem("nsoroma-enquiry-draft");
      if (draft) { $('[name="project"]', form).value = draft; sessionStorage.removeItem("nsoroma-enquiry-draft"); }
    } catch (_) { /* The form also works when browser storage is disabled. */ }
  }

  document.addEventListener("click", event => {
    const anchor = event.target.closest("a[data-enquiry-draft]");
    if (!anchor) return;
    try { sessionStorage.setItem("nsoroma-enquiry-draft", anchor.dataset.enquiryDraft); } catch (_) { /* Optional prefill. */ }
  });

  function initForms() {
    $$("form[data-api-form]").forEach(form => {
      if (!online) {
        if (form.dataset.apiForm === "interest") {
          $('[type="submit"]', form).disabled = true;
          show(form, `Online registration is not available yet. Please email ${mail} to register your interest.`, false);
        } else {
          $('[type="submit"]', form).textContent = "Prepare enquiry email";
          $(".form__note", form).textContent = "Your email app will open with your request ready to review and send. You can also download the brief.";
        }
      }
      if (form.dataset.apiForm === "interest") {
        const topics = (new URLSearchParams(location.search).get("topic") || "").split(",");
        $$('[name="interests"]', form).forEach(input => { input.checked = topics.includes(input.value); });
      }
      let key = uuid(), lastPayload = null;
      form.addEventListener("submit", async event => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        $$('[aria-invalid="true"]', form).forEach(input => input.removeAttribute("aria-invalid"));
        const data = new FormData(form);
        const payload = Object.fromEntries(data.entries());
        payload.consent = !!$('[name="_consent"]', form)?.checked;
        payload.interests = $$('[name="interests"]:checked', form).map(input => input.dataset.topic || input.value);
        delete payload._consent;
        if (form.dataset.apiForm === "enquiry") { payload.message = payload.project; delete payload.project; }
        if (!online && form.dataset.apiForm === "enquiry") {
          const subject = "Nsoroma Biotech enquiry — " + (payload.organisation || payload.name);
          const body = Object.entries(payload).filter(([name]) => name !== "_gotcha" && name !== "consent").map(([name, value]) => `${name}: ${Array.isArray(value) ? value.join(", ") : value}`).join("\n\n");
          location.href = `mailto:${mail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
          show(form, "Your email app should open with your request ready. Review it and press Send there.", true);
          return;
        }
        if (!online) return;
        const serialized = JSON.stringify(payload);
        if (lastPayload && lastPayload !== serialized) key = uuid();
        lastPayload = serialized;
        const button = $('[type="submit"]', form);
        const label = button.textContent;
        button.disabled = true; button.textContent = "Sending…";
        try {
          const result = await post(form.dataset.apiForm === "enquiry" ? "enquiries" : "interests", payload, key);
          form.reset(); key = uuid(); lastPayload = null;
          let message = result.message;
          if (result.reference) message += ` Your reference is ${result.reference}.`;
          show(form, message, true);
        } catch (error) {
          const notes = [];
          Object.entries(error.fields || {}).forEach(([name, messages]) => {
            const field = name === "message" ? "project" : name === "consent" ? "_consent" : name;
            const input = $(`[name="${CSS.escape(field)}"]`, form);
            if (input) input.setAttribute("aria-invalid", "true");
            notes.push(...messages);
          });
          show(form, [error.message, ...notes].join(" "), false);
        } finally { button.disabled = false; button.textContent = label; }
      });
    });
  }

  function initEmailLink() {
    const panel = $("#registration-link");
    if (!panel) return;
    const params = new URLSearchParams(location.hash.slice(1));
    const action = params.has("confirm") ? "confirm" : params.has("unsubscribe") ? "unsubscribe" : null;
    $("#interest-form-section").hidden = !!action;
    panel.hidden = !action;
  }
  window.addEventListener("hashchange", initEmailLink);
  initEnquiry(); initForms(); initEmailLink();
})();
