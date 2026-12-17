/// <reference types="vite/client" />
import type { BootConfig } from "@/types/api";

declare global {
  interface Window {
    __CCDESK__?: { token: string; cfg: BootConfig; apiVersion: number };
  }
}
