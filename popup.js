let activeFormat = null;

async function exportJobs(format) {
  const status = document.getElementById("status");
  const exportBtns = document.getElementById("exportBtns");
  const cancelBtn = document.getElementById("cancelBtn");

  activeFormat = format;
  exportBtns.classList.add("hidden");
  cancelBtn.classList.remove("hidden");
  status.textContent = "Exporting...";
  status.className = "";

  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];

  if (!tab.url.includes("hiring.cafe")) {
    status.textContent = "Not on hiring.cafe";
    status.className = "error";
    resetUI();
    return;
  }

  try {
    const result = await chrome.tabs.sendMessage(tab.id, { action: "export", format });
    if (result.success) {
      const label = format === "csv" ? "CSV" : format === "markdown" ? "Markdown table" : "Markdown table";
      const verb = format === "clipboard" ? "Copied" : "Downloaded";
      status.textContent = `${verb} ${result.count} jobs as ${label}!`;
      status.className = "success";
    } else {
      status.textContent = `Error: ${result.error}`;
      status.className = "error";
    }
  } catch (err) {
    const msg = err.message.includes("Receiving end does not exist")
      ? "Refresh the page and try again"
      : err.message;
    status.textContent = "Error: " + msg;
    status.className = "error";
  }

  resetUI();
}

function resetUI() {
  document.getElementById("exportBtns").classList.remove("hidden");
  document.getElementById("cancelBtn").classList.add("hidden");
  activeFormat = null;
}

document.getElementById("cancelBtn").addEventListener("click", async () => {
  const status = document.getElementById("status");
  status.textContent = "Cancelling...";
  status.className = "";

  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    await chrome.tabs.sendMessage(tabs[0].id, { action: "cancel" });
  } catch (_) {}

  status.textContent = "Export cancelled";
  status.className = "error";
  resetUI();
});

document.getElementById("csvBtn").addEventListener("click", () => exportJobs("csv"));
document.getElementById("mdBtn").addEventListener("click", () => exportJobs("markdown"));
document.getElementById("clipBtn").addEventListener("click", () => exportJobs("clipboard"));
