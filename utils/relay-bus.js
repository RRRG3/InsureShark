/**
 * InsureShark relay bus helpers (background <-> sidepanel via storage).
 */
(function initRelayBus(globalScope) {
  function makePayload(data, nowFn = Date.now) {
    return { ...(data || {}), _ts: nowFn() };
  }

  function readChange(changes, key, maxAgeMs = 60000, nowFn = Date.now) {
    const envelope = changes?.[key]?.newValue;
    if (!envelope || typeof envelope !== 'object') return null;
    if (typeof envelope._ts !== 'number') return null;
    if (nowFn() - envelope._ts > maxAgeMs) return null;
    return envelope;
  }

  const api = {
    makePayload,
    readChange
  };

  globalScope.InsureSharkRelayBus = api;
})(globalThis);
