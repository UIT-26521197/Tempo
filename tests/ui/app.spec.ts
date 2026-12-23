import { test, expect } from "@playwright/test";

// UI contract tests: IPC is mocked here only. Rust + SQLite are tested separately.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.isTauri = true;
    const names = ["Lập trình", "Tiếng Anh", "Đọc sách", "Vận động"];
    let state: any = {
      revision: 1,
      running_id: "timer-0",
      selected_id: "timer-0",
      widget_visible: false,
      sessions: [
        {
          id: "session-1",
          timer_id: "timer-1",
          started_at: "2026-11-12T09:00:00+07:00",
          ended_at: "2026-11-12T09:30:00+07:00",
          duration_seconds: 1800,
        },
      ],
      timers: names.map((name, i) => ({
        id: `timer-${i}`,
        name,
        color: ["#b8ed84", "#9bafff", "#f1bd79", "#7ad4cd"][i],
        target_seconds: 36000,
        remaining_seconds: [28542, 18000, 35000, 36000][i],
        repeat_mode: i === 3 ? "none" : "weekly",
        reset_day_of_week: 1,
        last_reset_at: "2026-11-09T00:00:00+07:00",
        created_at: "2026-11-09T00:00:00+07:00",
      })),
    };
    let nextId = 0;
    const callbacks = new Map<number, Function>();
    const listeners = new Map<string, Set<number>>();
    w.__TAURI_INTERNALS__ = {
      transformCallback: (fn: Function) => {
        const id = ++nextId;
        callbacks.set(id, fn);
        return id;
      },
      invoke: async (cmd: string, args: any) => {
        if (cmd === "plugin:event|listen") {
          if (!listeners.has(args.event)) listeners.set(args.event, new Set());
          listeners.get(args.event)!.add(args.handler);
          return args.handler;
        }
        if (cmd === "plugin:event|unlisten") {
          listeners.get(args.event)?.delete(args.eventId);
          return;
        }
        if (cmd === "plugin:dialog|confirm") return true;
        if (cmd === "plugin:dialog|message") return "Xác nhận";
        if (cmd === "timer_action") {
          state.running_id = args.action === "start" ? args.id : null;
          if (args.action === "delete")
            state.timers = state.timers.filter((t: any) => t.id !== args.id);
          if (args.action === "reset") {
            const t = state.timers.find((t: any) => t.id === args.id);
            t.remaining_seconds = t.target_seconds;
          }
        }
        if (cmd === "save_timer") {
          const input = args.input;
          const existing = state.timers.findIndex(
            (t: any) => t.id === input.id,
          );
          const t = {
            ...input,
            id: input.id ?? "new-timer",
            remaining_seconds: input.target_seconds,
            created_at: new Date().toISOString(),
            last_reset_at: new Date().toISOString(),
          };
          if (existing < 0) state.timers.push(t);
          else state.timers[existing] = t;
        }
        if (cmd === "set_widget") state.widget_visible = args.visible;
        state.revision++;
        return structuredClone(state);
      },
    };
    w.__TAURI_EVENT_PLUGIN_INTERNALS__ = {
      unregisterListener: (_: string, id: number) => callbacks.delete(id),
    };
    w.testEmit = (event: string, payload: any) => {
      for (const id of listeners.get(event) ?? [])
        callbacks.get(id)?.({ event, payload });
    };
  });
});

test("dashboard, create, edit, start, pause and delete", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator(".timer-card")).toHaveCount(4);
  await expect(page.locator(".running .countdown")).toHaveText("07:55:42");
  await page.screenshot({ path: "artifacts/dashboard.png", fullPage: true });
  await page.getByRole("button", { name: "Thêm Timer", exact: true }).click();
  await page.getByLabel("Tên timer").fill("Thiết kế sản phẩm");
  await page.getByLabel("Giờ", { exact: true }).fill("2");
  await page.screenshot({ path: "artifacts/timer-form.png" });
  await page.getByRole("button", { name: "Tạo timer", exact: true }).click();
  const card = page
    .locator(".timer-card")
    .filter({ has: page.getByRole("heading", { name: "Thiết kế sản phẩm" }) });
  await expect(card).toContainText("02:00:00");
  await card.getByRole("button", { name: "Bắt đầu", exact: true }).click();
  await expect(page.locator(".running")).toHaveCount(1);
  await card.getByRole("button", { name: "Tạm dừng", exact: true }).click();
  await expect(page.locator(".running")).toHaveCount(0);
  await card
    .getByRole("button", { name: "Sửa Thiết kế sản phẩm", exact: true })
    .click();
  await page.getByLabel("Tên timer").fill("Thiết kế");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await page.getByRole("button", { name: "Xóa Thiết kế", exact: true }).click();
  await expect(page.locator(".timer-card")).toHaveCount(4);
  expect(errors).toEqual([]);
});

test("history filters and backend errors", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Lịch sử phiên", exact: true })
    .click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page
    .getByRole("combobox", { name: "Timer", exact: true })
    .selectOption("timer-0");
  await expect(page.getByText("Chưa có phiên làm việc")).toBeVisible();
  await page
    .getByRole("combobox", { name: "Timer", exact: true })
    .selectOption("");
  await page.getByLabel("Tuần chứa ngày").fill("2026-10-01");
  await expect(page.locator("tbody tr")).toHaveCount(0);
  await page.getByRole("button", { name: "Bỏ lọc tuần" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.evaluate(() =>
    (window as any).testEmit("storage-error", "Kiểm tra lỗi ghi dữ liệu"),
  );
  await expect(page.getByRole("alert")).toContainText(
    "Kiểm tra lỗi ghi dữ liệu",
  );
});

test("widget controls and compact viewport", async ({ page }) => {
  await page.setViewportSize({ width: 260, height: 84 });
  await page.goto("/?widget=1");
  await expect(page.locator(".widget-time")).toHaveText("07:55:42");
  await page.screenshot({ path: "artifacts/widget.png", omitBackground: true });
  await page.getByRole("button", { name: "Tạm dừng", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Bắt đầu", exact: true }),
  ).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    260,
  );
});

test("minimum desktop width has no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 760, height: 580 });
  await page.goto("/");
  await expect(page.locator(".timer-card")).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    760,
  );
});
