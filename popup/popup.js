/**
 * InsureShark  — Popup Controller
 * Mini deal meter + lifetime savings stats + session status
 */

const $ = id => document.getElementById(id);

async function init() {
  // Load current session state + savings history
  chrome.storage.local.get(['sharkState', 'savingsHistory', 'totalNegotiations'], (data) => {
    const session = data.sharkState || {};
    const history = data.savingsHistory || [];
    const totalNego = data.totalNegotiations || 0;

    // Session status
    if (session.isActive && session.customerProfile) {
      const cp = session.customerProfile;
      $('statusInactive').style.display = 'none';
      $('statusActive').style.display = 'block';

      // Phase label
      const phaseNames = {
        OPENING: ' Phase 1: Opening',
        INFORMATION: ' Phase 2: Info Gathering',
        PRESSURE: ' Phase 3: Pressure',
        ESCALATION: ' Phase 4: Escalation',
        CLOSE: ' Phase 5: Closing'
      };
      $('statusPhase').textContent = phaseNames[session.currentPhase] || session.currentPhase;
      $('statusCompany').textContent = `${cp.company} · ${cp.insuranceType || 'auto'}`;

      // Deal meter
      const premiumSection = $('premiumMeter');
      premiumSection.style.display = 'block';
      $('meterCurrent').textContent = `$${cp.currentPremium}`;
      $('meterTarget').textContent = `$${cp.targetRate}`;

      if (session.offersReceived && session.offersReceived.length > 0) {
        const bestOffer = Math.min(...session.offersReceived.map(o => o.amount));
        const savings = cp.currentPremium - bestOffer;
        const pct = ((savings / cp.currentPremium) * 100).toFixed(1);
        $('meterBest').textContent = `$${bestOffer}`;
        $('meterSavings').textContent = `↓$${savings.toFixed(0)}/mo (${pct}%)`;
        $('meterSavings').style.color = savings > 0 ? '#00E676' : '#FF1744';

        // Progress bar
        const progress = Math.min(100, (savings / (cp.currentPremium - cp.targetRate)) * 100);
        $('dealProgressBar').style.width = `${Math.max(0, progress)}%`;
        $('dealProgressBar').style.background = pct >= 20 ? '#00E676' : pct >= 10 ? '#FFD93D' : '#FF6B35';
      }
    }

    // Lifetime stats
    if (history.length > 0) {
      const totalMonthly = history.reduce((sum, h) => sum + (h.savings || 0), 0);
      const totalAnnual = totalMonthly * 12;
      $('lifetimeSavings').textContent = `$${totalAnnual.toFixed(0)}/yr`;
      $('lifetimeNego').textContent = `${totalNego} negotiation${totalNego !== 1 ? 's' : ''}`;
      $('lifetimeSection').style.display = 'block';
    }
  });
}

// Open side panel
$('openPanel').addEventListener('click', () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.sidePanel.open({ tabId: tabs[0].id }).catch(() => {
        // Fallback: just close popup (side panel behavior opens it)
        window.close();
      });
    }
  });
});

init();
