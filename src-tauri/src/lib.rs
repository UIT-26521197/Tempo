mod db;
mod engine;
mod model;
use db::Database;
use engine::Core;
use model::*;
use std::{sync::Mutex, time::Duration};
use tauri::{Emitter, Manager, State};
use tauri_plugin_notification::NotificationExt;

struct Store {
    db: Database,
    core: Core,
}
type Shared = Mutex<Store>;
fn publish(app: &tauri::AppHandle, c: &Core) {
    let _ = app.emit("timer-state", c.snapshot());
}
fn completed(app: &tauri::AppHandle, name: Option<String>) {
    if let Some(name) = name {
        let notification = app
            .notification()
            .builder()
            .title("Đã hoàn thành quỹ thời gian")
            .body(format!("{name} đã về 00:00:00."));
        #[cfg(target_os = "windows")]
        let notification = notification.sound("ms-winsoundevent:Notification.Default");
        #[cfg(target_os = "linux")]
        let notification = notification.sound("complete");
        let _ = notification.show();
        let _ = app.emit("timer-completed", name);
    }
}
fn mutate<F>(app: &tauri::AppHandle, state: &Shared, f: F) -> Result<Snapshot, String>
where
    F: FnOnce(&mut Core) -> Result<(), String>,
{
    let mut s = state.lock().map_err(|_| "Không thể khóa dữ liệu")?;
    let mut next = s.core.clone();
    let done = next.advance();
    next.weekly(chrono::Local::now());
    f(&mut next)?;
    next.revision += 1;
    s.db.save(&next)?;
    s.core = next;
    publish(app, &s.core);
    completed(app, done);
    Ok(s.core.snapshot())
}
#[tauri::command]
fn get_state(state: State<Shared>) -> Result<Snapshot, String> {
    Ok(state
        .lock()
        .map_err(|_| "Không thể đọc dữ liệu")?
        .core
        .snapshot())
}
#[tauri::command]
fn timer_action(
    app: tauri::AppHandle,
    state: State<Shared>,
    id: String,
    action: String,
) -> Result<Snapshot, String> {
    mutate(&app, &state, |c| c.action(&id, &action))
}
#[tauri::command]
fn save_timer(
    app: tauri::AppHandle,
    state: State<Shared>,
    input: TimerInput,
) -> Result<Snapshot, String> {
    mutate(&app, &state, |c| c.upsert(input))
}
#[tauri::command]
fn export_backup(app: tauri::AppHandle, state: State<Shared>) -> Result<String, String> {
    let s = mutate(&app, &state, |c| {
        c.finish();
        Ok(())
    })?;
    serde_json::to_string_pretty(&Backup {
        version: 1,
        exported_at: chrono::Utc::now().to_rfc3339(),
        timers: s.timers,
        sessions: s.sessions,
    })
    .map_err(|e| e.to_string())
}
#[tauri::command]
fn import_backup(
    app: tauri::AppHandle,
    state: State<Shared>,
    json: String,
    mode: String,
) -> Result<Snapshot, String> {
    if json.len() > 20 * 1024 * 1024 {
        return Err("Tệp vượt quá giới hạn 20 MB".into());
    }
    let backup: Backup =
        serde_json::from_str(&json).map_err(|e| format!("JSON không hợp lệ: {e}"))?;
    mutate(&app, &state, |c| c.import(backup, &mode))
}
#[tauri::command]
fn set_widget(
    app: tauri::AppHandle,
    state: State<Shared>,
    visible: bool,
) -> Result<Snapshot, String> {
    let window = app
        .get_webview_window("widget")
        .ok_or("Không tìm thấy widget")?;
    if visible {
        window.show()
    } else {
        window.hide()
    }
    .map_err(|e| e.to_string())?;
    let mut s = state.lock().map_err(|_| "Không thể khóa dữ liệu")?;
    s.core.widget_visible = visible;
    s.core.revision += 1;
    publish(&app, &s.core);
    Ok(s.core.snapshot())
}
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            get_state,
            timer_action,
            save_timer,
            export_backup,
            import_backup,
            set_widget
        ])
        .setup(|app| {
            let path = app.path().app_data_dir()?;
            std::fs::create_dir_all(&path)?;
            let mut db =
                Database::open(&path.join("tempo.sqlite3")).map_err(std::io::Error::other)?;
            let mut core = db.load().map_err(std::io::Error::other)?;
            core.weekly(chrono::Local::now());
            db.save(&core).map_err(std::io::Error::other)?;
            app.manage(Mutex::new(Store { db, core }));
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                let mut ticks = 0u64;
                loop {
                    std::thread::sleep(Duration::from_secs(1));
                    ticks += 1;
                    let state = handle.state::<Shared>();
                    let Ok(mut s) = state.lock() else { break };
                    let mut next = s.core.clone();
                    let done = next.advance();
                    let reset = if ticks % 60 == 0 {
                        next.weekly(chrono::Local::now())
                    } else {
                        false
                    };
                    if ticks % 5 == 0 || done.is_some() || reset {
                        if let Err(e) = s.db.save(&next) {
                            let _ =
                                handle.emit("storage-error", format!("Không lưu được SQLite: {e}"));
                            continue;
                        }
                    }
                    next.revision += 1;
                    s.core = next;
                    publish(&handle, &s.core);
                    completed(&handle, done);
                }
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "widget" {
                    api.prevent_close();
                    let _ =
                        set_widget(window.app_handle().clone(), window.state::<Shared>(), false);
                } else {
                    api.prevent_close();
                    match mutate(window.app_handle(), &window.state::<Shared>(), |c| {
                        c.finish();
                        Ok(())
                    }) {
                        Ok(_) => window.app_handle().exit(0),
                        Err(e) => {
                            let _ = window.emit(
                                "storage-error",
                                format!("Chưa đóng ứng dụng vì chưa lưu được: {e}"),
                            );
                        }
                    }
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("Không thể khởi động Tempo")
        .run(|app, event| {
            if let tauri::RunEvent::ExitRequested { api, .. } = event {
                if let Err(e) = mutate(app, &app.state::<Shared>(), |c| {
                    c.finish();
                    Ok(())
                }) {
                    api.prevent_exit();
                    let _ = app.emit("storage-error", e);
                }
            }
        });
}
