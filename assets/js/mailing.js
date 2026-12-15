/* Website forms use Firebase Functions; credentials never enter browser code. */
(() => {
  "use strict";
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
  const base = local ? "" : (window.NSOROMA_CONFIG?.apiBaseUrl || "").replace(/\/$/, "");
  const online = !!base || local;
  const mail = "justiceoheneamofa@gmail.com";
  const uuid = () => crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));

  async function post(path, payload, key) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const headers = { "Content-Type": "application/json" };
      if (key) headers["Idempotency-Key"] = key;
      const response = await fetch(base + path, { method: "POST", headers, body: JSON.stringify(payload), signal: controller.signal, credentials: "omit" });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(json.error || `Online submission is unavailable right now. Please email ${mail}.`);
        error.fields = json.fields || {};
        throw error;
      }
      return json;
    } catch (error) {
      if (error.name === "AbortError" || error instanceof TypeError) throw new Error(`We could not confirm the submission. Please try again, or email ${mail}.`);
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
    zone.value = Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Accra";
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
          const result = await post(form.dataset.apiForm === "enquiry" ? "/api/enquiries/" : "/api/interests/", payload, key);
          form.reset(); key = uuid(); lastPayload = null;
          let message = result.message;
          if (result.reference) message += ` Your reference is ${result.reference}.`;
          if (result.email_status === "sent") message += " A confirmation email has been sent.";
          else if (result.email_status === "queued") message += " Your email confirmation is queued for delivery.";
          show(form, message, true);
        } catch (error) {
          const notes = [];
          Object.entries(error.fields || {}).forEach(([name, messages]) => {
            const input = $(`[name="${CSS.escape(name === "message" ? "project" : name)}"]`, form);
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
    if (!action) return;
    $("#interest-form-section").hidden = true;
    panel.hidden = false;
    $("h2", panel).textContent = action === "confirm" ? "Confirm your email address" : "Remove your interest registration";
    $("p", panel).textContent = action === "confirm" ? "Confirm that you registered your interest in Nsoroma Biotech." : "Choose below to stop receiving platform and training updates from this registration.";
    const button = $("button", panel);
    button.hidden = false;
    button.disabled = false;
    button.textContent = action === "confirm" ? "Confirm my email" : "Remove my registration";
    const status = $(".form__status", panel);
    status.className = "form__status";
    status.textContent = "";
    button.onclick = async () => {
      button.disabled = true;
      try {
        const result = await post(`/api/interests/${action}/`, { token: params.get(action) });
        show(panel, result.message, true); button.hidden = true;
        history.replaceState(null, "", location.pathname);
      } catch (error) { show(panel, error.message, false); button.disabled = false; }
    };
  }
  window.addEventListener("hashchange", initEmailLink);
  initEnquiry(); initForms(); initEmailLink();
})();
