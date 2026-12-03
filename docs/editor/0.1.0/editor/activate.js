/* User-click activation only; no persistent host access. */
chrome.action.onClicked.addListener(async tab => {
  if (!tab.id || !tab.url || !/^https:\/\/[^/]+\/HigherLogic\/Microsites\/ContentEditList\.aspx(?:\?|$)/i.test(tab.url)) {
    await chrome.action.setBadgeText({ text: 'CMS', tabId: tab.id });
    await chrome.action.setTitle({ title: 'Open a Thrive Page Designer tab, then click to enable Widget Preview.', tabId: tab.id });
    return;
  }
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['editor/companion.js'] });
    await chrome.action.setBadgeText({ text: 'ON', tabId: tab.id });
  } catch {
    await chrome.action.setBadgeText({ text: '!', tabId: tab.id });
    await chrome.action.setTitle({ title: 'Preview could not start. Reload Page Designer and click again.', tabId: tab.id });
  }
});
