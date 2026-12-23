import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open, save, confirm } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  PanelsTopLeft,
  Plus,
  Timer as TimerIcon,
  History as HistoryIcon,
  ArrowUpRight,
  ShieldCheck,
  X,
} from "lucide-react";
import { useTimers } from "./useTimers";
import { duration, type Timer } from "./types";
import { TimerCard } from "./components/TimerCard";
import { TimerForm } from "./components/TimerForm";
import { History } from "./components/History";
import { Widget } from "./components/Widget";
export default function App() {
  const { state, error, setError, ready, busy, command } = useTimers();
  const [tab, setTab] = useState<"timers" | "history">("timers"),
    [editing, setEditing] = useState<Timer | null | undefined>(undefined),
    [importing, setImporting] = useState<string | null>(null),
    [ioBusy, setIoBusy] = useState(false),
    [notice, setNotice] = useState("");
  const locked = busy || ioBusy || !ready;
  if (new URLSearchParams(location.search).has("widget"))
    return (
      <Widget state={state} busy={locked} command={command} error={error} />
    );
  const spent = state.timers.reduce(
      (sum, t) => sum + t.target_seconds - t.remaining_seconds,
      0,
    ),
    remaining = state.timers.reduce((sum, t) => sum + t.remaining_seconds, 0),
    total = spent + remaining;
  async function action(t: Timer, action: string) {
    if (action === "delete" || action === "reset") {
      const ok = await confirm(
        action === "delete"
          ? `Xóa “${t.name}” và toàn bộ lịch sử của timer này?`
          : `Đặt lại “${t.name}” về thời lượng mục tiêu? Phiên hiện tại sẽ được lưu.`,
        {
          title: action === "delete" ? "Xóa timer" : "Đặt lại timer",
          kind: "warning",
          okLabel: "Xác nhận",
          cancelLabel: "Hủy",
        },
      );
      if (!ok) return;
    }
    await command("timer_action", { id: t.id, action });
  }
  async function exportData() {
    setIoBusy(true);
    try {
      const path = await save({
        defaultPath: `tempo-${new Date().toISOString().slice(0, 10)}.json`,
        filters: [{ name: "Tempo JSON", extensions: ["json"] }],
      });
      if (path) {
        const json = await invoke<string>("export_backup");
        await writeTextFile(path, json);
        setNotice(
          "Đã xuất bản sao lưu. Timer đang chạy đã được tạm dừng để lưu trọn phiên.",
        );
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setIoBusy(false);
    }
  }
  async function chooseImport() {
    setIoBusy(true);
    try {
      const path = await open({
        multiple: false,
        directory: false,
        filters: [{ name: "Tempo JSON", extensions: ["json"] }],
      });
      if (typeof path === "string") {
        const json = await readTextFile(path);
        if (json.length > 20 * 1024 * 1024)
          throw new Error("Tệp vượt quá giới hạn 20 MB");
        setImporting(json);
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setIoBusy(false);
    }
  }
  async function importData(mode: string) {
    if (importing === null) return;
    if (
      mode === "replace" &&
      !(await confirm(
        "Toàn bộ timer và lịch sử hiện tại sẽ được thay thế. Tiếp tục?",
        {
          title: "Ghi đè dữ liệu",
          kind: "warning",
          okLabel: "Ghi đè",
          cancelLabel: "Hủy",
        },
      ))
    )
      return;
    if (await command("import_backup", { json: importing, mode })) {
      setImporting(null);
      setNotice("Đã nhập dữ liệu. Các timer đang ở trạng thái tạm dừng.");
    }
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Tempo">
          <span className="brand-mark">
            <TimerIcon size={23} />
          </span>
          tempo<span className="brand-period">.</span>
        </a>
        <div className="sidebar-label">KHÔNG GIAN CÁ NHÂN</div>
        <nav>
          <button
            className={tab === "timers" ? "nav-item selected" : "nav-item"}
            onClick={() => setTab("timers")}
          >
            <TimerIcon size={18} />
            Quỹ thời gian
            <span className="nav-count">{state.timers.length}</span>
          </button>
          <button
            className={tab === "history" ? "nav-item selected" : "nav-item"}
            onClick={() => setTab("history")}
          >
            <HistoryIcon size={18} />
            Lịch sử phiên
          </button>
        </nav>
        <div className="sidebar-note">
          <span className="note-star">✳</span>
          <h3>
            Từng chút một,
            <br />
            đi được thật xa.
          </h3>
          <p>Dành thời gian cho những điều quan trọng với bạn.</p>
          <span className="note-line" />
        </div>
        <div className="local-label">
          <ShieldCheck size={16} />
          <span>
            Dữ liệu lưu trên thiết bị<small>Riêng tư. Luôn bên bạn.</small>
          </span>
        </div>
      </aside>
      <main>
        <header className="toolbar">
          <div className="breadcrumb">
            Không gian cá nhân <span>/</span>{" "}
            <strong>
              {tab === "timers" ? "Quỹ thời gian" : "Lịch sử phiên"}
            </strong>
          </div>
          <div className="toolbar-actions">
            <button
              className={
                state.widget_visible ? "widget-toggle on" : "widget-toggle"
              }
              disabled={locked}
              onClick={() =>
                void command("set_widget", { visible: !state.widget_visible })
              }
            >
              <PanelsTopLeft size={16} />
              <span>Widget</span>
              <i />
            </button>
            <span className="toolbar-divider" />
            <button
              className="icon-button"
              title="Export JSON"
              aria-label="Xuất JSON"
              disabled={locked}
              onClick={() => void exportData()}
            >
              <ArrowUpFromLine size={18} />
            </button>
            <button
              className="icon-button"
              title="Import JSON"
              aria-label="Nhập JSON"
              disabled={locked}
              onClick={() => void chooseImport()}
            >
              <ArrowDownToLine size={18} />
            </button>
          </div>
        </header>
        <div className="main-content">
          {error && (
            <div className="banner error" role="alert">
              <span>{error}</span>
              <button aria-label="Đóng thông báo" onClick={() => setError("")}>
                <X size={16} />
              </button>
            </div>
          )}
          {notice && (
            <div className="banner" role="status">
              <span>{notice}</span>
              <button aria-label="Đóng thông báo" onClick={() => setNotice("")}>
                <X size={16} />
              </button>
            </div>
          )}
          <div className="page-heading">
            <div>
              <div className="eyebrow">MAKE TIME FOR WHAT MATTERS</div>
              <h1>
                {tab === "timers"
                  ? "Thời gian cho điều bạn chọn."
                  : "Mỗi phiên đều có ý nghĩa."}
              </h1>
              <p>
                {tab === "timers"
                  ? "Chia nhỏ mục tiêu. Giữ nhịp tập trung. Tiến lên mỗi ngày."
                  : "Nhìn lại những khoảng thời gian bạn đã dành cho mình."}
              </p>
            </div>
            {tab === "timers" && (
              <button
                className="primary add-button"
                disabled={locked}
                onClick={() => setEditing(null)}
              >
                <Plus size={18} />
                Thêm Timer
              </button>
            )}
          </div>
          {tab === "timers" ? (
            <>
              <section className="summary">
                <div className="summary-item">
                  <span>ĐÃ TẬP TRUNG TRONG CÁC QUỸ</span>
                  <strong>
                    {duration(spent)}
                    <ArrowUpRight size={21} />
                  </strong>
                  <small>Mỗi phút đều tạo nên khác biệt</small>
                </div>
                <div className="summary-item">
                  <span>THỜI GIAN CÒN LẠI</span>
                  <strong>{duration(remaining)}</strong>
                  <small>Cho những điều bạn muốn làm</small>
                </div>
                <div className="summary-item summary-goal">
                  <div
                    className="goal-ring"
                    style={{
                      background: `conic-gradient(#b8ed84 ${total ? (spent / total) * 360 : 0}deg,#30332d 0deg)`,
                    }}
                  >
                    <span>
                      {total ? Math.round((spent / total) * 100) : 0}%
                    </span>
                  </div>
                  <div>
                    <span>TIẾN ĐỘ MỤC TIÊU</span>
                    <small>
                      {
                        state.timers.filter((t) => t.remaining_seconds === 0)
                          .length
                      }{" "}
                      / {state.timers.length} quỹ hoàn thành
                    </small>
                  </div>
                </div>
              </section>
              <div className="list-heading">
                <h2>
                  Các quỹ thời gian <span>{state.timers.length}</span>
                </h2>
                <div className="live-label">
                  <i className={state.running_id ? "live" : ""} />
                  {state.running_id
                    ? "Một việc mỗi lúc. Tập trung trọn vẹn."
                    : "Sẵn sàng khi bạn sẵn sàng"}
                </div>
              </div>
              <section className="timer-grid">
                {state.timers.map((t) => (
                  <TimerCard
                    key={t.id}
                    timer={t}
                    running={state.running_id === t.id}
                    busy={locked}
                    onAction={(a) =>
                      void action(t, a).catch((e) => setError(String(e)))
                    }
                    onEdit={() => setEditing(t)}
                  />
                ))}
                <button
                  className="new-card"
                  disabled={locked}
                  onClick={() => setEditing(null)}
                >
                  <span>
                    <Plus size={23} />
                  </span>
                  <strong>
                    {state.timers.length
                      ? "Thêm một mục tiêu mới"
                      : "Bắt đầu với quỹ đầu tiên"}
                  </strong>
                  <small>Một khoảng thời gian dành riêng cho bạn</small>
                </button>
              </section>
              <footer>
                <span>
                  <ShieldCheck size={14} />
                  {ready
                    ? "Tự động lưu mỗi 5 giây · SQLite local"
                    : "Đang kết nối backend…"}
                </span>
                <span>Chậm lại một chút. Tập trung hơn một chút.</span>
              </footer>
            </>
          ) : (
            <History state={state} />
          )}
        </div>
      </main>
      {editing !== undefined && (
        <TimerForm
          timer={editing}
          onClose={() => setEditing(undefined)}
          busy={busy}
          onSave={(input) => command("save_timer", { input })}
        />
      )}
      {importing !== null && (
        <div className="overlay">
          <section
            className="modal import-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-title"
          >
            <span className="eyebrow">SAO LƯU & KHÔI PHỤC</span>
            <h2 id="import-title">Nhập dữ liệu JSON</h2>
            <p className="muted">
              Dữ liệu sẽ được kiểm tra trước khi lưu. Phiên đang chạy sẽ tạm
              dừng.
            </p>
            <button
              disabled={busy}
              className="import-choice"
              onClick={() => void importData("merge")}
            >
              <strong>Gộp thêm</strong>
              <span>Giữ dữ liệu hiện có, bỏ qua ID trùng.</span>
            </button>
            <button
              disabled={busy}
              className="import-choice"
              onClick={() => void importData("replace")}
            >
              <strong>Ghi đè toàn bộ</strong>
              <span>Thay thế tất cả timer và lịch sử hiện tại.</span>
            </button>
            <button
              className="cancel-import"
              disabled={busy}
              onClick={() => setImporting(null)}
            >
              Hủy
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
