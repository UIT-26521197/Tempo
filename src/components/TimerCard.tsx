import { Pause, Play, RotateCcw, Pencil, Trash2, Repeat2 } from "lucide-react";
import type { CSSProperties } from "react";
import { clock, days, duration, type Timer } from "../types";
export function TimerCard({
  timer: t,
  running,
  busy,
  onAction,
  onEdit,
}: {
  timer: Timer;
  running: boolean;
  busy: boolean;
  onAction: (action: string) => void;
  onEdit: () => void;
}) {
  const spent = t.target_seconds - t.remaining_seconds,
    percent = Math.round((spent / t.target_seconds) * 100);
  return (
    <article
      className={`timer-card ${running ? "running" : ""}`}
      style={{ "--accent": t.color } as CSSProperties}
    >
      <div className="card-top">
        <span className="timer-dot" />
        <h3>{t.name}</h3>
        <span className={`status ${running ? "active" : ""}`}>
          {running
            ? "● Đang chạy"
            : t.remaining_seconds === 0
              ? "Hoàn thành"
              : "Sẵn sàng"}
        </span>
      </div>
      <p className="cycle">
        <Repeat2 size={13} />
        {t.repeat_mode === "weekly"
          ? `Reset mỗi ${days[t.reset_day_of_week ?? 1]}`
          : "Quỹ thời gian tùy chỉnh"}
      </p>
      <div className="countdown tabular-nums">{clock(t.remaining_seconds)}</div>
      <div
        className="progress"
        role="progressbar"
        aria-label={`${t.name}: đã dùng`}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div style={{ width: `${percent}%` }} />
      </div>
      <div className="progress-caption">
        <span>Đã dùng {duration(spent)}</span>
        <span>{percent}%</span>
      </div>
      <div className="card-bottom">
        <button
          className={`start-button ${running ? "pause" : ""}`}
          disabled={busy || (!running && t.remaining_seconds === 0)}
          onClick={() => onAction(running ? "pause" : "start")}
        >
          {running ? (
            <Pause size={15} fill="currentColor" />
          ) : (
            <Play size={15} fill="currentColor" />
          )}
          {running ? "Tạm dừng" : "Bắt đầu"}
        </button>
        <div className="card-tools">
          <button
            className="icon-button"
            title="Đặt lại"
            aria-label={`Đặt lại ${t.name}`}
            disabled={busy}
            onClick={() => onAction("reset")}
          >
            <RotateCcw size={16} />
          </button>
          <button
            className="icon-button"
            title="Chỉnh sửa"
            aria-label={`Sửa ${t.name}`}
            onClick={onEdit}
            disabled={busy}
          >
            <Pencil size={16} />
          </button>
          <button
            className="icon-button danger"
            title="Xóa"
            aria-label={`Xóa ${t.name}`}
            disabled={busy}
            onClick={() => onAction("delete")}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}
