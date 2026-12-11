const API = "https://www.3dbuildbot.com/api/v1";
const keyEl = document.getElementById("key");
const promptEl = document.getElementById("prompt");
const goEl = document.getElementById("go");
const outEl = document.getElementById("out");

// Restore the saved API key.
chrome.storage.local.get("apiKey", ({ apiKey }) => { if (apiKey) keyEl.value = apiKey; });
keyEl.addEventListener("change", () => chrome.storage.local.set({ apiKey: keyEl.value.trim() }));

goEl.addEventListener("click", async () => {
  const key = keyEl.value.trim();
  const prompt = promptEl.value.trim();
  if (!key) return show("Add your API key first.");
  if (prompt.length < 3) return show("Describe the part you want.");
  goEl.disabled = true;
  show("Generating…");
  try {
    const res = await fetch(`${API}/text-to-3d`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ prompt }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || data.error || `HTTP ${res.status}`);
    show(`${data.name}\n${data.metadata.bboxMm.x}×${data.metadata.bboxMm.y}×${data.metadata.bboxMm.z} mm · ${data.metadata.volumeCm3} cm³ · ${data.metadata.triangleCount} tris\n${data.preview ? "(free preview)" : "(Claude)"}`);
  } catch (e) {
    show("Error: " + e.message);
  } finally {
    goEl.disabled = false;
  }
});

function show(text) { outEl.hidden = false; outEl.textContent = text; }
