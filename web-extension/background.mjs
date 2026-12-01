// The browser owns the persistent sidebar. Opening it requires a user gesture.
async function configureSidebar() {
  try {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  } catch {
    // Older or managed browsers may not provide the Side Panel API.
  }
}
chrome.runtime.onInstalled.addListener(configureSidebar);
chrome.runtime.onStartup.addListener(configureSidebar);
void configureSidebar();
