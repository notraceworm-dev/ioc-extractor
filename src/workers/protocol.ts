import type { Ioc } from "../lib/types";

export interface WorkerRequest {
  text: string;
  extractHosts: boolean;
}

export type WorkerResponse =
  | { type: "progress"; progress: number; stage: string }
  | { type: "done"; iocs: Ioc[]; elapsedMs: number }
  | { type: "error"; message: string };
