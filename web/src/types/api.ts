// Hình dạng dữ liệu trả về từ app.py (xem docs/ARCHITECTURE.md §4)

export interface BootConfig {
  home: string;
  claude: boolean;
  ai: Record<string, unknown>;
  api: number;
}

export interface SessionSummary {
  id: string;
  title: string;
  cwd: string;
  mtime: number; // giây
  size?: number;
  kind?: "eval" | "worker" | "test" | string;
  snippet?: string;
  hits?: number;
}

export interface SessionMessage {
  role: "user" | "assistant" | "tool";
  text?: string;
  name?: string;
  summary?: string;
}

export interface SessionDetail {
  id: string;
  cwd: string;
  title: string;
  messages: SessionMessage[];
  truncated: boolean;
  touched: string[];
  context_tokens: number;
}

export interface DirEntry {
  name: string;
  dir: boolean;
  size?: number;
  mtime: number;
}

export interface DirListing {
  path: string;
  parent: string;
  entries: DirEntry[];
}

export interface AgentModels {
  via_router: boolean;
  base_url: string;
  default_model: string;
  models: string[];
  error?: string;
}

export interface Command {
  name: string;
  desc: string;
  src: string;
}

/** Một mục của GET /api/runs (lượt chạy chưa xong trên server). */
export interface ActiveRun {
  run_id: string;
  session_id: string | null;
  cwd: string;
  source: string;
  running: boolean;
  events: number;
  asks: { request_id: string; code?: string; request: PermRequest }[];
  next_run_id?: string | null;
  started?: number; // giây
  ended?: number | null;
  code?: number | null;
  /** Lượt đã xong và bị lỗi (chỉ server có /api/runs?recent=1 mới gửi). */
  error?: boolean;
  /** Model của lượt chạy, chỉ có khi server gửi. */
  model?: string;
}

/** Phần dùng tới của GET /api/usage: chi phí Kiro qua 9router hôm nay (null nếu không đọc được DB 9router). */
export interface UsageInfo {
  kiro: { cost: number; requests: number; prompt_tokens: number; limit?: number | null } | null;
}

/** GET /api/stats: số liệu theo ngày (ngày theo giờ máy chủ, cũ → mới, hôm nay là phần tử cuối). */
export interface StatsDay {
  date: string; // YYYY-MM-DD
  kiro_cost: number;
  kiro_requests: number;
  kiro_prompt_tokens: number;
  runs: number;
}
export interface StatsInfo {
  days: StatsDay[];
  models: { model: string; requests: number; cost: number }[];
  approvals: { allow: number; deny: number; top: { key: string; allow: number; deny: number }[] };
  /** null khi không đọc được DB 9router */
  router: { kiro_cost: number; kiro_requests: number } | null;
}

export interface PermSuggestion {
  type: string;
  rules?: { toolName: string; ruleContent?: string }[];
}
/** request của control_request can_use_tool (claude hỏi quyền dùng tool). */
export interface PermRequest {
  subtype?: string;
  tool_name?: string;
  display_name?: string;
  input?: Record<string, unknown>;
  description?: string;
  permission_suggestions?: PermSuggestion[];
  agent_id?: string;
}
