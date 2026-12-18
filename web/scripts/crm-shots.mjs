/* global location -- dùng trong page.evaluate (chạy trong trình duyệt) */
// Chụp #/design, #/dashboard, #/board (board + list) ở 1280 và 800 px. Dashboard/Board dùng dữ liệu giả lập (route Playwright) trừ bộ "real".
//   SHOTS_URL (mặc định http://127.0.0.1:8790/)   SHOTS_OUT thư mục lưu ảnh (bắt buộc)
// In "CRM-SHOTS: PASS <thư mục>" hoặc "CRM-SHOTS: FAIL …".
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
const URL = (process.env.SHOTS_URL || "http://127.0.0.1:8790/").replace(/#.*$/, "");
const OUT = process.env.SHOTS_OUT;
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
if (!OUT) {
  console.log("CRM-SHOTS: FAIL thiếu SHOTS_OUT");
  process.exit(2);
}
fs.mkdirSync(OUT, { recursive: true });
const now = Date.now() / 1000;
const H = "/Users/demo/Desktop/workspace";
const S = (id, cwd, title, agoMin) => ({ id, cwd: `${H}/${cwd}`, title, mtime: now - agoMin * 60, size: 1000 });
const sessions = [
  S("aaaaaaaa-0001", "cc-desk", "Thiết kế lại sidebar theo nhóm dự án", 2),
  S("aaaaaaaa-0002", "paymenthub-checkout-web", "Sửa lỗi QR code không hiện", 6),
  S("aaaaaaaa-0003", "cc-desk", "Thêm footer chi phí AI hôm nay", 45),
  S("aaaaaaaa-0004", "rsa-ecom-web", "Review MR NTSALES-6551", 80),
  S("aaaaaaaa-0005", "paymenthub-checkout-web", "Viết test cho usePaymentSession", 200),
  S("aaaaaaaa-0006", "cc-desk", "Giải thích kiến trúc app.py", 60 * 26),
];
const runs = [
  { run_id: "r1", session_id: sessions[0].id, cwd: sessions[0].cwd, source: "web", running: true, events: 9, asks: [], started: now - 90 },
  {
    run_id: "r2", session_id: sessions[1].id, cwd: sessions[1].cwd, source: "web", running: true, events: 4, started: now - 300,
    asks: [{ request_id: "p1", request: { subtype: "can_use_tool", tool_name: "Bash", input: { command: "npm test" } } }],
  },
  { run_id: "r3", session_id: sessions[3].id, cwd: sessions[3].cwd, source: "web", running: false, events: 20, asks: [], started: now - 900, ended: now - 800, code: 1, error: true },
];
const days = Array.from({ length: 14 }, (_, i) => {
  const d = new Date(Date.now() - (13 - i) * 86400000);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const req = [40, 62, 18, 0, 0, 75, 90, 55, 70, 33, 81, 64, 97, 51][i];
  return { date, kiro_cost: req * 0.31, kiro_requests: req, kiro_prompt_tokens: req * 52000, runs: Math.round(req / 9) };
});
const stats = {
  days,
  models: [{ model: "kr/claude-sonnet-5.5", requests: 410, cost: 128.4 }, { model: "kr/claude-haiku-4.5", requests: 220, cost: 30.2 }],
  approvals: { allow: 31, deny: 4, top: [{ key: "Bash", allow: 18, deny: 3 }, { key: "Write", allow: 9, deny: 1 }] },
  router: { kiro_cost: 158.6, kiro_requests: 630 },
};
const json = (body) => (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const errors = [];
async function open(mock) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  if (mock) {
    await p.route("**/api/sessions", json(sessions));
    await p.route("**/api/runs**", json(runs));
    await p.route("**/api/usage", json({ kiro: { cost: days[13].kiro_cost, requests: days[13].kiro_requests, prompt_tokens: days[13].kiro_prompt_tokens, limit: 50 } }));
    await p.route("**/api/stats**", json(stats));
  }
  return { ctx, p };
}
async function shoot(p, name, hash) {
  await p.evaluate((h) => { location.hash = h; }, hash);
  await p.waitForTimeout(1200);
  for (const [w, h] of [[1280, 800], [800, 900]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(OUT, `${name}-${w}.png`), fullPage: false });
  }
  await p.setViewportSize({ width: 1280, height: 800 });
}
let ok = false;
try {
  const m = await open(true);
  await m.p.goto(URL, { waitUntil: "domcontentloaded" });
  await m.p.getByText("Bắt đầu trong 3 bước").waitFor({ timeout: 15000 });
  await shoot(m.p, "design", "#/design");
  await shoot(m.p, "dashboard", "#/dashboard");
  await shoot(m.p, "board", "#/board");
  await shoot(m.p, "board-list", "#/board?view=list");
  await m.ctx.close();
  const r = await open(false);
  await r.p.goto(URL, { waitUntil: "domcontentloaded" });
  await r.p.waitForTimeout(1500);
  await shoot(r.p, "dashboard-real", "#/dashboard");
  await r.ctx.close();
  if (errors.length) throw new Error(`lỗi JS trong trang: ${errors.join(" | ")}`);
  ok = true;
  console.log(`CRM-SHOTS: PASS ${OUT}`);
} catch (e) {
  console.log(`CRM-SHOTS: FAIL ${e instanceof Error ? e.message : e}`);
} finally {
  await browser.close();
}
process.exit(ok ? 0 : 1);
