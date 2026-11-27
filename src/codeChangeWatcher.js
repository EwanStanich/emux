const fs = require('node:fs');

function watchForCodeChanges(folder, onCodeChanged, quietPeriodMs) {
  let quietTimer = null;
  return fs.watch(folder, { recursive: true }, () => {
    clearTimeout(quietTimer);
    quietTimer = setTimeout(onCodeChanged, quietPeriodMs);
  });
}

module.exports = { watchForCodeChanges };
