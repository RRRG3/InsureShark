/**
 * InsureShark 🦈 — Popup Script
 * Quick status view and side panel launcher
 */

document.addEventListener('DOMContentLoaded', () => {
  // Check for active session
  chrome.storage.local.get('sharkState', (data) => {
    if (data.sharkState && data.sharkState.isActive) {
      document.getElementById('statusInactive').style.display = 'none';
      document.getElementById('statusActive').style.display = 'block';
      
      const profile = data.sharkState.customerProfile;
      const phase = data.sharkState.currentPhase;
      const offers = data.sharkState.offersReceived?.length || 0;
      
      document.getElementById('statusActive').innerHTML = `
        🦈 Negotiating with ${profile?.company || 'Insurance Co.'}
        <div class="status-phase">Phase: ${phase} · ${offers} offer(s) received</div>
      `;
    }
  });

  // Open side panel
  document.getElementById('openPanel').addEventListener('click', async () => {
    try {
      // Try to open side panel
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        await chrome.sidePanel.open({ tabId: tab.id });
      }
    } catch (e) {
      // Side panel may already be open or not supported
      console.log('Side panel:', e.message);
    }
    window.close();
  });
});
