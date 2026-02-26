/**
 * InsureShark  — Background Service Worker
 * Coordinates messaging between content script and side panel
 *
 * FIX: Use chrome.storage.local as the message bus for side panel communication
 *      (direct sendMessage to side panel is unreliable; storage.onChanged is the correct pattern)
 */

// Open side panel when extension icon is clicked
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

// Track active tab
let activeTabId = null;

// ===== Helper: Relay data to side panel via storage =====
// The side panel listens to chrome.storage.onChanged — this is the reliable pattern
function relayToSidePanel(key, data) {
  chrome.storage.local.set({ [key]: { ...data, _ts: Date.now() } });
}

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {

    case 'CHAT_DETECTED':
      console.log(' Chat widget detected on:', sender.tab?.url);
      // Store the tab so we know where to paste responses
      if (sender.tab?.id) {
        activeTabId = sender.tab.id;
        chrome.storage.local.set({ activeTabId: sender.tab.id });
        chrome.action.setBadgeText({ text: '', tabId: sender.tab.id });
        chrome.action.setBadgeBackgroundColor({ color: '#FF1744', tabId: sender.tab.id });
      }
      // Relay to side panel via storage
      relayToSidePanel('chatDetected', {
        url: sender.tab?.url,
        tabId: sender.tab?.id
      });
      break;

    case 'AGENT_MESSAGE_DETECTED':
      console.log(' Agent message:', message.text);
      // Relay to side panel via storage bus
      relayToSidePanel('agentMessage', {
        text: message.text,
        tabId: sender.tab?.id
      });
      break;

    case 'OPEN_SIDE_PANEL':
      // Content script wants to open the side panel
      if (sender.tab?.id) {
        chrome.sidePanel.open({ tabId: sender.tab.id }).catch(() => {});
      }
      break;

    case 'PASTE_RESPONSE':
      // Side panel wants to paste a response into the active chat tab
      pasteToTab(message.text, message.tabId);
      break;

    case 'GET_ACTIVE_TAB':
      // Side panel asking which tab the chat is on
      chrome.storage.local.get('activeTabId', (result) => {
        sendResponse({ tabId: result.activeTabId || null });
      });
      return true; // keep message channel open for async response

    case 'SESSION_STARTED':
      console.log(' Negotiation session started');
      chrome.storage.local.set({ sessionActive: true, sessionProfile: message.profile });
      // Set badge on all tabs
      chrome.action.setBadgeText({ text: '' });
      chrome.action.setBadgeBackgroundColor({ color: '#E8200E' });
      break;

    case 'SESSION_ENDED':
      console.log(' Negotiation session ended');
      chrome.storage.local.set({ sessionActive: false });
      chrome.action.setBadgeText({ text: '' });
      break;

    case 'SAVE_NEGOTIATION_RESULT':
      // Record completed negotiation result in savings history
      saveNegotiationResult(message.result);
      break;
  }

  sendResponse({ received: true });
  return true;
});

/**
 * Paste text into the tab where chat is occurring
 */
function pasteToTab(text, preferredTabId) {
  const tabId = preferredTabId || activeTabId;
  if (tabId) {
    chrome.tabs.sendMessage(tabId, { type: 'PASTE_RESPONSE', text }, (response) => {
      if (chrome.runtime.lastError) {
        // Tab may have navigated, try active tab
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs[0]) chrome.tabs.sendMessage(tabs[0].id, { type: 'PASTE_RESPONSE', text });
        });
      }
    });
  } else {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) chrome.tabs.sendMessage(tabs[0].id, { type: 'PASTE_RESPONSE', text });
    });
  }
}

/**
 * Save negotiation result to persistent savings history
 */
function saveNegotiationResult(result) {
  chrome.storage.local.get('savingsHistory', (data) => {
    const history = data.savingsHistory || [];
    history.unshift({
      ...result,
      date: new Date().toLocaleDateString(),
      timestamp: Date.now()
    });
    // Keep last 50 negotiations
    const trimmed = history.slice(0, 50);
    chrome.storage.local.set({ savingsHistory: trimmed, totalNegotiations: trimmed.length });
    console.log(' Savings result saved:', result);
  });
}

// ===== Renewal Alert via chrome.alarms =====
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name.startsWith('renewal-')) {
    const company = alarm.name.replace('renewal-', '');
    chrome.notifications.create({
      type: 'basic',
      iconUrl: '../icons/icon128.png',
      title: ' InsureShark Renewal Reminder',
      message: `Your ${company} policy renews soon! Open InsureShark now to prep your negotiation playbook and lock in a better rate.`,
      priority: 2,
      buttons: [{ title: 'Open InsureShark' }]
    });
  }
});

chrome.notifications.onButtonClicked.addListener((notificationId) => {
  chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel/sidepanel.html') });
});

// ===== Listen for alarm creation requests =====
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'SET_RENEWAL_ALARM') {
    const { company, daysUntilRenewal } = message;
    // Alert 30 days before
    const reminderDays = Math.max(1, daysUntilRenewal - 30);
    const delayMs = reminderDays * 24 * 60 * 60 * 1000;
    chrome.alarms.create(`renewal-${company}`, {
      when: Date.now() + delayMs
    });
    console.log(` Renewal alarm set for ${company} in ${reminderDays} days`);
    sendResponse({ set: true });
  }
  if (message.type === 'CLEAR_RENEWAL_ALARM') {
    chrome.alarms.clear(`renewal-${message.company}`);
    sendResponse({ cleared: true });
  }
  return true;
});

// Handle extension install/update
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log(' InsureShark installed! Ready to negotiate.');
    // Initialize storage defaults
    chrome.storage.local.set({
      savingsHistory: [],
      totalNegotiations: 0,
      totalSaved: 0
    });
  }
});
