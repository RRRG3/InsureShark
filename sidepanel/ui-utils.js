/**
 * InsureShark UI Utilities
 * Shared helpers for safe rendering and status updates.
 */

(function initInsureSharkUiUtils(globalScope) {
  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeText(value, fallback = '') {
    const text = String(value ?? '').trim();
    return text || fallback;
  }

  function safeNumber(value, fallback = 0) {
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
  }

  function formatMoney(value, digits = 0) {
    return safeNumber(value).toFixed(digits);
  }

  function setAiStatus(targetEl, mode, label) {
    if (!targetEl) return;

    const dot = document.createElement('span');
    dot.className = `ai-status-dot ${mode === 'offline' ? 'offline' : 'online'}`;

    const text = document.createElement('span');
    text.className = 'ai-status-text';
    text.textContent = label;

    targetEl.replaceChildren(dot, text);
  }

  function makeBadge(className, text) {
    const span = document.createElement('span');
    span.className = `analysis-badge ${className}`.trim();
    span.textContent = safeText(text);
    return span;
  }

  function clearElement(el) {
    if (!el) return;
    el.replaceChildren();
  }

  globalScope.InsureSharkUI = {
    escapeHtml,
    safeText,
    safeNumber,
    formatMoney,
    setAiStatus,
    makeBadge,
    clearElement
  };
})(globalThis);
