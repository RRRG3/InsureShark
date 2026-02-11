/**
 * InsureShark 🦈 — Background Service Worker
 * Coordinates messaging between content script and side panel
 */

// Open side panel when extension icon is clicked
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

// Track active negotiations
let activeSession = null;

// Listen for messages from content scripts and side panel
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'CHAT_DETECTED':
      // Content script detected a live chat widget
      console.log('🦈 Chat widget detected on:', sender.tab?.url);
      // Forward to side panel
      chrome.runtime.sendMessage({ type: 'CHAT_DETECTED', url: sender.tab?.url });
      // Show badge
      if (sender.tab?.id) {
        chrome.action.setBadgeText({ text: '🦈', tabId: sender.tab.id });
        chrome.action.setBadgeBackgroundColor({ color: '#FF1744', tabId: sender.tab.id });
      }
      break;

    case 'AGENT_MESSAGE_DETECTED':
      // Content script detected an agent message in the chat
      console.log('🦈 Agent message:', message.text);
      // Forward to side panel
      chrome.runtime.sendMessage({
        type: 'AGENT_MESSAGE_DETECTED',
        text: message.text,
        timestamp: Date.now()
      });
      break;

    case 'PASTE_RESPONSE':
      // Side panel wants to paste a response into the chat
      if (sender.tab?.id) {
        chrome.tabs.sendMessage(sender.tab.id, {
          type: 'PASTE_RESPONSE',
          text: message.text
        });
      } else {
        // Send to active tab
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs[0]) {
            chrome.tabs.sendMessage(tabs[0].id, {
              type: 'PASTE_RESPONSE',
              text: message.text
            });
          }
        });
      }
      break;

    case 'SESSION_STARTED':
      activeSession = message.profile;
      console.log('🦈 Negotiation session started');
      break;

    case 'SESSION_ENDED':
      activeSession = null;
      console.log('🦈 Negotiation session ended');
      break;
  }

  sendResponse({ received: true });
  return true;
});

// Handle extension install/update
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('🦈 InsureShark installed! Ready to negotiate.');
  }
});
