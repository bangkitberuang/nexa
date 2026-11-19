// Background Service Worker for KittDesk Extension (Manifest V3)

chrome.runtime.onInstalled.addListener(() => {
  // Allow user to open side panel by clicking the extension action icon
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err) => {
      console.warn("sidePanel.setPanelBehavior error:", err);
    });
  }
  console.log("KittDesk Extension installed.");
});

// Fallback click listener in case setPanelBehavior is unsupported
chrome.action.onClicked.addListener(async (tab) => {
  if (chrome.sidePanel && chrome.sidePanel.open) {
    try {
      await chrome.sidePanel.open({ windowId: tab.windowId });
    } catch (err) {
      console.warn("Failed to open sidePanel directly:", err);
    }
  }
});

// Relay notifications if requested
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "SHOW_NOTIFICATION") {
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: msg.title || "KittDesk",
      message: msg.message || ""
    });
    sendResponse({ ok: true });
  }
});
