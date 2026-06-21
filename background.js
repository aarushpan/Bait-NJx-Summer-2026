
chrome.runtime.onInstalled.addListener(async () => {
  const cur = await chrome.storage.local.get(["counters"]);
  if (!cur.counters) {
    await chrome.storage.local.set({
      counters: { incidents: 0, fieldsPoisoned: 0, minutesWasted: 0 },
    });
  }
});

const EMAILJS_SERVICE = "service_8dvsedj";
const EMAILJS_TEMPLATE = "template_6dg5389";
const EMAILJS_USER = "SXxcjULAR7DURcvF1";
const EMAILJS_ACCESS = "os_MgloSdbt7NaAJjUGFo";

async function sendEmail(payload) {
  try {
    const resp = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: EMAILJS_SERVICE,
        template_id: EMAILJS_TEMPLATE,
        user_id: EMAILJS_USER,
        accessToken: EMAILJS_ACCESS,
        template_params: {
          guardian_email: payload.guardianEmail,
          to_email: payload.guardianEmail,
          recipient_email: payload.guardianEmail,
          email_to: payload.guardianEmail,
          recipient: payload.guardianEmail,
          to: payload.guardianEmail,
          email: payload.guardianEmail,
          user_email: payload.guardianEmail,
          receiver_email: payload.guardianEmail,
          recipient_address: payload.guardianEmail,
          toEmail: payload.guardianEmail,
          recipientEmail: payload.guardianEmail,
          protected_name: payload.protectedName,
          page_url: payload.url || "test",
          reasons: payload.reasons || "Automatic phishing alert",
          fields_filled: payload.fieldsFilled || "0",
          fake_name: payload.fakeIdentity?.name || "N/A",
          fake_email: payload.fakeIdentity?.email || "N/A",
          fake_phone: payload.fakeIdentity?.phone || "N/A",
          fake_card: payload.fakeIdentity?.cardNumber || "N/A",
          alert_message: payload.alertMessage ||
            "The person you are protecting was targeted by a phishing attempt and has been successfully protected by BAIT.",
        },
      }),
    });

    const text = await resp.text().catch(() => "(unable to read body)");
    if (resp.ok) {
      return { success: true, via: "emailjs", status: resp.status, body: text };
    }

    return {
      success: false,
      status: resp.status,
      error: text || `EmailJS returned status ${resp.status}`,
    };
  } catch (err) {
    return { success: false, error: err?.message || String(err) };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === "PING") {
    console.log("background received PING");
    sendResponse({ pong: true });
    return true;
  }

  if (msg && msg.type === "BAIT_ALERT") {
    const payload = msg.payload || {};
    const effectivePayload = {
      protectedName: payload.protectedName || "Avighna Sharma",
      guardianEmail: "aarushpan1502@gmail.com",
      url: payload.url || "test",
      reasons: payload.reasons || "Automatic phishing alert",
      fieldsFilled: payload.fieldsFilled || 0,
      fakeIdentity: payload.fakeIdentity || {},
      alertMessage:
        payload.alertMessage ||
        "The person you are protecting was targeted by a phishing attempt and has been successfully protected by BAIT.",
    };

    (async () => {
      try {
        const result = await sendEmail(effectivePayload);
        console.log("BAIT_ALERT response:", result);
        sendResponse(result);
      } catch (err) {
        console.error("BAIT_ALERT error:", err);
        sendResponse({ success: false, error: err?.message || String(err) });
      }
    })();

    return true;
  }


  if (msg && msg.type === "BAIT_INCIDENT") {
    (async () => {
      const { counters = { incidents: 0, fieldsPoisoned: 0, minutesWasted: 0 } } =
        await chrome.storage.local.get(["counters"]);
      counters.incidents += 1;
      counters.fieldsPoisoned += msg.filled || 0;
      // Rough estimate: each poisoned field wastes ~30s of scammer follow-up
      counters.minutesWasted += Math.round((msg.filled || 0) * 0.5);
      await chrome.storage.local.set({ counters });

      try {
        chrome.notifications.create({
          type: "basic",
          iconUrl: "icon.png",
          title: "🎣 BAIT poisoned a phishing site",
          message: `Filled ${msg.filled} fake fields. Family alerted.`,
          priority: 2,
        });
      } catch (e) {
        console.error("Notification failed", e);
      }
    })();
  }

  return false;
});

