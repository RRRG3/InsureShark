/**
 * InsureShark 🦈 — Shared Utilities
 */

/**
 * Format currency
 */
function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

/**
 * Format date
 */
function formatDate(timestamp) {
  return new Date(timestamp).toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit'
  });
}

/**
 * Calculate savings
 */
function calculateSavings(currentRate, newRate) {
  const monthly = currentRate - newRate;
  const annual = monthly * 12;
  const percent = (monthly / currentRate) * 100;
  return { monthly, annual, percent };
}

/**
 * Debounce utility
 */
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Generate unique ID
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

export { formatCurrency, formatDate, calculateSavings, debounce, generateId };
