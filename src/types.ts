export interface Timer {
  id: string;
  name: string;
  color: string;
  target_seconds: number;
  remaining_seconds: number;
  repeat_mode: "none" | "weekly";
  reset_day_of_week: number | null;
  last_reset_at: string | null;
  created_at: string;
}
export interface Session {
  id: string;
  timer_id: string;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
}
export interface Snapshot {
  timers: Timer[];
  sessions: Session[];
  running_id: string | null;
  selected_id: string | null;
  widget_visible: boolean;
  revision: number;
}
export type TimerInput = Pick<
  Timer,
  "name" | "color" | "target_seconds" | "repeat_mode" | "reset_day_of_week"
> & { id: string | null };
export const days = [
  "Chủ Nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];
export function clock(seconds: number) {
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function duration(seconds: number) {
  return seconds >= 3600
    ? `${Math.floor(seconds / 3600)} giờ ${Math.floor((seconds % 3600) / 60)} phút`
    : seconds >= 60
      ? `${Math.floor(seconds / 60)} phút ${seconds % 60} giây`
      : `${seconds} giây`;
}
