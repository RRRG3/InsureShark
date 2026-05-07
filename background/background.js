/**
 * InsureShark  — Background Service Worker
 * Coordinates messaging between content script and side panel.
 */

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
try { importScripts('../utils/relay-bus.js'); } catch (_) {}

let activeTabId = null;

const INSURANCE_HOST_PATTERNS = [
  '*://*.geico.com/*',
  '*://*.mercury.com/*',
  '*://*.progressive.com/*',
  '*://*.statefarm.com/*',
  '*://*.allstate.com/*',
  '*://*.libertymutual.com/*',
  '*://*.nationwide.com/*',
  '*://*.usaa.com/*',
  '*://*.farmers.com/*',
  '*://*.travelers.com/*',
  '*://*.esurance.com/*',
  '*://*.lemonade.com/*',
  '*://*.rootinsurance.com/*',
  '*://*.hippo.com/*',
  '*://*.metlife.com/*',
  '*://*.aaa.com/*',
  '*://*.csaa.com/*',
  '*://*.hartford.com/*',
  '*://*.amica.com/*',
  '*://*.auto-owners.com/*',
  '*://*.ericinsurance.com/*',
  '*://*.clearcover.com/*',
  '*://*.dairylandinsurance.com/*',
  '*://*.nycm.com/*',
  '*://*.mapfre.com/*',
  '*://*.safeco.com/*',
  '*://*.21stcentury.com/*',
  '*://*.bristolwest.com/*'
];

function relayToSidePanel(key, data) {
  const payload = globalThis.InsureSharkRelayBus?.makePayload
    ? globalThis.InsureSharkRelayBus.makePayload(data)
    : { ...data, _ts: Date.now() };
  chrome.storage.local.set({ [key]: payload });
}

function getPatternForUrl(tabUrl) {
  try {
    const hostname = new URL(tabUrl).hostname.toLowerCase().replace(/^www\./, '');
    for (const pattern of INSURANCE_HOST_PATTERNS) {
      const domain = pattern.replace('*://*.', '').replace('/*', '').toLowerCase();
      if (hostname === domain || hostname.endsWith(`.${domain}`)) {
        return pattern;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function injectContentAssets(tabId, sendResponse) {
  chrome.tabs.sendMessage(tabId, { type: 'PING' }, (ping) => {
    if (ping?.alive) {
      sendResponse({ ok: true, alreadyInjected: true });
      return;
    }

    chrome.scripting.insertCSS({ target: { tabId }, files: ['content/content.css'] }, () => {
      chrome.scripting.executeScript({ target: { tabId }, files: ['content/content.js'] }, () => {
        if (chrome.runtime.lastError) {
          sendResponse({ ok: false, error: chrome.runtime.lastError.message || 'Failed to inject content script.' });
          return;
        }
        sendResponse({ ok: true, injected: true });
      });
    });
  });
}

function ensureContentScript(tab, promptUser, sendResponse) {
  if (!tab?.id || !tab?.url) {
    sendResponse({ ok: false, error: 'No active tab found.' });
    return;
  }

  const pattern = getPatternForUrl(tab.url);
  if (!pattern) {
    sendResponse({ ok: false, error: 'This site is not in InsureShark\'s supported insurer list.' });
    return;
  }

  chrome.permissions.contains({ origins: [pattern] }, (contains) => {
    if (contains) {
      injectContentAssets(tab.id, sendResponse);
      return;
    }

    if (!promptUser) {
      sendResponse({ ok: false, error: 'Site permission not granted. Click "Enable on this website" in Setup.' });
      return;
    }

    chrome.permissions.request({ origins: [pattern] }, (granted) => {
      if (!granted) {
        sendResponse({ ok: false, error: 'Permission request was denied.' });
        return;
      }
      injectContentAssets(tab.id, sendResponse);
    });
  });
}

function getSiteStatus(tab, sendResponse) {
  if (!tab?.id || !tab?.url) {
    sendResponse({ ok: false, enabled: false, supported: false, error: 'No active tab found.' });
    return;
  }
  const pattern = getPatternForUrl(tab.url);
  if (!pattern) {
    sendResponse({ ok: true, enabled: false, supported: false, url: tab.url, pattern: null });
    return;
  }
  chrome.permissions.contains({ origins: [pattern] }, (contains) => {
    sendResponse({
      ok: true,
      enabled: Boolean(contains),
      supported: true,
      url: tab.url,
      pattern
    });
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'CHAT_DETECTED':
      if (sender.tab?.id) {
        activeTabId = sender.tab.id;
        chrome.storage.local.set({ activeTabId: sender.tab.id });
      }
      relayToSidePanel('chatDetected', {
        url: sender.tab?.url,
        tabId: sender.tab?.id
      });
      break;

    case 'AGENT_MESSAGE_DETECTED':
      const inboundTiming = message.timing || {};
      const relayNow = Date.now();
      relayToSidePanel('agentMessage', {
        text: message.text,
        tabId: sender.tab?.id,
        source: message.source || 'content',
        timing: {
          ...inboundTiming,
          backgroundReceivedAt: relayNow,
          backgroundRelayedAt: relayNow
        }
      });
      break;

    case 'OPEN_SIDE_PANEL':
      if (sender.tab?.id) {
        chrome.sidePanel.open({ tabId: sender.tab.id }).catch(() => {});
      }
      break;

    case 'PASTE_RESPONSE':
      pasteToTab(message.text, message.tabId);
      break;

    case 'GET_ACTIVE_TAB':
      chrome.storage.local.get('activeTabId', (result) => {
        sendResponse({ tabId: result.activeTabId || null });
      });
      return true;

    case 'ENSURE_CONTENT_SCRIPT': {
      const promptUser = Boolean(message.promptUser);
      if (sender.tab?.id && sender.tab?.url) {
        ensureContentScript(sender.tab, promptUser, sendResponse);
        return true;
      }

      chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
        if (tabs?.[0]) {
          ensureContentScript(tabs[0], promptUser, sendResponse);
          return;
        }
        chrome.tabs.query({ active: true, currentWindow: true }, (fallbackTabs) => {
          ensureContentScript(fallbackTabs?.[0], promptUser, sendResponse);
        });
      });
      return true;
    }
    case 'GET_SITE_STATUS': {
      chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
        if (tabs?.[0]) {
          getSiteStatus(tabs[0], sendResponse);
          return;
        }
        chrome.tabs.query({ active: true, currentWindow: true }, (fallbackTabs) => {
          getSiteStatus(fallbackTabs?.[0], sendResponse);
        });
      });
      return true;
    }

    case 'SESSION_STARTED': {
      const sessionPayload = message.ephemeral
        ? { sessionActive: true, sessionEphemeral: true }
        : { sessionActive: true, sessionEphemeral: false, sessionProfile: message.profile };
      chrome.storage.local.set(sessionPayload);
      chrome.action.setBadgeText({ text: '' });
      chrome.action.setBadgeBackgroundColor({ color: '#E8200E' });
      break;
    }

    case 'SESSION_ENDED':
      chrome.storage.local.set({ sessionActive: false, sessionEphemeral: false });
      chrome.storage.local.remove('sessionProfile');
      chrome.action.setBadgeText({ text: '' });
      break;

    case 'SAVE_NEGOTIATION_RESULT':
      saveNegotiationResult(message.result);
      break;

    case 'SET_RENEWAL_ALARM': {
      const { company, daysUntilRenewal } = message;
      const reminderDays = Math.max(1, daysUntilRenewal - 30);
      const delayMs = reminderDays * 24 * 60 * 60 * 1000;
      chrome.alarms.create(`renewal-${company}`, {
        when: Date.now() + delayMs
      });
      sendResponse({ set: true });
      return true;
    }

    case 'CLEAR_RENEWAL_ALARM':
      chrome.alarms.clear(`renewal-${message.company}`);
      sendResponse({ cleared: true });
      return true;
  }

  sendResponse({ received: true });
  return true;
});

function pasteToTab(text, preferredTabId) {
  const tabId = preferredTabId || activeTabId;
  if (tabId) {
    chrome.tabs.sendMessage(tabId, { type: 'PASTE_RESPONSE', text }, () => {
      if (chrome.runtime.lastError) {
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

function saveNegotiationResult(result) {
  chrome.storage.local.get('savingsHistory', (data) => {
    const history = data.savingsHistory || [];
    history.unshift({
      ...result,
      date: new Date().toLocaleDateString(),
      timestamp: Date.now()
    });
    const trimmed = history.slice(0, 50);
    chrome.storage.local.set({ savingsHistory: trimmed, totalNegotiations: trimmed.length });
  });
}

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

chrome.notifications.onButtonClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel/sidepanel.html') });
});

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.storage.local.set({
      savingsHistory: [],
      totalNegotiations: 0,
      totalSaved: 0
    });
  }
});
