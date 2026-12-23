use crate::{
    engine::{Core, Running},
    model::{Session, Timer},
};
use rusqlite::{params, Connection};
use std::{path::Path, time::Instant};

pub struct Database(Connection);
impl Database {
    pub fn open(path: &Path) -> Result<Self, String> {
        let conn = Connection::open(path).map_err(|e| e.to_string())?;
        conn.execute_batch(include_str!("schema.sql"))
            .map_err(|e| e.to_string())?;
        Ok(Self(conn))
    }
    pub fn load(&self) -> Result<Core, String> {
        let mut core = Core::default();
        let mut q=self.0.prepare("SELECT id,name,color,target_seconds,remaining_seconds,repeat_mode,reset_day_of_week,last_reset_at,created_at FROM timers").map_err(|e|e.to_string())?;
        core.timers = q
            .query_map([], |r| {
                Ok(Timer {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    color: r.get(2)?,
                    target_seconds: r.get(3)?,
                    remaining_seconds: r.get(4)?,
                    repeat_mode: r.get(5)?,
                    reset_day_of_week: r.get(6)?,
                    last_reset_at: r.get(7)?,
                    created_at: r.get(8)?,
                })
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;
        let mut q=self.0.prepare("SELECT id,timer_id,started_at,ended_at,duration_seconds FROM sessions ORDER BY started_at DESC").map_err(|e|e.to_string())?;
        core.sessions = q
            .query_map([], |r| {
                Ok(Session {
                    id: r.get(0)?,
                    timer_id: r.get(1)?,
                    started_at: r.get(2)?,
                    ended_at: r.get(3)?,
                    duration_seconds: r.get(4)?,
                })
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;
        core.selected_id = core
            .sessions
            .iter()
            .max_by_key(|s| {
                chrono::DateTime::parse_from_rfc3339(&s.started_at)
                    .ok()
                    .map(|date| date.timestamp())
            })
            .map(|s| s.timer_id.clone());
        // Recover a crash from the last atomic checkpoint, without counting offline time.
        let mut q=self.0.prepare("SELECT id,timer_id,started_at,duration_seconds FROM active_session WHERE singleton=1").map_err(|e|e.to_string())?;
        let active = q
            .query_map([], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, String>(2)?,
                    r.get::<_, i64>(3)?,
                ))
            })
            .map_err(|e| e.to_string())?
            .next()
            .transpose()
            .map_err(|e| e.to_string())?;
        if let Some((id, timer_id, started_at, elapsed)) = active {
            core.selected_id = Some(timer_id.clone());
            core.running = Some(Running {
                id,
                timer_id,
                started_at,
                elapsed,
                anchor: Instant::now(),
            });
            core.finish();
        }
        Ok(core)
    }
    pub fn save(&mut self, c: &Core) -> Result<(), String> {
        self.save_inner(c).map_err(|e| e.to_string())
    }
    fn save_inner(&mut self, c: &Core) -> rusqlite::Result<()> {
        let tx = self.0.transaction()?;
        let ids = serde_json::to_string(&c.timers.iter().map(|t| &t.id).collect::<Vec<_>>())
            .expect("serializable IDs");
        tx.execute(
            "DELETE FROM timers WHERE id NOT IN (SELECT value FROM json_each(?1))",
            [ids],
        )?;
        for t in &c.timers {
            tx.execute("INSERT INTO timers VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9) ON CONFLICT(id) DO UPDATE SET name=excluded.name,color=excluded.color,target_seconds=excluded.target_seconds,remaining_seconds=excluded.remaining_seconds,repeat_mode=excluded.repeat_mode,reset_day_of_week=excluded.reset_day_of_week,last_reset_at=excluded.last_reset_at,created_at=excluded.created_at",params![t.id,t.name,t.color,t.target_seconds,t.remaining_seconds,t.repeat_mode,t.reset_day_of_week,t.last_reset_at,t.created_at])?;
        }
        let ids = serde_json::to_string(&c.sessions.iter().map(|s| &s.id).collect::<Vec<_>>())
            .expect("serializable IDs");
        tx.execute(
            "DELETE FROM sessions WHERE id NOT IN (SELECT value FROM json_each(?1))",
            [ids],
        )?;
        for s in &c.sessions {
            tx.execute("INSERT INTO sessions VALUES (?1,?2,?3,?4,?5) ON CONFLICT(id) DO UPDATE SET timer_id=excluded.timer_id,started_at=excluded.started_at,ended_at=excluded.ended_at,duration_seconds=excluded.duration_seconds",params![s.id,s.timer_id,s.started_at,s.ended_at,s.duration_seconds])?;
        }
        tx.execute("DELETE FROM active_session", [])?;
        if let Some(r) = &c.running {
            tx.execute(
                "INSERT INTO active_session VALUES (1,?1,?2,?3,?4)",
                params![r.id, r.timer_id, r.started_at, r.elapsed],
            )?;
        }
        tx.commit()
    }
}
