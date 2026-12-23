use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Timer {
    pub id: String,
    pub name: String,
    pub color: String,
    pub target_seconds: i64,
    pub remaining_seconds: i64,
    pub repeat_mode: String,
    pub reset_day_of_week: Option<u32>,
    pub last_reset_at: Option<String>,
    pub created_at: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Session {
    pub id: String,
    pub timer_id: String,
    pub started_at: String,
    pub ended_at: String,
    pub duration_seconds: i64,
}
#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Backup {
    pub version: u32,
    pub exported_at: String,
    pub timers: Vec<Timer>,
    pub sessions: Vec<Session>,
}
#[derive(Clone, Serialize)]
pub struct Snapshot {
    pub timers: Vec<Timer>,
    pub sessions: Vec<Session>,
    pub running_id: Option<String>,
    pub selected_id: Option<String>,
    pub widget_visible: bool,
    pub revision: u64,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct TimerInput {
    pub id: Option<String>,
    pub name: String,
    pub color: String,
    pub target_seconds: i64,
    pub repeat_mode: String,
    pub reset_day_of_week: Option<u32>,
}
pub fn validate_timer(t: &Timer) -> Result<(), String> {
    uuid::Uuid::parse_str(&t.id).map_err(|_| "ID timer không hợp lệ")?;
    if t.name.trim().is_empty() || t.name.chars().count() > 100 {
        return Err("Tên cần có 1–100 ký tự".into());
    }
    if t.color.len() != 7
        || !t.color.starts_with('#')
        || !t.color[1..].bytes().all(|c| c.is_ascii_hexdigit())
    {
        return Err("Màu không hợp lệ".into());
    }
    if t.target_seconds <= 0
        || t.target_seconds > 31536000
        || t.remaining_seconds < 0
        || t.remaining_seconds > t.target_seconds
    {
        return Err("Thời lượng không hợp lệ (tối đa 8760 giờ)".into());
    }
    if !matches!(t.repeat_mode.as_str(), "none" | "weekly")
        || (t.repeat_mode == "weekly" && !matches!(t.reset_day_of_week, Some(0..=6)))
    {
        return Err("Chu kỳ không hợp lệ".into());
    }
    chrono::DateTime::parse_from_rfc3339(&t.created_at).map_err(|_| "Ngày tạo không hợp lệ")?;
    if let Some(v) = &t.last_reset_at {
        chrono::DateTime::parse_from_rfc3339(v).map_err(|_| "Ngày reset không hợp lệ")?;
    }
    Ok(())
}
impl Backup {
    pub fn validate(&self) -> Result<(), String> {
        use std::collections::HashSet;
        if self.version != 1 {
            return Err("Phiên bản sao lưu không hỗ trợ".into());
        }
        chrono::DateTime::parse_from_rfc3339(&self.exported_at)
            .map_err(|_| "Ngày xuất không hợp lệ")?;
        let mut ids = HashSet::new();
        let mut sessions = HashSet::new();
        for t in &self.timers {
            validate_timer(t)?;
            if !ids.insert(&t.id) {
                return Err("ID timer bị trùng trong tệp".into());
            }
        }
        for s in &self.sessions {
            uuid::Uuid::parse_str(&s.id).map_err(|_| "ID phiên không hợp lệ")?;
            let start = chrono::DateTime::parse_from_rfc3339(&s.started_at)
                .map_err(|_| "Ngày bắt đầu không hợp lệ")?;
            let end = chrono::DateTime::parse_from_rfc3339(&s.ended_at)
                .map_err(|_| "Ngày kết thúc không hợp lệ")?;
            if !ids.contains(&s.timer_id)
                || !sessions.insert(&s.id)
                || s.duration_seconds < 0
                || end < start
                || s.duration_seconds > (end - start).num_seconds()
            {
                return Err("Phiên làm việc không hợp lệ".into());
            }
        }
        Ok(())
    }
}
