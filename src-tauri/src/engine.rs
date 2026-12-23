use crate::model::*;
use chrono::{DateTime, Datelike, Duration, Local, TimeZone, Utc};
use std::time::Instant;

#[derive(Clone)]
pub struct Running {
    pub id: String,
    pub timer_id: String,
    pub started_at: String,
    pub elapsed: i64,
    pub anchor: Instant,
}
#[derive(Clone, Default)]
pub struct Core {
    pub timers: Vec<Timer>,
    pub sessions: Vec<Session>,
    pub running: Option<Running>,
    pub selected_id: Option<String>,
    pub widget_visible: bool,
    pub revision: u64,
}
// First representable local time on reset day handles time zones that skip midnight.
pub fn week_start(now: DateTime<Local>, day: u32) -> DateTime<Local> {
    let date = now.date_naive()
        - Duration::days(((now.weekday().num_days_from_sunday() + 7 - day) % 7) as i64);
    let midnight = date.and_hms_opt(0, 0, 0).unwrap();
    for minute in 0..=1440 {
        if let Some(time) = Local
            .from_local_datetime(&(midnight + Duration::minutes(minute)))
            .earliest()
        {
            return time;
        }
    }
    now
}
impl Core {
    pub fn snapshot(&self) -> Snapshot {
        Snapshot {
            timers: self.timers.clone(),
            sessions: self.sessions.clone(),
            running_id: self.running.as_ref().map(|r| r.timer_id.clone()),
            selected_id: self.selected_id.clone(),
            widget_visible: self.widget_visible,
            revision: self.revision,
        }
    }
    pub fn advance(&mut self) -> Option<String> {
        let r = self.running.as_mut()?;
        let elapsed = r.anchor.elapsed().as_secs() as i64;
        if elapsed == 0 {
            return None;
        }
        r.anchor += std::time::Duration::from_secs(elapsed as u64);
        let t = self.timers.iter_mut().find(|t| t.id == r.timer_id)?;
        let used = elapsed.min(t.remaining_seconds);
        t.remaining_seconds -= used;
        r.elapsed += used;
        if t.remaining_seconds == 0 {
            let name = t.name.clone();
            self.finish();
            Some(name)
        } else {
            None
        }
    }
    pub fn finish(&mut self) {
        if let Some(r) = self.running.take() {
            if r.elapsed > 0 {
                // Monotonic duration stays valid even if the system clock is adjusted.
                let start = DateTime::parse_from_rfc3339(&r.started_at).unwrap();
                self.sessions.insert(
                    0,
                    Session {
                        id: r.id,
                        timer_id: r.timer_id,
                        started_at: r.started_at,
                        ended_at: (start + Duration::seconds(r.elapsed)).to_rfc3339(),
                        duration_seconds: r.elapsed,
                    },
                );
            }
        }
    }
    pub fn weekly(&mut self, now: DateTime<Local>) -> bool {
        let due: Vec<String> = self
            .timers
            .iter()
            .filter(|t| t.repeat_mode == "weekly")
            .filter(|t| {
                let boundary = week_start(now, t.reset_day_of_week.unwrap_or(1));
                t.last_reset_at
                    .as_ref()
                    .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
                    .map(|last| last < boundary)
                    .unwrap_or(true)
            })
            .map(|t| t.id.clone())
            .collect();
        if self
            .running
            .as_ref()
            .map(|r| due.contains(&r.timer_id))
            .unwrap_or(false)
        {
            self.finish();
        }
        for t in &mut self.timers {
            if due.contains(&t.id) {
                t.remaining_seconds = t.target_seconds;
                t.last_reset_at = Some(now.to_rfc3339());
            }
        }
        !due.is_empty()
    }
    pub fn action(&mut self, id: &str, action: &str) -> Result<(), String> {
        let index = self
            .timers
            .iter()
            .position(|t| t.id == id)
            .ok_or("Không tìm thấy timer")?;
        match action {
            "start" => {
                if self.running.as_ref().map(|r| r.timer_id.as_str()) == Some(id) {
                    return Ok(());
                }
                if self.timers[index].remaining_seconds == 0 {
                    return Err("Hãy reset timer trước khi chạy lại".into());
                }
                self.finish();
                self.selected_id = Some(id.to_owned());
                self.running = Some(Running {
                    id: uuid::Uuid::new_v4().to_string(),
                    timer_id: id.to_owned(),
                    started_at: Utc::now().to_rfc3339(),
                    elapsed: 0,
                    anchor: Instant::now(),
                });
            }
            "pause" | "reset" | "delete" => {
                if self.running.as_ref().map(|r| r.timer_id.as_str()) == Some(id) {
                    self.finish();
                }
                if action == "reset" {
                    self.timers[index].remaining_seconds = self.timers[index].target_seconds;
                    self.timers[index].last_reset_at = Some(Utc::now().to_rfc3339());
                }
                if action == "delete" {
                    self.timers.remove(index);
                    self.sessions.retain(|s| s.timer_id != id);
                    if self.selected_id.as_deref() == Some(id) {
                        self.selected_id = None;
                    }
                }
            }
            _ => return Err("Thao tác không hợp lệ".into()),
        }
        Ok(())
    }
    pub fn upsert(&mut self, input: TimerInput) -> Result<(), String> {
        let now = Utc::now().to_rfc3339();
        let mut t = Timer {
            id: input
                .id
                .clone()
                .unwrap_or_else(|| uuid::Uuid::new_v4().to_string()),
            name: input.name.trim().to_owned(),
            color: input.color,
            target_seconds: input.target_seconds,
            remaining_seconds: input.target_seconds,
            repeat_mode: input.repeat_mode,
            reset_day_of_week: input.reset_day_of_week,
            last_reset_at: Some(now.clone()),
            created_at: now,
        };
        validate_timer(&t)?;
        if input.id.is_some() {
            let index = self
                .timers
                .iter()
                .position(|old| old.id == t.id)
                .ok_or("Timer không còn tồn tại")?;
            if self.running.as_ref().map(|r| r.timer_id.as_str()) == Some(&t.id) {
                self.finish();
            }
            let old = &self.timers[index];
            let spent = old.target_seconds - old.remaining_seconds;
            t.remaining_seconds = (t.target_seconds - spent).max(0);
            t.created_at = old.created_at.clone();
            if t.repeat_mode == old.repeat_mode && t.reset_day_of_week == old.reset_day_of_week {
                t.last_reset_at = old.last_reset_at.clone();
            }
            self.timers[index] = t;
        } else {
            self.timers.push(t);
        }
        Ok(())
    }
    pub fn import(&mut self, b: Backup, mode: &str) -> Result<(), String> {
        b.validate()?;
        if !matches!(mode, "merge" | "replace") {
            return Err("Chế độ nhập không hợp lệ".into());
        }
        self.finish();
        if mode == "replace" {
            self.timers = b.timers;
            self.sessions = b.sessions;
            self.selected_id = None;
        } else {
            for t in b.timers {
                if !self.timers.iter().any(|old| old.id == t.id) {
                    self.timers.push(t);
                }
            }
            for s in b.sessions {
                if !self.sessions.iter().any(|old| old.id == s.id) {
                    self.sessions.push(s);
                }
            }
        }
        self.weekly(Local::now());
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn core() -> Core {
        let mut c = Core::default();
        for name in ["A", "B"] {
            c.upsert(TimerInput {
                id: None,
                name: name.into(),
                color: "#abcdef".into(),
                target_seconds: 60,
                repeat_mode: "none".into(),
                reset_day_of_week: None,
            })
            .unwrap();
        }
        c
    }
    #[test]
    fn switch_records_session_and_has_one_active() {
        let mut c = core();
        let a = c.timers[0].id.clone();
        let b = c.timers[1].id.clone();
        c.action(&a, "start").unwrap();
        c.running.as_mut().unwrap().anchor -= std::time::Duration::from_secs(7);
        c.advance();
        c.action(&b, "start").unwrap();
        assert_eq!(c.sessions[0].duration_seconds, 7);
        assert_eq!(c.timers[0].remaining_seconds, 53);
        assert_eq!(c.running.unwrap().timer_id, b);
    }
    #[test]
    fn completion_clamps_and_records_once() {
        let mut c = core();
        let id = c.timers[0].id.clone();
        c.action(&id, "start").unwrap();
        c.running.as_mut().unwrap().anchor -= std::time::Duration::from_secs(100);
        assert!(c.advance().is_some());
        assert_eq!(c.timers[0].remaining_seconds, 0);
        assert_eq!(c.sessions[0].duration_seconds, 60);
        c.advance();
        assert_eq!(c.sessions.len(), 1);
    }
    #[test]
    fn weekly_only_resets_once() {
        let mut c = core();
        c.timers[0].repeat_mode = "weekly".into();
        c.timers[0].reset_day_of_week = Some(1);
        c.timers[0].last_reset_at = Some("2020-01-01T00:00:00Z".into());
        c.timers[0].remaining_seconds = 2;
        assert!(c.weekly(Local::now()));
        assert_eq!(c.timers[0].remaining_seconds, 60);
        assert!(!c.weekly(Local::now()));
    }
    #[test]
    fn import_rejects_orphans_without_mutation() {
        let mut c = core();
        let b = Backup {
            version: 1,
            exported_at: Utc::now().to_rfc3339(),
            timers: vec![],
            sessions: vec![Session {
                id: uuid::Uuid::new_v4().to_string(),
                timer_id: "missing".into(),
                started_at: Utc::now().to_rfc3339(),
                ended_at: Utc::now().to_rfc3339(),
                duration_seconds: 0,
            }],
        };
        assert!(c.import(b, "replace").is_err());
        assert_eq!(c.timers.len(), 2);
    }
    #[test]
    fn checkpoint_recovers_without_offline_time() {
        let mut db = crate::db::Database::open(std::path::Path::new(":memory:")).unwrap();
        let mut c = core();
        let id = c.timers[0].id.clone();
        c.action(&id, "start").unwrap();
        c.running.as_mut().unwrap().anchor -= std::time::Duration::from_secs(5);
        c.advance();
        db.save(&c).unwrap();
        let recovered = db.load().unwrap();
        assert!(recovered.running.is_none());
        assert_eq!(
            recovered
                .timers
                .iter()
                .find(|t| t.id == id)
                .unwrap()
                .remaining_seconds,
            55
        );
        assert_eq!(recovered.sessions[0].duration_seconds, 5);
    }
    #[test]
    fn merge_skips_ids_and_replace_preserves_imported_metadata() {
        let mut c = core();
        let mut incoming = c.timers[0].clone();
        incoming.name = "Imported".into();
        incoming.created_at = "2021-01-01T00:00:00Z".into();
        let b = Backup {
            version: 1,
            exported_at: Utc::now().to_rfc3339(),
            timers: vec![incoming.clone()],
            sessions: vec![],
        };
        c.import(b.clone(), "merge").unwrap();
        assert_eq!(c.timers.len(), 2);
        assert_eq!(c.timers[0].name, "A");
        let mut db = crate::db::Database::open(std::path::Path::new(":memory:")).unwrap();
        db.save(&c).unwrap();
        c.import(b, "replace").unwrap();
        db.save(&c).unwrap();
        let loaded = db.load().unwrap();
        assert_eq!(loaded.timers.len(), 1);
        assert_eq!(loaded.timers[0].name, "Imported");
        assert_eq!(loaded.timers[0].created_at, incoming.created_at);
    }
    #[test]
    fn database_rolls_back_partial_write() {
        let mut db = crate::db::Database::open(std::path::Path::new(":memory:")).unwrap();
        let mut c = core();
        db.save(&c).unwrap();
        c.timers[0].name = "Must roll back".into();
        c.timers[1].remaining_seconds = -1;
        assert!(db.save(&c).is_err());
        let loaded = db.load().unwrap();
        assert!(loaded
            .timers
            .iter()
            .all(|t| t.name != "Must roll back" && t.remaining_seconds == 60));
    }
    #[test]
    fn edit_preserves_spent_time_and_reset_preserves_history() {
        let mut c = core();
        let id = c.timers[0].id.clone();
        c.action(&id, "start").unwrap();
        c.running.as_mut().unwrap().anchor -= std::time::Duration::from_secs(20);
        c.advance();
        c.upsert(TimerInput {
            id: Some(id.clone()),
            name: "Updated".into(),
            color: "#abcdef".into(),
            target_seconds: 90,
            repeat_mode: "none".into(),
            reset_day_of_week: None,
        })
        .unwrap();
        assert_eq!(c.timers[0].remaining_seconds, 70);
        assert!(c.running.is_none());
        assert_eq!(c.sessions[0].duration_seconds, 20);
        c.action(&id, "reset").unwrap();
        assert_eq!(c.timers[0].remaining_seconds, 90);
        assert_eq!(c.sessions.len(), 1);
        c.action(&id, "delete").unwrap();
        assert!(c.sessions.is_empty());
    }
    #[test]
    fn weekly_boundary_uses_configured_local_weekday() {
        for day in 0..7 {
            let now = Local::now();
            let boundary = week_start(now, day);
            assert_eq!(boundary.weekday().num_days_from_sunday(), day);
            assert!(boundary <= now);
            assert!((now - boundary).num_days() < 7);
        }
    }
}
