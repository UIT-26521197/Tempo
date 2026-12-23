import { Pause, Play, X } from "lucide-react";
import { clock, type Snapshot } from "../types";
export function Widget({
  state,
  busy,
  command,
  error,
}: {
  state: Snapshot;
  busy: boolean;
  command: (name: string, args?: Record<string, unknown>) => Promise<boolean>;
  error: string;
}) {
  const t =
    state.timers.find(
      (t) => t.id === (state.running_id ?? state.selected_id),
    ) ?? state.timers[0];
  return (
    <div className="widget" data-tauri-drag-region>
      <div className="widget-content" data-tauri-drag-region>
        <div className="widget-name" data-tauri-drag-region>
          <i style={{ background: t?.color ?? "#b8ed84" }} />
          {error ? "Lỗi lưu — mở cửa sổ chính" : (t?.name ?? "Chưa có timer")}
        </div>
        <div className="widget-time tabular-nums" data-tauri-drag-region>
          {clock(t?.remaining_seconds ?? 0)}
        </div>
      </div>
      <button
        className="widget-play"
        aria-label={state.running_id ? "Tạm dừng" : "Bắt đầu"}
        disabled={busy || !t || t.remaining_seconds === 0}
        onClick={() =>
          t &&
          void command("timer_action", {
            id: t.id,
            action: state.running_id === t.id ? "pause" : "start",
          })
        }
      >
        {state.running_id === t?.id ? (
          <Pause size={18} fill="currentColor" />
        ) : (
          <Play size={18} fill="currentColor" />
        )}
      </button>
      <button
        className="widget-close"
        aria-label="Ẩn widget"
        onClick={() => void command("set_widget", { visible: false })}
      >
        <X size={13} />
      </button>
    </div>
  );
}
