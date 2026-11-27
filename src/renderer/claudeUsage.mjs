const secondsPerMinute = 60;
const secondsPerHour = 3600;
const secondsPerDay = 86400;

function remainingTextFor(secondsLeft) {
  if (secondsLeft <= 0) return 'resetting';
  const days = Math.floor(secondsLeft / secondsPerDay);
  const hours = Math.floor((secondsLeft % secondsPerDay) / secondsPerHour);
  const minutes = Math.floor((secondsLeft % secondsPerHour) / secondsPerMinute);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return '<1m';
}

export function usageLine(usageWindow, nowMs) {
  if (!usageWindow) return { percentText: '--', remainingText: '', usedPercentage: 0 };
  const usedPercentage = Number(usageWindow.used_percentage ?? 0);
  const remainingText = usageWindow.resets_at ? remainingTextFor(usageWindow.resets_at - nowMs / 1000) : '';
  return { percentText: `${Math.round(usedPercentage)}%`, remainingText, usedPercentage };
}
