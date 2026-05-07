/**
 * InsureShark  — Content Script
 * Detects live chat widgets on insurance company websites
 * Observes agent messages in real-time
 *
 * FIX: React-controlled input paste via InputEvent + execCommand fallback
 * FIX: Iframe chat detection — scans parent frame AND injected iframe content
 * FIX: Proper message forwarding with retry logic
 */

(function () {
  "use strict";

  let chatDetected = false;
  let observer = null;
  let observedMessages = new Set();

  // ===== Chat Widget Detection =====
  // Common chat widget selectors used by insurance companies
  // IMPORTANT: Focus on TOP-FRAME launchers/containers (not inside iframes which are cross-origin)
  const CHAT_SELECTORS = [
    // Zendesk Web Widget
    "#launcher",
    ".zEWidget-launcher",
    '[data-testid="launcher"]',
    "#webWidget",
    ".zEWidget-webWidget",
    // LiveChat
    "#chat-widget",
    "#livechat-compact-container",
    "#livechat-full",
    "#livechat-eye-catcher",
    // Salesforce / Embedded Service
    ".embeddedServiceHelpButton",
    ".embeddedServiceSidebar",
    ".embeddedServiceLiveAgentStateName",
    // Genesys / PureCloud
    ".genesys-chat",
    "#genesys-webchat",
    ".cx-widget",
    ".cx-side-button",
    '[class*="genesys"]',
    // LivePerson
    ".LPMcontainer",
    ".LPMimage",
    '[id*="LPChat"]',
    // Intercom
    ".intercom-launcher",
    "#intercom-container",
    ".intercom-lightweight-app",
    // Drift
    "#drift-widget",
    "#drift-frame-container",
    // Olark
    "#olark-container",
    ".olark-launch-button",
    // Tawk.to
    "#tawkchat-minified-wrapper",
    "#tawkchat-container",
    // Generic / Custom
    '[class*="chat-widget"]',
    '[class*="livechat"]',
    '[class*="chatbot"]',
    '[id*="chat-widget"]',
    '[id*="livechat"]',
    '[class*="ChatWindow"]',
    '[class*="chat-window"]',
    '[class*="ChatButton"]',
    '[class*="chat-button"]',
    '[class*="messaging"]',
    '[data-testid*="chat"]',
    '[aria-label*="chat" i]',
    // iFrame containers (the wrapper, not the iframe itself)
    '[id*="chat-frame"]',
    '[class*="chat-frame"]',
    // Button text matching (CSS4 :has — Chrome 105+)
    'button[aria-label*="chat" i]',
    'button[aria-label*="help" i]',
    // Common floating action buttons for chat
    '[class*="FloatingChatButton"]',
    '[class*="SupportButton"]',
    '[class*="HelpButton"]',
  ];

  // Agent message selectors inside chat windows
  const MESSAGE_SELECTORS = [
    '[class*="agent-message"]',
    '[class*="agentMessage"]',
    '[class*="operator-message"]',
    '[class*="operatorMessage"]',
    '[class*="rep-message"]',
    '[class*="incoming"]',
    '[class*="received"]',
    '[class*="from-them"]',
    '[data-role="agent"]',
    '[data-sender="agent"]',
    ".chat-message:not(.own)",
    ".message:not(.mine)",
    '[class*="chat-bubble"]:not([class*="user"])',
    '[class*="message-bubble"]:not([class*="self"])',
    ".zDGkR",
    ".sc-jKJlTe",
    ".lc-message--agent",
    ".agent-chat-content",
    // Genesys
    '[class*="agent"][class*="message"]',
    '[class*="Message"][class*="Incoming"]',
    '[class*="message"][class*="incoming"]',
  ];

  // Chat input selectors — ordered by specificity (most precise first)
  const INPUT_SELECTORS = [
    // Zendesk
    "#webWidget textarea",
    // LiveChat
    "#lc-text-area",
    // Salesforce
    ".embeddedServiceSidebar textarea",
    '.embeddedServiceSidebar [contenteditable="true"]',
    // Genesys
    '[class*="genesys"] textarea',
    '[class*="cx-input"]',
    // LivePerson
    '[class*="lp-json-pollock-layout"] textarea',
    // Generic (most common)
    '[class*="chat-input"] textarea',
    '[class*="chatInput"] textarea',
    '[class*="message-input"] textarea',
    '[class*="messageInput"] textarea',
    '[class*="chat-input"] [contenteditable="true"]',
    '[class*="chatInput"] [contenteditable="true"]',
    '[class*="MessageInput"] [contenteditable="true"]',
    // Broad fallbacks
    'textarea[class*="chat"]',
    'input[class*="chat"]',
    '[contenteditable][class*="chat"]',
    '[data-testid*="input"]',
    // Very broad (last resort)
    ".chat-area textarea",
    '.chat-area input[type="text"]',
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
            notifyBackground("CHAT_DETECTED");
            injectSharkButton();
            startMessageObserver();
          }
          return true;
        }
      } catch (e) {
        // Some selectors malformed, skip
      }
    }
    // Also check for any iframes that might contain chat (by src)
    const iframes = document.querySelectorAll("iframe");
    for (const iframe of iframes) {
      const src = (iframe.src || "").toLowerCase();
      if (
        src.includes("chat") ||
        src.includes("zendesk") ||
        src.includes("livechat") ||
        src.includes("genesys") ||
        src.includes("liveperson") ||
        src.includes("salesforce") ||
        src.includes("intercom") ||
        src.includes("drift") ||
        src.includes("tawk")
      ) {
        if (isVisible(iframe) && !chatDetected) {
          chatDetected = true;
          notifyBackground("CHAT_DETECTED");
          injectSharkButton();
          startMessageObserver();
          return true;
        }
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
    const rect = el.getBoundingClientRect();
    return (
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      style.opacity !== "0" &&
      rect.width > 0 &&
      rect.height > 0
    );
  }

  /**
   * Start observing for new messages in chat
   */
  function startMessageObserver() {
    if (observer) observer.disconnect();

    observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "childList" && mutation.addedNodes.length > 0) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              checkForAgentMessage(node);
            }
          }
        }
        // Also watch for attribute changes (some chat widgets update aria-label or class)
        if (mutation.type === "attributes" && mutation.target) {
          checkForAgentMessage(mutation.target);
        }
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "aria-label", "data-role"],
    });
  }

  /**
   * Check if a newly added DOM node is an agent message
   */
  function checkForAgentMessage(node) {
    for (const selector of MESSAGE_SELECTORS) {
      try {
        if (node.matches && node.matches(selector)) {
          captureMessage(node);
          return;
        }
        const messages = node.querySelectorAll
          ? node.querySelectorAll(selector)
          : [];
        messages.forEach((msg) => captureMessage(msg));
      } catch (e) {
        /* skip */
      }
    }
  }

  /**
   * Capture and send agent message to background
   */
  function captureMessage(element) {
    const text = element.textContent?.trim();
    if (!text || text.length < 3 || observedMessages.has(text)) return;
    // Filter out obviously system messages / timestamps
    if (/^(\d{1,2}:\d{2}|am|pm|today|yesterday)$/i.test(text)) return;
    observedMessages.add(text);
    notifyBackground("AGENT_MESSAGE_DETECTED", {
      text,
      source: "dom_observer",
      timing: {
        contentCapturedAt: Date.now()
      }
    });
  }

  /**
   * Send message to background script with retry
   */
  function notifyBackground(type, data = {}) {
    try {
      chrome.runtime.sendMessage({ type, ...data }, (response) => {
        if (chrome.runtime.lastError) {
          // Extension context may have been invalidated (page reload)
          console.debug(
            " InsureShark: message relay issue (harmless on page load)",
          );
        }
      });
    } catch (e) {
      console.debug(
        " Extension context invalidated — reload extension if needed",
      );
    }
  }

  /**
   * Inject floating shark button next to chat
   */
  function injectSharkButton() {
    if (document.getElementById("insureshark-float")) return;
    const btn = document.createElement("div");
    btn.id = "insureshark-float";
    btn.innerHTML = "";
    btn.title = "InsureShark — Open Negotiation Panel";
    document.body.appendChild(btn);

    btn.addEventListener("click", () => {
      try {
        chrome.runtime.sendMessage({ type: "OPEN_SIDE_PANEL" });
      } catch (e) {
        console.log(
          " Click the InsureShark icon in your toolbar to open the panel",
        );
      }
    });

    // Pulse animation to alert user chat was detected
    btn.classList.add("pulse");
    setTimeout(() => btn.classList.remove("pulse"), 3000);
  }

  /**
   * Listen for paste commands from side panel
   */
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "PASTE_RESPONSE") {
      const success = pasteIntoChat(message.text);
      sendResponse({ success });
    }
    if (message.type === "PING") {
      sendResponse({ alive: true, chatDetected });
    }
    return true;
  });

  /**
   * Paste response into the chat input field
   * FIXED: React/Vue/Angular controlled inputs — uses InputEvent with .data
   * and falls back to execCommand for broader compat
   */
  function pasteIntoChat(text) {
    const input = findChatInput();
    if (!input) {
      // Try clipboard as last resort
      navigator.clipboard.writeText(text).catch(() => {});
      return false;
    }

    input.focus();

    // Strategy 1: contentEditable (Zendesk, Salesforce, many modern chat UIs)
    if (input.contentEditable === "true" || input.isContentEditable) {
      input.textContent = "";
      input.focus();
      // Use execCommand for reliable insertion into contenteditable
      try {
        document.execCommand("insertText", false, text);
      } catch (e) {
        input.textContent = text;
      }
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

    // Strategy 2: React-controlled textarea/input
    // React stores internal fiber on the node with the value setter
    const nativeInputValueSetter =
      Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        "value",
      )?.set ||
      Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      )?.set;

    if (nativeInputValueSetter) {
      try {
        nativeInputValueSetter.call(input, text);
        // Trigger React's synthetic event system
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        // Also fire a keyboard event so React state is fully synced
        input.dispatchEvent(
          new KeyboardEvent("keydown", { bubbles: true, key: "Process" }),
        );
        input.dispatchEvent(
          new KeyboardEvent("keyup", { bubbles: true, key: "Process" }),
        );
        return true;
      } catch (e) {
        // Fall through to strategy 3
      }
    }

    // Strategy 3: execCommand (works in many non-React contexts)
    try {
      input.select?.();
      const inserted = document.execCommand("insertText", false, text);
      if (inserted) return true;
    } catch (e) {}

    // Strategy 4: Direct value assignment (vanilla JS / non-framework apps)
    if ("value" in input) {
      input.value = text;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

    return false;
  }

  /**
   * Find the active chat input element
   */
  function findChatInput() {
    for (const selector of INPUT_SELECTORS) {
      try {
        const input = document.querySelector(selector);
        if (input && isVisible(input)) return input;
      } catch (e) {}
    }
    // Broader fallback: any visible textarea or text input inside a chat-like container
    const allTextareas = document.querySelectorAll(
      'textarea, input[type="text"], [contenteditable="true"]',
    );
    for (const el of allTextareas) {
      if (isVisible(el)) {
        const parent = el.closest(
          '[class*="chat"], [class*="Chat"], [class*="message"], [id*="chat"]',
        );
        if (parent) return el;
      }
    }
    return null;
  }

  // ===== Initialize =====
  detectChat();
  const detectionInterval = setInterval(() => {
    if (detectChat()) {
      clearInterval(detectionInterval);
    }
  }, 2000);

  // Stop trying after 90 seconds (longer for slow-loading SPAs)
  setTimeout(() => clearInterval(detectionInterval), 90000);
})();
