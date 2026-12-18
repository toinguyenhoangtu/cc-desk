# CC Desk

Giao diện web nhẹ cho Claude Code, chạy trên máy anh. Python stdlib, không cần `pip install`, không cần build.

```
cc-desk/
├── app.py               # server: lịch sử, chạy claude, viewer, điều phối AI
├── providers.py         # provider AI: gemini, openai-compatible (9router, OpenRouter, LM Studio…), elevenlabs
├── index.html           # giao diện cũ (không framework, mở ở /legacy)
├── web/                 # giao diện mới React (Vite + TypeScript + Tailwind/shadcn), build ra web/dist
├── config.example.json  # cấu hình mẫu, copy thành config.json (hoặc dùng nút ⚙)
├── tests/test_app.py    # test tích hợp stdlib: python3 -m unittest discover -s tests -v
└── docs/
    ├── PLAN.md          # mục tiêu, phạm vi, lộ trình, rủi ro
    ├── ARCHITECTURE.md  # kiến trúc, luồng, API nội bộ, bảo mật
    ├── CONFIG.md        # cấu hình provider/tác vụ, thêm provider mới, xử lý lỗi
    └── TEST-REPORT.md   # kết quả test gần nhất
```

## Chạy

```bash
cd cc-desk
python3 app.py          # tự mở http://myclaudecode.localhost:8765
```

- Phải chạy từ terminal mà anh gõ `claude` được. App gọi lại đúng lệnh đó, nên dùng luôn tài khoản đang đăng nhập.
- Đổi port bằng `CCDESK_PORT=9000 python3 app.py`, đổi tên bằng `CCDESK_HOST=cc.localhost python3 app.py`. Tên `*.localhost` tự trỏ về máy mình, không cần sửa `/etc/hosts`; `http://127.0.0.1:8765` vẫn dùng được.
- **Địa chỉ đẹp `https://myclaudecode/`** (có ổ khoá, đủ tính năng kể cả 🎤): chạy 1 lần trong Terminal
  `sudo bash scripts/setup-https.sh` (hoặc `… setup-https.sh claude.test` để đặt tên khác), rồi chạy lại `python3 app.py`.
  Script thêm 1 dòng vào `/etc/hosts` và tin cậy một CA riêng chỉ hợp lệ cho đúng tên đó (khoá CA bị xoá sau khi ký).
  Gỡ: `sudo bash scripts/setup-https.sh --uninstall`. `http://myclaudecode/` tự chuyển sang https; `http://127.0.0.1:8765` vẫn dùng được.
  Lần đầu macOS có thể hỏi "cho Python nhận kết nối đến": bấm **Từ chối** cũng được, app chỉ phục vụ chính máy này.
- Alias tiện dùng: `alias ccd="python3 ~/MyProjects/cc-desk/app.py"`.

## Giao diện mới (React)
Giao diện mới nằm trong `web/` (React 19, TypeScript, Vite, Tailwind với component kiểu shadcn, design token của paymenthub). Build một lần ra `web/dist`, `app.py` phục vụ ở `/`. Thư mục build không commit.

Cần Node 20+ và npm.
```bash
cd web
npm install
npm run build      # tsc + vite build → web/dist
cd .. && python3 app.py
```
- Chưa build thì `/` tự dùng giao diện cũ, `python3 app.py` chạy như trước.
- `/legacy` luôn là giao diện cũ (`index.html`), còn đủ các tính năng giao diện mới chưa có (podcast/TTS, ghi âm họp, worker, tài khoản…).
- `npm run dev` build lại `web/dist` mỗi khi sửa code (tải lại trang để thấy).
- Các trang: `#/` (chat), `#/dashboard` (Tổng quan), `#/board` (Bảng phiên, `?view=list` cho dạng danh sách), `#/design` (bộ design system). Dashboard đọc `GET /api/stats` mới của `app.py`: cần khởi động lại server sau khi cập nhật, nếu không trang chỉ hiện thông báo khởi động lại.
- Kiểm tra: `npm run typecheck`, `npm run lint`, `npm test` (vitest), `npm run e2e` (chạy thật qua trình duyệt, xem dưới).

### Chạy với 9router
Cho lệnh `claude` trỏ vào 9router trước khi mở CC Desk. `app.py` chuyển nguyên các biến này cho mọi lượt chạy `claude`:
```bash
export ANTHROPIC_BASE_URL=http://localhost:20128
export ANTHROPIC_AUTH_TOKEN=<key 9router của anh>
export ANTHROPIC_MODEL=kr/claude-sonnet-5.5   # model mặc định, tuỳ chọn
python3 app.py
```
Dùng script khởi động tự đặt các biến này (như `ccdesk`) cũng được. Thanh trên cùng hiện `9router ✓ <host>` khi router trả lời, hoặc `⚠ Chưa nối 9router` khi chưa có `ANTHROPIC_BASE_URL`.

### Chọn model
Ô chọn model dưới khung nhập lấy danh sách model 9router trả về ở `/v1/models` (qua `GET /api/agent-models`), chia nhóm Kiro (`kr/`), Cursor (`cu/`) và Khác. Id đã chọn được gửi nguyên văn thành `claude --model <id>`, nên 9router nhận đúng model đó. "Mặc định" không gửi model, khi đó dùng `ANTHROPIC_MODEL`. Không có 9router thì chỉ có alias của claude (`sonnet`, `opus`, `haiku`). Chế độ quyền và model được nhớ theo từng thư mục dự án.

### Kiểm tra đầu-cuối
```bash
CCDESK_PORT=8777 CCDESK_NO_WARMUP=1 python3 app.py --no-open &   # kèm các biến 9router ở trên
cd web && E2E_URL=http://127.0.0.1:8777/ E2E_DIR=$(mktemp -d /tmp/ccdesk-e2e.XXXX) E2E_MODEL=kr/claude-haiku-4.5 npm run e2e
```
Script dùng playwright-core điều khiển Google Chrome của máy: tạo phiên trong `E2E_DIR`, chọn "Hỏi mọi quyền" và `E2E_MODEL`, nhờ claude ghi `hello.md`, cho phép thẻ quyền bằng phím `1`, kiểm tra dòng trạng thái báo `Model: <E2E_MODEL>`, rồi mở file ở tab "File AI đã sửa". In `E2E: PASS` hoặc `E2E: FAIL …` và lưu ảnh `/tmp/ccdesk-e2e.png`. Mỗi lần chạy tốn ít token router và thêm 1 phiên vào `~/.claude/projects`.

## Tính năng

| Nhu cầu | Cách dùng |
|---|---|
| Lịch sử Claude Code | Cột trái đọc từ `~/.claude/projects`. Bấm một phiên để xem lại, gõ tiếp là `--resume` đúng phiên đó. Nút **+ Mới** để mở phiên ở thư mục khác. |
| Chọn nhiều phiên | Nút **☑** (hoặc **⌘/Ctrl + click**, **Shift + click** chọn cả đoạn). Thanh dưới danh sách: **🧩 Gộp tóm tắt** 2–5 phiên cùng chủ đề (AI kiểm tra chủ đề, khác chủ đề thì báo lỗi kèm chủ đề từng phiên; bản tóm tắt lưu ở `~/.ccdesk/merges/`, có nút **Phiên mới từ tóm tắt**), **🗑 Xoá** chuyển phiên vào Thùng rác (thư mục *CC Desk - phiên đã xoá*), có **Hoàn tác**. Phiên đang chạy không xoá được. |
| Tìm trong lịch sử | Ô lọc khớp tiêu đề/thư mục ngay, từ 2 ký tự thì tìm luôn trong **nội dung** hội thoại, kèm đoạn trích. |
| Xem file | Cột phải: md (kèm mermaid), html, svg, xlsx/xls/csv, ảnh, pdf, code. Chỉ xem, có Copy, Nguồn, Tải. Tab **File Claude đã sửa**; file đang xem tự reload khi Claude ghi. |
| Ô nhập | Textarea bình thường, **⌘/Ctrl + Enter** để gửi. **↑/↓** gọi lại prompt cũ (ở ô trống hoặc khi con trỏ ở đầu). |
| `/` và `@` | Gõ `/` ở đầu prompt để chọn lệnh/skill (có mô tả; lúc mở app, server tự hỏi `claude` danh sách skill bằng `/context` (không tốn token, không lưu phiên)), `@` để chọn file/thư mục trong dự án (khớp mờ). ↑↓ chọn, Tab/Enter chèn, Esc đóng. `/clear` (phiên mới) và `/model opus` chạy ngay trong app. |
| Hạn mức gói | Cạnh dòng trạng thái: **% còn lại** của phiên 5 giờ và của tuần, kèm giờ làm mới (rê chuột xem chi tiết, cả hạn mức riêng Opus/Sonnet nếu có). Cập nhật sau mỗi lượt chạy (từ `rate_limit_event`), tự hỏi lại `claude /usage` khi cũ quá 10 phút hoặc khi bấm vào; lệnh này không tốn token. |
| Tiến trình | Trong lúc chạy: chữ hiện dần theo token, dòng trạng thái *✻ Đang chạy Bash: …* kèm thời gian + token, tool chuyển ✓/✗, có khối "∴ suy nghĩ". **Esc** để dừng. |
| Bố cục | Mặc định 2 cột bên rộng bằng nhau, khung chat ở giữa rộng nhất. Kéo mép danh sách phiên / viewer / thanh dưới danh sách file để đổi kích thước (nhấp đúp = mặc định). **«** hoặc **⌘/Ctrl+B** thu gọn danh sách phiên, **▾** thu gọn danh sách file. Kích thước được nhớ. |
| Đính kèm | **Dán** hoặc **kéo-thả** ảnh/file vào ô nhập: lưu vào `<dự án>/.ccdesk/uploads/` và chèn đường dẫn để Claude đọc. |
| Nhớ theo dự án | Chế độ quyền + model được nhớ riêng cho từng thư mục. |
| **Alt + E** | Mở ngay file Claude vừa sửa gần nhất trong viewer. |
| 🔊 Nghe | Trên mỗi câu trả lời hoặc file đang xem. Bôi đen thì chỉ đọc đoạn đó. Tải được .wav. |
| 🎧 Podcast | Nút 🎧 trên đầu phiên (hoặc **🎧 Từ đây** trên một câu trả lời) đọc nối tiếp các câu trả lời, có ⏮ ⏭ ■. |
| 🎬 Video | AI viết kịch bản slide → đọc từng slide → trình duyệt ghi .mp4/.webm có phụ đề. Chọn **16:9 / 9:16**, theme **tối / sáng**; sơ đồ mermaid trong nội dung thành slide sơ đồ. |
| 🎤 Nói | Bấm để ghi, bấm lại để dừng. Văn bản được chèn tại vị trí con trỏ. |

## AI phụ trợ: nhiều provider

Bấm **⚙** để:
- thêm provider: `gemini`, `elevenlabs` (TTS/STT giọng Việt), hoặc `openai` cho mọi endpoint kiểu OpenAI như **9router** (`http://localhost:20128/v1`),
- chọn provider + model cho từng tác vụ (**viết kịch bản**, **nói → chữ**, **đọc**),
- bấm **↻** để tải danh sách model của provider.

Ví dụ: Hermes qua 9router viết kịch bản, Gemini đọc và chép lời. Chi tiết, ví dụ và cách thêm loại provider mới (ElevenLabs…) xem [docs/CONFIG.md](docs/CONFIG.md).

Config bản cũ (chỉ có `gemini_api_key`) được tự chuyển sang dạng mới khi mở app.

## Quyền của Claude Code

Giống terminal: khi Claude cần quyền (chạy lệnh, sửa file ngoài dự án, dùng MCP…), khung chat hiện thẻ **🔐** với lệnh/diff cụ thể:

- **Cho phép** (phím `1` hoặc Enter), **Luôn cho phép** (`2`, lưu quy tắc Claude gợi ý vào `.claude/settings.local.json` của dự án), **Từ chối** (`3` hoặc Esc, có thể kèm chỉ dẫn cho Claude).
- Tab trình duyệt đổi tiêu đề thành "🔐 Cần cho phép" khi đang chờ.

Chế độ ở ô dưới prompt: **Tự sửa file · hỏi khi chạy lệnh** (mặc định), **Hỏi mọi quyền** (như terminal), **Plan**, **Bỏ qua mọi quyền** (không hỏi gì). `allowed_tools` trong `config.json` vẫn dùng được để khỏi hỏi các lệnh quen.

**Claude in Chrome** được bật sẵn (`--chrome`); tắt trong ⚙ nếu không dùng. Cần extension Claude in Chrome đang kết nối.

Kỹ thuật: `claude -p --input-format stream-json --permission-prompt-tool stdio`; CLI gửi `control_request can_use_tool`, CC Desk chuyển lên UI và trả `control_response` qua `/api/permission`.

## Hôm nay · theo dõi nền · tự học (extras.py, 30/11/2026)

- **🏠 Hôm nay** (`/api/today`, tự mở trên iPhone PWA và khi bấm thông báo xin quyền): giao việc nhanh 1 câu (+ hẹn giờ),
  chờ anh duyệt (Cho phép / Luôn / Từ chối, kèm "đã cho phép N lần"), đang chạy, theo dõi nền, hẹn giờ, hạn mức + ngữ cảnh 7 ngày, phiên hôm nay, báo cáo tuần.
- **Theo dõi nền** — MCP `watch_start / watch_list / watch_stop`: `cmd` (lệnh kiểm tra), `run` (lượt CC Desk / Kiro), `ai` (Haiku hỏi qua MCP).
  Xong / lỗi → Web Push + đánh thức phiên (`wake_run=$CCDESK_RUN_ID`). Thay cho poll `worker_wait`. Dữ liệu `~/.ccdesk/watches.json`.
- **Giao việc nhanh** `POST /api/quick {text, mode, at}`: tên chủ đề ghim → phiên ghim; mã ticket → phiên gần nhất có ticket; "làm PROJ-…" → skill trong `quick.ticket_skill` (nếu cấu hình). Hẹn giờ ở `~/.ccdesk/queue.json`.
- **Ngữ cảnh**: nén ở `compact.lead_window` (160k); phiên >60k mà prompt nói ticket mới → nhắc mở phiên mới.
- **Báo cáo tuần** `~/.ccdesk/reviews/YYYY-MM-DD.md` (CN 20:00, không tốn token): lỗi tool lặp lại, chỗ anh phải sửa Claude, quyền hay cho phép, bài học Kiro.
  "Nhờ Claude đề xuất" → Claude chỉ đề xuất sửa skill / CLAUDE.md vào `*-de-xuat.md`, không tự sửa.
- Lùi bản: `~/.ccdesk/bak/{app.py,index.html}.20261130-extras`. Log lỗi vòng nền: `~/.ccdesk/extras.log`.

## Ghi âm cuộc họp (tuỳ chọn)

`scripts/meeting/` dùng whisper.cpp chạy local. Model không nằm trong repo, tải về `scripts/meeting/models/`:

```bash
mkdir -p scripts/meeting/models
curl -L -o scripts/meeting/models/ggml-large-v3-turbo.bin \
  https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo.bin
curl -L -o scripts/meeting/models/ggml-silero-v5.1.2.bin \
  https://huggingface.co/ggml-org/whisper-vad/resolve/main/ggml-silero-v5.1.2.bin
```

Biến môi trường: `MEETING_ROOT` (nơi lưu, mặc định `~/meetings`), `MEETING_PROMPT` (từ vựng gợi ý cho whisper).

## Ghi chú

- Video ghi theo thời gian thực, cần giữ tab đang hiển thị.
- Chỉ nghe `127.0.0.1`, token ngẫu nhiên mỗi lần chạy, từ chối domain lạ. File html/svg do AI sinh được mở trong sandbox.
- API key chỉ nằm trong `config.json` (quyền 600) hoặc biến môi trường, không gửi xuống trình duyệt.
- Phiên tạo từ web là phiên Claude Code bình thường, nên `claude --resume` ở terminal vẫn thấy.
- Python cài từ python.org trên macOS không có sẵn chứng chỉ CA: app tự lấy từ `certifi` hoặc keychain hệ thống, không cần chạy `Install Certificates.command`.
- Nên thêm `.ccdesk/` vào `.gitignore` của dự án nếu hay đính kèm ảnh.
- Sau khi cập nhật code phải **tắt và chạy lại `app.py`**. Nếu server đang chạy là bản cũ, giao diện sẽ báo ngay ở đầu khung chat.
- `.init-cache.json` (cạnh `config.json`) lưu danh sách lệnh/skill Claude báo ở lần chạy gần nhất để gợi ý `/`.
