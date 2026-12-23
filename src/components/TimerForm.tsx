import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { days, type Timer, type TimerInput } from "../types";
const colors = [
  "#b8ed84",
  "#9bafff",
  "#f1bd79",
  "#df9ce7",
  "#7ad4cd",
  "#f28f98",
];
export function TimerForm({
  timer,
  onClose,
  onSave,
  busy,
}: {
  timer: Timer | null;
  onClose: () => void;
  onSave: (input: TimerInput) => Promise<boolean>;
  busy: boolean;
}) {
  const [name, setName] = useState(timer?.name ?? ""),
    [color, setColor] = useState(timer?.color ?? colors[0]),
    [hours, setHours] = useState(
      Math.floor((timer?.target_seconds ?? 3600) / 3600),
    ),
    [minutes, setMinutes] = useState(
      Math.floor(((timer?.target_seconds ?? 3600) % 3600) / 60),
    ),
    [repeat, setRepeat] = useState(timer?.repeat_mode ?? "weekly"),
    [day, setDay] = useState(timer?.reset_day_of_week ?? 1),
    [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    const target = hours * 3600 + minutes * 60;
    if (target <= 0 || target > 31536000) {
      setError("Nhập thời lượng từ 1 phút đến 8760 giờ.");
      return;
    }
    if (
      await onSave({
        id: timer?.id ?? null,
        name,
        color,
        target_seconds: target,
        repeat_mode: repeat,
        reset_day_of_week: repeat === "weekly" ? day : null,
      })
    )
      onClose();
  }
  return (
    <div
      className="overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="form-title"
        onKeyDown={(e) => {
          if (e.key === "Escape" && !busy) onClose();
        }}
      >
        <div className="section-heading">
          <div>
            <span className="eyebrow">QUỸ THỜI GIAN CỦA BẠN</span>
            <h2 id="form-title">
              {timer ? "Chỉnh sửa timer" : "Tạo một khoảng tập trung"}
            </h2>
          </div>
          <button
            className="icon-button"
            aria-label="Đóng"
            onClick={onClose}
            disabled={busy}
          >
            <X size={20} />
          </button>
        </div>
        <form onSubmit={submit}>
          <label>
            Tên timer
            <input
              autoFocus
              required
              maxLength={100}
              placeholder="Ví dụ: Học một điều mới"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>Màu nhận diện</label>
          <div className="color-options">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                className={color === c ? "swatch selected" : "swatch"}
                style={{ background: c }}
                aria-label={`Chọn màu ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
              />
            ))}
            <input
              aria-label="Màu tùy chọn"
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
          </div>
          <div className="form-row">
            <label>
              Giờ
              <input
                type="number"
                min="0"
                max="8760"
                step="1"
                required
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
              />
            </label>
            <label>
              Phút
              <input
                type="number"
                min="0"
                max="59"
                step="1"
                required
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
              />
            </label>
          </div>
          <label>
            Chu kỳ
            <select
              value={repeat}
              onChange={(e) => setRepeat(e.target.value as "weekly" | "none")}
            >
              <option value="weekly">Lặp lại hàng tuần</option>
              <option value="none">Không lặp lại</option>
            </select>
          </label>
          {repeat === "weekly" && (
            <label>
              Đặt lại vào 00:00 mỗi
              <select
                value={day}
                onChange={(e) => setDay(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <option key={d} value={d}>
                    {days[d]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <p className="muted small">
            {timer
              ? "Lưu sẽ tạm dừng timer này. Thời gian đã dùng được giữ lại khi đổi mục tiêu."
              : "Bạn có thể tạm dừng bất cứ lúc nào và tiếp tục vào ngày mai."}
          </p>
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button type="button" onClick={onClose} disabled={busy}>
              Hủy
            </button>
            <button className="primary" disabled={busy} type="submit">
              {busy ? "Đang lưu…" : timer ? "Lưu thay đổi" : "Tạo timer"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
