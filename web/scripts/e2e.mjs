/* global window, document, localStorage -- dùng trong page.evaluate / waitForFunction (chạy trong trình duyệt) */
// E2E thật: giao diện React → app.py → claude → 9router.
//   E2E_URL   (mặc định http://127.0.0.1:8777/)  server thử, chạy bằng: CCDESK_PORT=8777 CCDESK_NO_WARMUP=1 ccdesk --no-open
//   E2E_DIR   thư mục trống cho phiên mới (tuỳ chọn; bỏ trống → tự tạo $TMPDIR/ccdesk-e2e.XXXX).
//             Tên phải bắt đầu bằng "ccdesk-e2e." để server gắn kind "test" và ẩn phiên khỏi danh sách.
//   E2E_MODEL id model trên 9router, khác ANTHROPIC_MODEL (bỏ trống → tự chọn một id khác mặc định)
// In "E2E: PASS" hoặc "E2E: FAIL …", chụp màn hình vào /tmp/ccdesk-e2e.png. Không in token.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
const URL = process.env.E2E_URL || "http://127.0.0.1:8777/";
const DIR_IN = process.env.E2E_DIR;
const SHOT = "/tmp/ccdesk-e2e.png";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PREFERRED = ["kr/claude-haiku-4.5", "kr/claude-haiku-5.5", "cu/claude-4.5-haiku", "cu/gpt-5.3-codex"];
const log = (...a) => console.log("[e2e]", ...a);
if (DIR_IN) fs.mkdirSync(DIR_IN, { recursive: true });
const DIR = fs.realpathSync(DIR_IN || fs.mkdtempSync(path.join(os.tmpdir(), "ccdesk-e2e."))); // /tmp → /private/tmp trên macOS
if (!path.basename(DIR).startsWith("ccdesk-e2e."))
  log(`cảnh báo: ${DIR} không bắt đầu bằng "ccdesk-e2e." → phiên thử sẽ hiện trong danh sách phiên`);
// đường dẫn tuyệt đối: có model ghi nhầm "hello.md" vào thư mục phiên ~/.claude/projects/…
const PROMPT = `Tạo file ${DIR}/hello.md có nội dung "# Xin chào" rồi trả lời OK`;
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
// mục "Dự án" ở sidebar mặc định thu gọn; mở sẵn để kiểm tra danh sách phiên trong sidebar
await page.addInitScript(() => localStorage.setItem("ccdesk.v2.projectsOpen", "true"));
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(e.message));
page.on("console", (m) => m.type() === "error" && log("console.error:", m.text().slice(0, 300)));
let ok = false;
try {
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.getByText("Bắt đầu trong 3 bước").waitFor({ timeout: 15000 });
  log("onboarding hiện");
  // danh sách model đúng như giao diện thấy (token đọc trong trang, không in ra)
  const agent = await page.evaluate(async () => {
    const r = await fetch("/api/agent-models", { headers: { "X-Token": window.__CCDESK__.token } });
    return r.json();
  });
  if (!agent.via_router) throw new Error("server không nối 9router (via_router=false)");
  let model = process.env.E2E_MODEL || "";
  if (!model) model = PREFERRED.find((m) => agent.models.includes(m) && m !== agent.default_model) || agent.models.find((m) => m !== agent.default_model);
  if (!agent.models.includes(model)) throw new Error(`E2E_MODEL ${model} không có trong /api/agent-models`);
  if (model === agent.default_model) throw new Error(`E2E_MODEL trùng ANTHROPIC_MODEL (${model})`);
  log(`9router ${agent.base_url}: ${agent.models.length} model, mặc định ${agent.default_model}, chọn ${model}`);
  // phiên mới trong thư mục thử
  await page.getByRole("button", { name: "Phiên mới" }).first().click();
  const pathBox = page.getByLabel("Đường dẫn thư mục");
  const dialog = page.getByRole("dialog");
  // chờ hộp thoại tải xong thư mục ban đầu, không thì kết quả tải đó ghi đè đường dẫn vừa gõ
  await page.waitForFunction(() => !!document.querySelector('[aria-label="Đường dẫn thư mục"]')?.value);
  await dialog.getByText("Đang tải…").waitFor({ state: "detached" });
  for (let i = 0; ; i++) {
    await pathBox.fill(DIR);
    await pathBox.press("Enter");
    const got = await page
      .waitForFunction((d) => document.querySelector('[aria-label="Đường dẫn thư mục"]')?.value === d, DIR, { timeout: 5000 })
      .then(() => true, () => false);
    if (got) break;
    if (i >= 2) throw new Error("hộp chọn thư mục không nhận đường dẫn thử");
  }
  await dialog.getByText("Đang tải…").waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Dùng thư mục này" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  log("thư mục:", DIR);
  // chế độ hỏi mọi quyền → claude phải xin phép khi ghi file
  await page.getByLabel("Chế độ quyền").click();
  await page.getByRole("option", { name: "Hỏi mọi quyền (như terminal)" }).click();
  // chọn model 9router
  await page.getByTestId("model-picker").click();
  await page.getByPlaceholder("Tìm model…").fill(model);
  await page.locator(`[data-model="${model}"]`).click();
  await page.waitForFunction((m) => document.querySelector('[data-testid="model-picker"]')?.textContent?.includes(m), model);
  log("đã chọn mode + model");
  const ta = page.getByLabel("Nhập yêu cầu");
  await ta.fill(PROMPT);
  await ta.press("ControlOrMeta+Enter");
  log("đã gửi, chờ thẻ quyền…");
  // trả lời "1" cho mọi thẻ quyền cho tới khi lượt chạy xong
  const deadline = Date.now() + 240000;
  let answered = 0;
  let firstCardBy = Date.now() + 180000;
  for (;;) {
    if (Date.now() > deadline) throw new Error("quá 240 s chưa xong");
    const status = (await page.getByTestId("run-status").textContent({ timeout: 100 }).catch(() => "")) || "";
    if (/Xong|Lỗi/.test(status) && !(await page.locator('[data-perm][data-state="pending"]').count())) break;
    const card = page.locator('[data-perm][data-state="pending"]').first();
    if (await card.count()) {
      const tool = (await card.textContent())?.slice(0, 80).replace(/\s+/g, " ");
      await card.locator("button").first().focus();
      await page.keyboard.press("1");
      await page.locator(`[data-perm="${await card.getAttribute("data-perm")}"][data-state="done"]`).waitFor({ timeout: 10000 });
      answered++;
      log(`thẻ quyền #${answered} → 1 (${tool})`);
      continue;
    }
    if (!answered && Date.now() > firstCardBy) throw new Error("quá 180 s không thấy thẻ quyền");
    await page.waitForTimeout(500);
  }
  if (!answered) throw new Error("không có thẻ quyền nào");
  const status = (await page.getByTestId("run-status").textContent()) || "";
  log("trạng thái:", status);
  if (!status.includes("Xong")) throw new Error(`lượt chạy không xong: ${status}`);
  if (!status.includes(`Model: ${model}`)) throw new Error(`status không báo Model: ${model}`);
  const disk = fs.readFileSync(path.join(DIR, "hello.md"), "utf8");
  if (!disk.includes("Xin chào")) throw new Error("hello.md trên đĩa không có 'Xin chào'");
  // xem file qua "File AI đã sửa"
  if (!(await page.getByTestId("viewer").count())) await page.getByLabel("Trình xem file").click();
  await page.getByRole("tab", { name: /File AI đã sửa/ }).click();
  await page.getByTestId("viewer-list-touched").locator('[data-entry="hello.md"]').click();
  await page.getByTestId("file-body").getByText("Xin chào").waitFor({ timeout: 10000 });
  log("viewer hiện hello.md");
  // phiên thử không được làm rối danh sách phiên của người dùng
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText("Bắt đầu trong 3 bước").waitFor({ timeout: 15000 });
  await page.waitForFunction(() => {
    const a = document.querySelector("aside");
    return !!a && (!!a.querySelector("[data-session-id]") || /Chưa có phiên/.test(a.textContent || ""));
  }, null, { timeout: 15000 });
  if (path.basename(DIR).startsWith("ccdesk-e2e.") && (await page.locator(`[data-cwd="${DIR}"]`).count()) > 0)
    throw new Error("phiên E2E vẫn hiện trong danh sách");
  log("phiên thử đã ẩn khỏi danh sách");
  if (pageErrors.length) throw new Error(`lỗi JS trong trang: ${pageErrors.join(" | ")}`);
  ok = true;
  console.log(`E2E: PASS model=${model} permissions=${answered}`);
} catch (e) {
  console.log(`E2E: FAIL ${e instanceof Error ? e.message : e}`);
} finally {
  await page.screenshot({ path: SHOT, fullPage: false }).catch(() => {});
  log("ảnh:", SHOT);
  await browser.close();
}
process.exit(ok ? 0 : 1);
