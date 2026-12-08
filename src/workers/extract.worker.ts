/// <reference lib="webworker" />
import { extractIndicators } from "../lib/extract";
import type { WorkerRequest, WorkerResponse } from "./protocol";

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { text, extractHosts } = event.data;
  const started = performance.now();
  try {
    const iocs = extractIndicators(text, { extractHosts }, (progress, stage) => {
      const message: WorkerResponse = { type: "progress", progress, stage };
      scope.postMessage(message);
    });
    const done: WorkerResponse = {
      type: "done",
      iocs,
      elapsedMs: Math.round(performance.now() - started),
    };
    scope.postMessage(done);
  } catch (error) {
    const failure: WorkerResponse = {
      type: "error",
      message: error instanceof Error ? error.message : "Extraction failed.",
    };
    scope.postMessage(failure);
  }
};
