// emux can be started from inside a Claude Code chat (npm run dev, or the installer that
// npm run package leaves behind). It then inherits that chat's variables, and every Claude in
// a pane thinks it is a child session: transcript saving turns off and hooks get confused.
// Pane shells must start clean of them.
const claudeSessionVariablePattern = /^(CLAUDECODE|CLAUDE_CODE_[A-Z_]+|CLAUDE_PID|CLAUDE_EFFORT|EMUX_[A-Z_]+)$/;

function withoutInheritedSessionVariables(environment, zshIntegrationFolder) {
  const cleanEnvironment = {};
  for (const [name, value] of Object.entries(environment)) {
    if (claudeSessionVariablePattern.test(name)) continue;
    if (name === 'ZDOTDIR' && value === zshIntegrationFolder) continue;
    cleanEnvironment[name] = value;
  }
  return cleanEnvironment;
}

module.exports = { withoutInheritedSessionVariables };
