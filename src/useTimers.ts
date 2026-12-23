import { useCallback, useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { Snapshot } from "./types";
const empty: Snapshot = {
  timers: [],
  sessions: [],
  running_id: null,
  selected_id: null,
  widget_visible: false,
  revision: 0,
};
export function useTimers() {
  const [state, setState] = useState<Snapshot>(empty),
    [error, setError] = useState(""),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false);
  const accept = useCallback(
    (next: Snapshot) =>
      setState((old) => (next.revision >= old.revision ? next : old)),
    [],
  );
  useEffect(() => {
    let disposed = false;
    const cleanup: Array<() => void> = [];
    const register = async () => {
      if (!isTauri()) {
        setError(
          "Hãy mở ứng dụng bằng npm run tauri dev. Trình duyệt không có kết nối SQLite.",
        );
        return;
      }
      try {
        for (const [event, handler] of [
          ["timer-state", (e: { payload: Snapshot }) => accept(e.payload)],
          ["storage-error", (e: { payload: string }) => setError(e.payload)],
        ] as const) {
          const stop = await listen(
            event,
            handler as (e: { payload: unknown }) => void,
          );
          if (disposed) stop();
          else cleanup.push(stop);
        }
        const next = await invoke<Snapshot>("get_state");
        if (!disposed) {
          accept(next);
          setReady(true);
        }
      } catch (e) {
        if (!disposed) setError(String(e));
      }
    };
    void register();
    return () => {
      disposed = true;
      cleanup.forEach((f) => f());
    };
  }, [accept]);
  const command = async (name: string, args?: Record<string, unknown>) => {
    setBusy(true);
    try {
      const next = await invoke<Snapshot>(name, args);
      accept(next);
      return true;
    } catch (e) {
      setError(String(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { state, error, setError, ready, busy, command };
}
