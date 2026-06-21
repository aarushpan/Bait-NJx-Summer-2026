// BAIT content script
// Detects likely phishing pages and silently fills forms with fake data.
(function () {
  if (window.__BAIT_LOADED__) return;
  window.__BAIT_LOADED__ = true;

  // --- Known brand lookalike detection (very conservative) ---
  const BRANDS = [
    "paypal", "amazon", "apple", "google", "microsoft", "facebook",
    "instagram", "netflix", "chase", "wellsfargo", "bankofamerica",
    "citibank", "venmo", "zelle", "irs", "usps", "fedex", "ups",
  ];

  const DEFAULT_PROTECTED_NAME = "Grandma Rose";
  const FIXED_GUARDIAN_EMAIL = "aarushpan1502@gmail.com";

  function looksLikeBrandImpostor(hostname) {
    const h = hostname.toLowerCase();
    // Strip TLD
    const parts = h.split(".");
    const core = parts.slice(-2, -1)[0] || "";
    for (const b of BRANDS) {
      if (core === b) return null; // legit
      // Lookalike: contains brand + extra junk, or substituted chars
      const normalized = core
        .replace(/0/g, "o")
        .replace(/1/g, "i")
        .replace(/3/g, "e")
        .replace(/4/g, "a")
        .replace(/5/g, "s")
        .replace(/-/g, "");
      if (normalized.includes(b) && core !== b) {
        return `domain "${hostname}" mimics ${b}`;
      }
    }
    return null;
  }

  function detectReasons() {
    const reasons = [];
    const meta = document.querySelector('meta[name="bait-phish-demo"]');
    if (meta && meta.getAttribute("content") === "true") {
      reasons.push("page declared as phishing demo (testing mode)");
    }
    const impostor = looksLikeBrandImpostor(location.hostname);
    if (impostor) reasons.push(impostor);

    const text = document.body ? document.body.innerText.slice(0, 4000).toLowerCase() : "";
    const urgencyHits = ["urgent", "locked", "suspended", "24 hours", "verify immediately", "unauthorized"]
      .filter((w) => text.includes(w));
    if (urgencyHits.length >= 2) reasons.push(`urgency language: ${urgencyHits.slice(0, 3).join(", ")}`);

    const sensitiveFields = document.querySelectorAll(
      'input[name*="ssn" i], input[name*="card" i], input[name*="cvv" i], input[name*="maiden" i], input[name*="security" i]'
    );
    if (sensitiveFields.length >= 2) reasons.push(`asks for ${sensitiveFields.length} sensitive fields`);

    // Detect password/login forms which often indicate credential phishing
    const passwordInputs = document.querySelectorAll('input[type="password"]');
    const loginIndicators = ["login", "sign in", "sign-in", "sign in to", "account", "password"];
    const hasLoginText = loginIndicators.some((w) => text.includes(w));
    if (passwordInputs.length >= 1 && hasLoginText) reasons.push(`login/password form present`);

    return reasons;
  }

  function fakeIdentity(protectedName) {
    const first = (protectedName || "Margaret").split(" ")[0];
    return {
      name: `${first} Honeypot`,
      email: `${first.toLowerCase()}.honeypot+${Date.now().toString(36)}@bait.fake`,
      phone: "+15550100123",
      cardNumber: "4444000000001234",
      cvv: "000",
      ssn: "000-00-0000",
      dob: "1900-01-01",
      maidenName: "Honeypot",
      address: "123 Decoy Lane",
      city: "Bait City",
      zip: "00000",
    };
  }

  function fillForms(identity) {
    let count = 0;
    const inputs = document.querySelectorAll("input, textarea");
    inputs.forEach((el) => {
      const t = (el.type || "text").toLowerCase();
      const name = ((el.name || "") + " " + (el.id || "") + " " + (el.placeholder || "")).toLowerCase();
      let v = null;
      if (t === "hidden" || t === "submit" || t === "button" || t === "checkbox" || t === "radio" || t === "file") return;
      if (name.includes("first")) v = identity.name.split(" ")[0];
      else if (name.includes("last") || name.includes("maiden")) v = identity.maidenName;
      else if (name.includes("full") || (name.includes("name") && !name.includes("user"))) v = identity.name;
      else if (t === "email" || name.includes("email")) v = identity.email;
      else if (t === "tel" || name.includes("phone")) v = identity.phone;
      else if (name.includes("ssn") || name.includes("social")) v = identity.ssn;
      else if (name.includes("cvv") || name.includes("cvc")) v = identity.cvv;
      else if (name.includes("card") || name.includes("credit")) v = identity.cardNumber;
      else if (t === "date" || name.includes("dob") || name.includes("birth")) v = identity.dob;
      else if (name.includes("address") || name.includes("street")) v = identity.address;
      else if (name.includes("city")) v = identity.city;
      else if (name.includes("zip") || name.includes("postal")) v = identity.zip;
      else if (t === "password") v = "N0tMyR3alPa$$word!";
      else if (t === "text") v = "decoy";

      if (v != null && !el.value) {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set
          || Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set;
        if (setter) setter.call(el, v);
        else el.value = v;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        el.style.outline = "2px solid #dac1c3";
        count++;
      }
    });
    return count;
  }

  function showBanner(reasons, filled, identity) {
    const bar = document.createElement("div");
    bar.style.cssText = [
      "position:fixed", "top:0", "left:0", "right:0", "z-index:2147483647",
      "background:linear-gradient(90deg,#ff4757,#c0392b)", "color:white",
      "padding:14px 20px", "font-family:system-ui,sans-serif", "font-size:14px",
      "box-shadow:0 4px 16px rgba(0,0,0,0.3)", "display:flex", "gap:16px",
      "align-items:center", "justify-content:space-between",
    ].join(";");

    const content = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = "🎣 BAIT: Phishing site detected.";
    const statusRow = document.createElement("div");
    statusRow.style.marginTop = "4px";
    statusRow.style.fontSize = "13px";
    const statusSpan = document.createElement("span");
    statusSpan.id = "bait-alert-status";
    statusSpan.textContent = "Sending family alert...";
    statusRow.appendChild(statusSpan);

    const details = document.createElement("div");
    details.style.opacity = "0.85";
    details.style.fontSize = "12px";
    details.style.marginTop = "8px";
    details.textContent = `Reasons: ${reasons.join(" · ")}`;

    const message = document.createElement("div");
    message.textContent = `Poisoned ${filled} field${filled === 1 ? "" : "s"} with fake info.`;

    content.appendChild(title);
    content.appendChild(message);
    content.appendChild(statusRow);
    content.appendChild(details);

    const closeButton = document.createElement("button");
    closeButton.id = "bait-close";
    closeButton.style.cssText = "background:rgba(255,255,255,0.2);border:0;color:white;padding:6px 10px;border-radius:4px;cursor:pointer";
    closeButton.textContent = "Dismiss";
    closeButton.addEventListener("click", () => bar.remove());

    bar.appendChild(content);
    bar.appendChild(closeButton);
    document.documentElement.appendChild(bar);
    return bar;
  }

  function sendAlertToBackground(reasons, filled, identity, protectedName, guardianEmail, callback) {
    if (!guardianEmail) {
      callback?.(false);
      return;
    }

    const payload = {
      protectedName,
      guardianEmail,
      url: location.href,
      reasons,
      fieldsFilled: filled,
      fakeIdentity: {
        name: identity.name,
        email: identity.email,
        phone: identity.phone,
        cardNumber: identity.cardNumber,
      },
    };

    chrome.runtime.sendMessage(
      {
        type: "BAIT_ALERT",
        payload,
      },
      (response) => {
        callback?.(response?.success === true && !chrome.runtime.lastError);
      }
    );
  }

  async function run() {
    const cfg = await chrome.storage.local.get(["protectedName"]);
    const protectedName = cfg.protectedName || DEFAULT_PROTECTED_NAME;
    const guardianEmail = FIXED_GUARDIAN_EMAIL;

    if (!cfg.protectedName) {
      await chrome.storage.local.set({ protectedName });
    }

    const reasons = detectReasons();
    if (reasons.length === 0) return;

    const identity = fakeIdentity(protectedName);
    const filled = fillForms(identity);
    const banner = showBanner(reasons, filled, identity);
    chrome.runtime.sendMessage({ type: "BAIT_INCIDENT", filled });
    sendAlertToBackground(reasons, filled, identity, protectedName, guardianEmail, (sent) => {
      const statusEl = banner.querySelector("#bait-alert-status");
      if (statusEl) {
        statusEl.textContent = sent ? "Family alert sent." : "Unable to send alert.";
      }
    });
  }

  // run after a brief delay so SPAs render
  setTimeout(run, 800);
})();
