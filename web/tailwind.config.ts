import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";
import typography from "@tailwindcss/typography";
import plugin from "tailwindcss/plugin";

// Màu theo token paymenthub: rgb(var(--ph-color-x) / <alpha-value>)
const c = (name: string) => `rgb(var(--ph-color-${name}) / <alpha-value>)`;

const PH = [
  "action-primary", "action-primary-hover", "action-primary-pressed", "action-primary-background-start",
  "action-primary-background-end", "action-primary-disabled", "action-on-primary", "action-secondary",
  "action-secondary-hover", "action-secondary-pressed", "action-on-secondary", "action-text", "action-text-hover",
  "action-text-disabled", "text-primary", "text-secondary", "text-tertiary", "text-disabled", "text-inverse",
  "text-brand", "text-link", "text-link-hover", "surface-page", "surface-base", "surface-raised", "surface-input",
  "surface-dialog", "surface-dropdown", "surface-sunken", "surface-subtle", "surface-disabled", "surface-inverse",
  "border-default", "border-subtle", "border-divider", "border-strong", "border-disabled", "border-focus",
  "status-success-solid", "status-success-border", "status-success-text", "status-success-subtle",
  "status-warning-solid", "status-warning-border", "status-warning-text", "status-warning-subtle",
  "status-danger-solid", "status-danger-border", "status-danger-text", "status-danger-subtle",
  "status-info-solid", "status-info-border", "status-info-text", "status-info-subtle", "status-on-solid",
  "overlay-backdrop", "overlay-scrim",
  "avatar-1", "avatar-2", "avatar-3", "avatar-4", "avatar-5", "avatar-6",
  // lớp CRM (xem tokens.css)
  "surface-sidebar-start", "surface-sidebar-end", "action-dark", "action-dark-hover",
  "status-run", "status-run-subtle", "status-ask", "status-ask-subtle",
  "status-done", "status-done-subtle", "status-error", "status-error-subtle",
];

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1rem" },
    extend: {
      colors: {
        ...Object.fromEntries(PH.map((n) => [`ph-${n}`, c(n)])),
        ...Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`chart-${n}`, `rgb(var(--chart-${n}) / <alpha-value>)`])),
        background: c("surface-page"),
        foreground: c("text-primary"),
        card: { DEFAULT: c("surface-base"), foreground: c("text-primary") },
        popover: { DEFAULT: c("surface-dropdown"), foreground: c("text-primary") },
        primary: { DEFAULT: c("action-primary"), foreground: c("action-on-primary") },
        secondary: { DEFAULT: c("action-secondary"), foreground: c("action-on-secondary") },
        muted: { DEFAULT: c("surface-sunken"), foreground: c("text-tertiary") },
        accent: { DEFAULT: c("surface-subtle"), foreground: c("text-brand") },
        destructive: { DEFAULT: c("status-danger-solid"), foreground: c("status-on-solid") },
        border: c("border-default"),
        input: c("border-default"),
        ring: c("border-focus"),
      },
      // Khoảng cách theo ngữ nghĩa (token ở tokens.css): h-header, w-sidebar, px-page, gap-section, p-card, h-control-md
      spacing: {
        header: "var(--header-h)",
        sidebar: "var(--sidebar-w)",
        rail: "var(--sidebar-rail-w)",
        page: "var(--page-px)",
        section: "var(--section-gap)",
        card: "var(--card-p)",
        "control-sm": "var(--control-sm)",
        "control-md": "var(--control-md)",
        "control-lg": "var(--control-lg)",
      },
      maxWidth: { chat: "var(--chat-w)", content: "var(--content-max)" },
      fontFamily: { sans: ["var(--font-family)"] },
      fontSize: {
        title1: ["2.25rem", { lineHeight: "3.25rem" }],
        title2: ["1.75rem", { lineHeight: "2.5rem" }],
        title3: ["1.5rem", { lineHeight: "2.25rem" }],
        heading1: ["1.5rem", { lineHeight: "2.25rem", letterSpacing: "0.01em" }],
        heading2: ["1.25rem", { lineHeight: "1.75rem", letterSpacing: "0.005em" }],
        heading3: ["1.125rem", { lineHeight: "1.5rem", letterSpacing: "0.0025em" }],
        body1: ["1rem", { lineHeight: "1.5rem" }],
        body2: ["0.875rem", { lineHeight: "1.25rem" }],
        label1: ["1rem", { lineHeight: "1.5rem", letterSpacing: "0.005em" }],
        label2: ["0.875rem", { lineHeight: "1.25rem", letterSpacing: "0.01em" }],
        caption: ["0.75rem", { lineHeight: "1rem", letterSpacing: "0.02em" }],
        caption2: ["0.8125rem", { lineHeight: "1.125rem", letterSpacing: "0.02em" }],
        // CRM: chữ chrome gọn (nhãn nav, chip, đếm). Nội dung chat vẫn 14-16px
        body3: ["0.8125rem", { lineHeight: "1.125rem" }],
        micro: ["0.6875rem", { lineHeight: "1rem", letterSpacing: "0.01em" }],
      },
      boxShadow: {
        xs: "var(--shadow-xs)",
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        xl: "var(--shadow-xl)",
        "2xl": "var(--shadow-2xl)",
        "3xl": "var(--shadow-3xl)",
        // tiền tố crm- vì "shadow-card" trùng màu "card" (shadcn) và Tailwind sẽ sinh cả hai luật
        "crm-card": "var(--shadow-card)",
        "crm-lifted": "var(--shadow-lifted)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [
    animate,
    typography,
    plugin(({ addComponents }) => {
      addComponents({
        ".bgi-ph-action-primary": {
          backgroundColor: "rgb(var(--ph-color-action-primary))",
          backgroundImage:
            "linear-gradient(315deg, rgb(var(--ph-color-action-primary-background-start)) 0%, rgb(var(--ph-color-action-primary-background-end)) 100%)",
        },
      });
    }),
  ],
} satisfies Config;
