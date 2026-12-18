/* global document, localStorage -- dùng trong page.evaluate / waitForFunction (chạy trong trình duyệt) */
// Chụp màn hình giao diện React (trạng thái trống, phiên đang chạy có thẻ quyền, trình xem file, sidebar nhiều dự án) ở 1280 và 800 px.
//   SHOTS_URL (mặc định http://127.0.0.1:8790/)  server thử: CCDESK_PORT=8790 CCDESK_NO_WARMUP=1 ccdesk --no-open
//   SHOTS_OUT thư mục lưu ảnh (bắt buộc)
// /api/run và /api/run/attach bị chặn trong trình duyệt và trả stream giả lập: không gọi model, không tạo phiên.
// In "SHOTS: PASS <thư mục>" hoặc "SHOTS: FAIL …".
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
const URL = process.env.SHOTS_URL || "http://127.0.0.1:8790/";
const OUT = process.env.SHOTS_OUT;
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const log = (...a) => console.log("[shots]", ...a);
if (!OUT) {
  console.log("SHOTS: FAIL thiếu SHOTS_OUT");
  process.exit(2);
}
fs.mkdirSync(OUT, { recursive: true });
const DIR = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "ccdesk-e2e.shots-")));
fs.writeFileSync(path.join(DIR, "README.md"), "# Demo\n\nDự án mẫu để chụp màn hình CC Desk.\n\n- Chạy `npm test` để kiểm tra.\n");
fs.writeFileSync(path.join(DIR, "notes.md"), "# Ghi chú\n\n- README mô tả dự án mẫu\n- Lệnh kiểm tra: `npm test`\n");
fs.mkdirSync(path.join(DIR, "src"));
fs.writeFileSync(path.join(DIR, "src/app.ts"), 'export const hello = (name: string) => `Xin chào ${name}`;\n');
const NOTES = fs.readFileSync(path.join(DIR, "notes.md"), "utf8");
const ev = [
  { type: "run", run_id: "shot1", from: 0 },
  { type: "system", subtype: "init", model: "kr/claude-sonnet-5.5" },
  {
    type: "assistant",
    message: {
      content: [
        {
          type: "text",
          text: "## Kế hoạch\n\nTôi sẽ làm 3 bước:\n\n1. Đọc `README.md` để hiểu dự án\n2. Ghi tóm tắt vào `notes.md`\n3. Chạy `npm test` để kiểm tra",
        },
        { type: "tool_use", id: "t1", name: "Read", input: { file_path: `${DIR}/README.md` } },
      ],
    },
  },
  { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "t1", content: "# Demo" }] } },
  { type: "assistant", message: { content: [{ type: "tool_use", id: "t2", name: "Write", input: { file_path: `${DIR}/notes.md`, content: NOTES } }] } },
  { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "t2", content: "ok" }] } },
  { type: "assistant", message: { content: [{ type: "text", text: "Đã ghi notes.md. Giờ tôi chạy test." }] } },
  {
    type: "control_request",
    request_id: "p1",
    request: {
      subtype: "can_use_tool",
      tool_name: "Bash",
      input: { command: "npm test", description: "Chạy bộ test" },
      permission_suggestions: [{ type: "addRules", rules: [{ toolName: "Bash", ruleContent: "npm test" }] }],
    },
  },
];
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(e.message));
await page.route("**/api/run/attach**", (r) => r.fulfill({ status: 200, contentType: "application/x-ndjson", body: "" }));
await page.route("**/api/run", (r) =>
  r.fulfill({ status: 200, contentType: "application/x-ndjson", body: ev.map((e) => JSON.stringify(e)).join("\n") + "\n" }),
);
const shoot = async (name) => {
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, `${name}-1280.png`) });
  await page.setViewportSize({ width: 800, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, `${name}-800.png`) });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(300);
  log(name);
};
// Sidebar với nhiều dự án: /api/sessions, /api/runs, /api/usage giả lập (1 phiên đang chạy, 1 chờ quyền, 1 lỗi).
async function shootSidebar() {
  const now = Date.now() / 1000;
  const H = "/Users/demo/Desktop/workspace";
  const S = (id, cwd, title, agoMin) => ({ id, cwd: `${H}/${cwd}`, title, mtime: now - agoMin * 60, size: 1000 });
  const sessions = [
    S("aaaaaaaa-0001", "cc-desk", "Thiết kế lại sidebar: nhóm theo dự án, trạng thái lượt chạy", 2),
    S("aaaaaaaa-0002", "paymenthub-checkout-web", "Sửa lỗi QR code không hiện trên màn thanh toán", 6),
    S("aaaaaaaa-0003", "cc-desk", "Thêm footer chi phí AI hôm nay", 45),
    S("aaaaaaaa-0004", "rsa-ecom-web", "Review MR NTSALES-6551 trước khi merge vào ci", 80),
    S("aaaaaaaa-0005", "paymenthub-checkout-web", "Viết test cho usePaymentSession", 200),
    S("aaaaaaaa-0006", "cc-desk", "Giải thích kiến trúc app.py và luồng /api/run", 60 * 26),
    S("aaaaaaaa-0007", "workspace-web", "Cập nhật template MR feature/fixbug/release", 60 * 30),
    S("aaaaaaaa-0008", "rsa-ecom-web", "Trace log prod đơn 8074… bị huỷ GHN", 60 * 50),
    S("aaaaaaaa-0009", "cc-desk", "Đổi tên chip 9router thành AI sẵn sàng", 60 * 72),
    S("aaaaaaaa-0010", "ghi-chu-ca-nhan", "Tóm tắt cuộc họp sprint planning tuần này", 60 * 24 * 9),
    S("aaaaaaaa-0011", "paymenthub-checkout-web", "Port bảng màu tenant sang tokens.css", 60 * 24 * 3),
    S("aaaaaaaa-0012", "cc-desk", "Phiên Kiro tự động", 60 * 5),
  ];
  sessions[11].kind = "worker";
  const runs = [
    { run_id: "r1", session_id: "aaaaaaaa-0001", cwd: sessions[0].cwd, source: "web", running: true, events: 9, asks: [], started: now - 90 },
    {
      run_id: "r2", session_id: "aaaaaaaa-0002", cwd: sessions[1].cwd, source: "web", running: true, events: 4, started: now - 300,
      asks: [{ request_id: "p1", request: { subtype: "can_use_tool", tool_name: "Bash", input: { command: "npm test" } } }],
    },
    { run_id: "r3", session_id: "aaaaaaaa-0004", cwd: sessions[3].cwd, source: "web", running: false, events: 20, asks: [], started: now - 900, ended: now - 800, code: 1, error: true },
  ];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  await p.addInitScript(() => localStorage.setItem("ccdesk.v2.projectsOpen", "true")); // mục Dự án mặc định thu gọn
  p.on("pageerror", (e) => pageErrors.push(e.message));
  await p.route("**/api/sessions", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(sessions) }));
  await p.route("**/api/runs**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(runs) }));
  await p.route("**/api/usage", (r) =>
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ kiro: { cost: 37.42, requests: 812, prompt_tokens: 41200000, limit: 50 } }) }),
  );
  await p.goto(URL, { waitUntil: "domcontentloaded" });
  await p.locator('[data-status="ask"]').first().waitFor({ timeout: 15000 });
  await p.locator('[data-status="run"]').first().waitFor();
  await p.locator('[data-status="error"]').first().waitFor();
  await p.getByTestId("ai-cost").waitFor();
  await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(OUT, "sidebar-1280.png") });
  await p.locator('[data-session-id="aaaaaaaa-0003"]').hover();
  await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(OUT, "sidebar-hover-1280.png") });
  await p.mouse.move(900, 400);
  await p.setViewportSize({ width: 800, height: 900 });
  await p.waitForTimeout(300);
  await p.getByRole("button", { name: "Lịch sử phiên" }).click();
  await p.getByRole("dialog", { name: "Lịch sử phiên" }).waitFor();
  await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(OUT, "sidebar-800.png") });
  await ctx.close();
  log("sidebar");
}
let ok = false;
try {
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.getByText("Bắt đầu trong 3 bước").waitFor({ timeout: 15000 });
  // chip trạng thái AI (cũ: "9router …", mới: "AI sẵn sàng" / "Chưa kết nối AI" / "Lỗi kết nối AI") = đã tải /api/agent-models
  await page
    .waitForFunction(() => /9router|kết nối AI|AI sẵn sàng/.test(document.querySelector("header")?.textContent || ""), null, { timeout: 10000 })
    .catch(() => log("không thấy chip trạng thái AI"));
  await page.waitForTimeout(500); // danh sách phiên
  await shoot("empty");
  await page.getByRole("button", { name: "Phiên mới" }).first().click();
  const pathBox = page.getByLabel("Đường dẫn thư mục");
  const dialog = page.getByRole("dialog");
  await page.waitForFunction(() => !!document.querySelector('[aria-label="Đường dẫn thư mục"]')?.value);
  await dialog.getByText("Đang tải…").waitFor({ state: "detached" });
  for (let i = 0; ; i++) {
    await pathBox.fill(DIR);
    await pathBox.press("Enter");
    const got = await page
      .waitForFunction((d) => document.querySelector('[aria-label="Đường dẫn thư mục"]')?.value === d, DIR, { timeout: 5000 })
      .then(() => true, () => false);
    if (got) break;
    if (i >= 2) throw new Error("hộp chọn thư mục không nhận đường dẫn");
  }
  await dialog.getByText("Đang tải…").waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Dùng thư mục này" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  const ta = page.getByLabel("Nhập yêu cầu");
  await ta.fill("Đọc README, ghi notes.md rồi chạy test");
  await ta.press("ControlOrMeta+Enter");
  await page.locator('[data-perm][data-state="pending"]').waitFor({ timeout: 15000 });
  await shoot("chat");
  if (!(await page.getByTestId("viewer").count())) await page.getByLabel("Trình xem file").click();
  await page.getByRole("tab", { name: /File AI đã sửa/ }).click();
  await page.getByTestId("viewer-list-touched").locator('[data-entry="notes.md"]').click();
  await page.getByTestId("file-body").waitFor({ timeout: 10000 });
  await shoot("viewer");
  await shootSidebar();
  if (pageErrors.length) throw new Error(`lỗi JS trong trang: ${pageErrors.join(" | ")}`);
  ok = true;
  console.log(`SHOTS: PASS ${OUT}`);
} catch (e) {
  await page.screenshot({ path: path.join(OUT, "fail.png") }).catch(() => {});
  console.log(`SHOTS: FAIL ${e instanceof Error ? e.message : e}`);
} finally {
  await browser.close();
  fs.rmSync(DIR, { recursive: true, force: true });
}
process.exit(ok ? 0 : 1);
