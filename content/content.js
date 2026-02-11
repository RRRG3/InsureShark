/**
 * InsureShark 🦈 — Content Script
 * Detects live chat widgets on insurance company websites
 * Observes agent messages in real-time
 */

(function() {
  'use strict';

  let chatDetected = false;
  let observer = null;
  let observedMessages = new Set();

  // ===== Chat Widget Detection =====
  // Common chat widget selectors used by insurance companies
  const CHAT_SELECTORS = [
    // Zendesk
    '.zEWidget-launcher', '#launcher', '[data-testid="launcher"]',
    // LiveChat
    '#chat-widget', '#livechat-compact-container', '#livechat-full',
    // Salesforce
    '.embeddedServiceHelpButton', '.embeddedServiceSidebar',
    // Genesys
    '.genesys-chat', '#genesys-webchat',
    // Generic
    '[class*="chat-widget"]', '[class*="livechat"]', '[class*="chatbot"]',
    '[id*="chat-widget"]', '[id*="livechat"]', '[id*="chatbot"]',
    // iFrames that might contain chat
    'iframe[src*="chat"]', 'iframe[src*="livechat"]', 'iframe[src*="zendesk"]',
    // Custom insurance company chat
    '[class*="ChatWindow"]', '[class*="chat-window"]', '[class*="messaging"]',
    '[data-testid*="chat"]', '[aria-label*="chat"]', '[aria-label*="Chat"]',
    // Common chat button text
    'button:has-text("Chat")', 'a:has-text("Chat with us")'
  ];

  // Chat message container selectors
  const MESSAGE_SELECTORS = [
    // Agent message containers
    '[class*="agent-message"]', '[class*="agentMessage"]',
    '[class*="operator-message"]', '[class*="operatorMessage"]',
    '[class*="rep-message"]', '[class*="incoming"]',
    '[class*="received"]', '[class*="from-them"]',
    '[data-role="agent"]', '[data-sender="agent"]',
    // Generic chat bubbles (not from user)
    '.chat-message:not(.own)', '.message:not(.mine)',
    '[class*="chat-bubble"]:not([class*="user"])',
    '[class*="message-bubble"]:not([class*="self"])',
    // Zendesk specific
    '.zDGkR', '.sc-jKJlTe',
    // LiveChat specific  
    '.lc-message--agent',
    // Salesforce
    '.agent-chat-content'
  ];

  // Chat input selectors
  const INPUT_SELECTORS = [
    '[class*="chat-input"]', '[class*="chatInput"]',
    '[class*="message-input"]', '[class*="messageInput"]',
    'textarea[class*="chat"]', 'input[class*="chat"]',
    '[contenteditable][class*="chat"]',
    '[data-testid*="input"]',
    '.zDGkR textarea', // Zendesk
    '#lc-text-area', // LiveChat
    '.embeddedServiceSidebar textarea' // Salesforce
  ];

  /**
   * Scan for chat widgets on the page
   */
  function detectChat() {
    for (const selector of CHAT_SELECTORS) {
      try {
        const el = document.querySelector(selector);
        if (el && isVisible(el)) {
          if (!chatDetected) {
            chatDetected = true;
            notifyBackground('CHAT_DETECTED');
            injectSharkButton();
            startMessageObserver();
          }
          return true;
        }
      } catch (e) {
        // Some selectors like :has-text aren't supported, skip silently
      }
    }
    return false;
  }

  /**
   * Check if element is visible
   */
  function isVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
  }

  /**
   * Start observing for new messages in chat
   */
  function startMessageObserver() {
    // Watch for DOM changes that might be new messages
    observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              checkForAgentMessage(node);
            }
          }
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  /**
   * Check if a newly added DOM node is an agent message
   */
  function checkForAgentMessage(node) {
    for (const selector of MESSAGE_SELECTORS) {
      try {
        // Check if the node itself matches
        if (node.matches && node.matches(selector)) {
          captureMessage(node);
          return;
        }
        // Check children
        const messages = node.querySelectorAll ? node.querySelectorAll(selector) : [];
        messages.forEach(msg => captureMessage(msg));
      } catch (e) { /* skip */ }
    }
  }

  /**
   * Capture and send agent message to background
   */
  function captureMessage(element) {
    const text = element.textContent?.trim();
    if (!text || text.length < 3 || observedMessages.has(text)) return;

    observedMessages.add(text);
    notifyBackground('AGENT_MESSAGE_DETECTED', { text });
  }

  /**
   * Send message to background script
   */
  function notifyBackground(type, data = {}) {
    try {
      chrome.runtime.sendMessage({ type, ...data });
    } catch (e) {
      console.log('🦈 Extension context invalidated');
    }
  }

  /**
   * Inject floating shark button next to chat
   */
  function injectSharkButton() {
    const btn = document.createElement('div');
    btn.id = 'insureshark-float';
    btn.innerHTML = '🦈';
    btn.title = 'InsureShark — Open Negotiation Panel';
    document.body.appendChild(btn);

    btn.addEventListener('click', () => {
      try {
        chrome.runtime.sendMessage({ type: 'OPEN_SIDE_PANEL' });
      } catch (e) {
        console.log('🦈 Click the InsureShark icon in your toolbar to open the panel');
      }
    });
  }

  /**
   * Listen for paste commands from side panel
   */
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'PASTE_RESPONSE') {
      pasteIntoChat(message.text);
      sendResponse({ success: true });
    }
    return true;
  });

  /**
   * Paste response into the chat input field
   */
  function pasteIntoChat(text) {
    for (const selector of INPUT_SELECTORS) {
      try {
        const input = document.querySelector(selector);
        if (input && isVisible(input)) {
          if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
            input.value = text;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
          } else if (input.contentEditable === 'true') {
            input.textContent = text;
            input.dispatchEvent(new Event('input', { bubbles: true }));
          }
          input.focus();
          return true;
        }
      } catch (e) { /* skip */ }
    }
    return false;
  }

  // ===== Initialize =====
  // Try detecting immediately, then periodically (chat widgets often load dynamically)
  detectChat();
  const detectionInterval = setInterval(() => {
    if (detectChat()) {
      clearInterval(detectionInterval);
    }
  }, 2000);

  // Stop trying after 60 seconds
  setTimeout(() => clearInterval(detectionInterval), 60000);

})();
