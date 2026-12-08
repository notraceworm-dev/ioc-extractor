import { useCallback, useEffect, useRef, useState } from "react";
import { copyText } from "../lib/clipboard";

export interface CopyState {
  /** Key of the item that was copied, or null. */
  copied: string | null;
  /** Key of the item whose copy failed, or null. */
  failed: string | null;
  copy: (text: string, key: string) => Promise<void>;
}

export function useCopy(resetMs = 1600): CopyState {
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  const copy = useCallback(
    async (text: string, key: string) => {
      const ok = await copyText(text);
      setCopied(ok ? key : null);
      setFailed(ok ? null : key);
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        setCopied(null);
        setFailed(null);
      }, resetMs);
    },
    [resetMs],
  );

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  return { copied, failed, copy };
}
