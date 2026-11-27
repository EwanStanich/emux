class PaneOutputBatcher {
  #pendingOutputByPaneId = new Map();
  #flushTimer = null;
  #sendOutput;
  #flushDelayMs;

  constructor(sendOutput, flushDelayMs) {
    this.#sendOutput = sendOutput;
    this.#flushDelayMs = flushDelayMs;
  }

  add(paneId, output) {
    this.#pendingOutputByPaneId.set(paneId, (this.#pendingOutputByPaneId.get(paneId) ?? '') + output);
    this.#flushTimer ??= setTimeout(() => this.#flushAll(), this.#flushDelayMs);
  }

  flushPane(paneId) {
    const pendingOutput = this.#pendingOutputByPaneId.get(paneId);
    if (pendingOutput === undefined) return;
    this.#pendingOutputByPaneId.delete(paneId);
    this.#sendOutput(paneId, pendingOutput);
  }

  #flushAll() {
    this.#flushTimer = null;
    for (const paneId of [...this.#pendingOutputByPaneId.keys()]) this.flushPane(paneId);
  }
}

module.exports = { PaneOutputBatcher };
