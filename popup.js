const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function load() {
  const { protectedName, guardianEmail, counters } = await chrome.storage.local.get([
    "protectedName",
    "guardianEmail",
    "counters",
  ]);

  document.getElementById("protectedName").value = protectedName || "";
  document.getElementById("guardianEmail").value = guardianEmail || "";

  const c = counters || { incidents: 0, fieldsPoisoned: 0, minutesWasted: 0 };
  document.getElementById("s1").textContent = c.incidents;
  document.getElementById("s2").textContent = c.fieldsPoisoned;
  document.getElementById("s3").textContent = c.minutesWasted;
}

function setMessage(text, type = "") {
  const msg = document.getElementById("message");
  msg.textContent = text;
  msg.className = type ? `message ${type}` : "message";
}

document.getElementById("save").addEventListener("click", async () => {
  const protectedName = document.getElementById("protectedName").value.trim();
  const guardianEmail = document.getElementById("guardianEmail").value.trim();

  if (!protectedName) {
    setMessage("Enter a protected name.", "error");
    return;
  }
  if (!emailPattern.test(guardianEmail)) {
    setMessage("Enter a valid guardian email.", "error");
    return;
  }

  await chrome.storage.local.set({ protectedName, guardianEmail });

  setMessage("Settings saved.", "success");
  const s = document.getElementById("saved");
  s.style.display = "block";
  setTimeout(() => {
    s.style.display = "none";
    setMessage("");
  }, 1500);
});

load();
