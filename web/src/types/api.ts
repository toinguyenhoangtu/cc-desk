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
  kind?: "eval" | "worker" | string;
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
