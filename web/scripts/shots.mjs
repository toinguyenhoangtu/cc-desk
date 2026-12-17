/* global document -- dùng trong page.evaluate / waitForFunction (chạy trong trình duyệt) */
// Chụp màn hình giao diện React (trạng thái trống, phiên đang chạy có thẻ quyền, trình xem file) ở 1280 và 800 px.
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
