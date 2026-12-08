import { useEffect, useRef, useState } from "react";
import { extractIndicators } from "../lib/extract";
import type { Ioc } from "../lib/types";
import type { WorkerRequest, WorkerResponse } from "../workers/protocol";

/** Inputs above roughly 200 KB go to a Web Worker so the UI cannot freeze. */
export const WORKER_THRESHOLD = 200_000;
export const DEBOUNCE_MS = 300;

export type ExtractionStatus = "idle" | "working" | "ready" | "error";

export interface ExtractionState {
  iocs: Ioc[];
  status: ExtractionStatus;
  progress: number;
  stage: string;
  usedWorker: boolean;
  elapsedMs: number;
  error: string | null;
}

const IDLE: ExtractionState = {
  iocs: [],
  status: "idle",
  progress: 0,
  stage: "",
  usedWorker: false,
  elapsedMs: 0,
  error: null,
};

export function useExtraction(text: string, extractHosts: boolean): ExtractionState {
  const [state, setState] = useState<ExtractionState>(IDLE);
  const workerRef = useRef<Worker | null>(null);
  const requestRef = useRef(0);

  useEffect(() => {
    if (!text.trim()) {
      setState(IDLE);
      return;
    }

    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setState((previous) => ({
      ...previous,
      status: "working",
      progress: 0,
      stage: "Waiting for typing to pause",
      error: null,
    }));

    let cancelled = false;

    const runSync = () => {
      const started = performance.now();
      try {
        const iocs = extractIndicators(text, { extractHosts });
        if (cancelled || requestRef.current !== requestId) return;
        setState({
          iocs,
          status: "ready",
          progress: 100,
          stage: "Done",
          usedWorker: false,
          elapsedMs: Math.round(performance.now() - started),
          error: null,
        });
      } catch (error) {
        if (cancelled || requestRef.current !== requestId) return;
        setState({
          iocs: [],
          status: "error",
          progress: 0,
          stage: "",
          usedWorker: false,
          elapsedMs: 0,
          error: error instanceof Error ? error.message : "Extraction failed.",
        });
      }
    };

    const timer = window.setTimeout(() => {
      const shouldUseWorker = text.length > WORKER_THRESHOLD && typeof Worker !== "undefined";
      if (!shouldUseWorker) {
        runSync();
        return;
      }
      try {
        if (!workerRef.current) {
          workerRef.current = new Worker(new URL("../workers/extract.worker.ts", import.meta.url), {
            type: "module",
          });
        }
        const worker = workerRef.current;
        worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
          if (cancelled || requestRef.current !== requestId) return;
          const message = event.data;
          if (message.type === "progress") {
            setState((previous) => ({
              ...previous,
              status: "working",
              progress: message.progress,
              stage: message.stage,
              usedWorker: true,
            }));
          } else if (message.type === "done") {
            setState({
              iocs: message.iocs,
              status: "ready",
              progress: 100,
              stage: "Done",
              usedWorker: true,
              elapsedMs: message.elapsedMs,
              error: null,
            });
          } else {
            setState({
              iocs: [],
              status: "error",
              progress: 0,
              stage: "",
              usedWorker: true,
              elapsedMs: 0,
              error: message.message,
            });
          }
        };
        worker.onerror = () => {
          worker.terminate();
          workerRef.current = null;
          if (!cancelled) runSync();
        };
        const request: WorkerRequest = { text, extractHosts };
        worker.postMessage(request);
      } catch {
        runSync();
      }
    }, DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [text, extractHosts]);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    [],
  );

  return state;
}
