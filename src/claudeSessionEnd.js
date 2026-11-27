const deliberateExitReasons = new Set(['prompt_input_exit', 'logout']);

function isDeliberateClaudeExit(reason) {
  return deliberateExitReasons.has(reason);
}

module.exports = { isDeliberateClaudeExit };
