import { usageLine } from './claudeUsage.mjs';

const usagePanelElement = document.getElementById('claude-usage');
const usageRefreshIntervalMs = 30000;
const usageLevels = [
  { minimumPercentage: 90, className: 'usage-critical' },
  { minimumPercentage: 75, className: 'usage-high' },
  { minimumPercentage: 50, className: 'usage-medium' },
  { minimumPercentage: 0, className: 'usage-low' },
];

function usageRow(label, usageWindow, nowMs) {
  const line = usageLine(usageWindow, nowMs);
  const row = document.createElement('div');
  row.className = 'usage-row';
  const labelElement = document.createElement('span');
  labelElement.className = 'usage-label';
  labelElement.textContent = label;
  const percentElement = document.createElement('span');
  percentElement.className = `usage-percent ${usageLevels.find(level => line.usedPercentage >= level.minimumPercentage).className}`;
  percentElement.textContent = line.percentText;
  const remainingElement = document.createElement('span');
  remainingElement.className = 'usage-remaining';
  remainingElement.textContent = line.remainingText;
  row.append(labelElement, percentElement, remainingElement);
  return row;
}

async function renderUsagePanel(emux) {
  const usage = await emux.claudeUsage();
  usagePanelElement.hidden = !usage;
  if (!usage) return;
  const nowMs = Date.now();
  usagePanelElement.replaceChildren(usageRow('Session', usage.five_hour, nowMs), usageRow('Week', usage.seven_day, nowMs));
}

export function startUsagePanel(emux) {
  renderUsagePanel(emux);
  setInterval(() => renderUsagePanel(emux), usageRefreshIntervalMs);
}
