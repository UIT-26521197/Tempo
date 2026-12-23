import { useState } from "react";
import { History as HistoryIcon } from "lucide-react";
import { duration, type Snapshot } from "../types";
export function History({ state }: { state: Snapshot }) {
  const [timer, setTimer] = useState(""),
    [date, setDate] = useState("");
  const start = date ? new Date(`${date}T00:00:00`) : null;
  if (start) {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  }
  const end = start ? new Date(start) : null;
  if (end) end.setDate(end.getDate() + 7);
  const sessions = state.sessions
    .filter(
      (s) =>
        (!timer || s.timer_id === timer) &&
        (!start ||
          (new Date(s.started_at) >= start && new Date(s.started_at) < end!)),
    )
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  const format = (s: string) =>
    new Date(s).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  return (
    <section>
      <div className="history-filters">
        <label>
          Timer
          <select value={timer} onChange={(e) => setTimer(e.target.value)}>
            <option value="">Tất cả timer</option>
            {state.timers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tuần chứa ngày
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        {date && <button onClick={() => setDate("")}>Bỏ lọc tuần</button>}
        <span className="muted">
          {sessions.length} phiên ·{" "}
          {duration(sessions.reduce((sum, s) => sum + s.duration_seconds, 0))}
        </span>
      </div>
      {sessions.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>TIMER</th>
                <th>BẮT ĐẦU</th>
                <th>KẾT THÚC</th>
                <th>THỜI LƯỢNG</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => {
                const t = state.timers.find((t) => t.id === s.timer_id);
                return (
                  <tr key={s.id}>
                    <td>
                      <i
                        className="history-dot"
                        style={{ background: t?.color }}
                      />
                      {t?.name ?? "Timer đã xóa"}
                    </td>
                    <td>{format(s.started_at)}</td>
                    <td>{format(s.ended_at)}</td>
                    <td className="tabular-nums">
                      {duration(s.duration_seconds)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <HistoryIcon size={32} />
          <h3>Chưa có phiên làm việc</h3>
          <p>Mỗi lần tạm dừng hoặc hoàn thành, một phiên sẽ được lưu ở đây.</p>
        </div>
      )}
    </section>
  );
}
