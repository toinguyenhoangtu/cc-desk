import { cn } from "@/lib/utils";
const SIZE = { sm: "size-5 text-micro", md: "size-6 text-caption", lg: "size-8 text-body3" } as const;
export interface AvatarProps {
  /** Chữ hiển thị: lấy ký tự chữ/số đầu tiên */
  name: string;
  /** Lớp nền, ví dụ projectColor(cwd) hoặc "bg-ph-avatar-2" */
  colorClass?: string;
  size?: keyof typeof SIZE;
  shape?: "round" | "square";
  className?: string;
}
export function Avatar({ name, colorClass = "bg-ph-avatar-1", size = "md", shape = "round", className }: AvatarProps) {
  const m = /[\p{L}\p{N}]/u.exec(name);
  const initial = m ? m[0].toLocaleUpperCase("vi") : "?";
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center font-semibold text-white",
        colorClass,
        SIZE[size],
        shape === "round" ? "rounded-full" : "rounded-md",
        className,
      )}
    >
      {initial}
    </span>
  );
}
export interface AvatarStackProps {
  items: { name: string; colorClass?: string }[];
  max?: number;
  size?: keyof typeof SIZE;
  className?: string;
}
/** Các avatar chồng nhau, phần dư gộp thành "+N". */
export function AvatarStack({ items, max = 4, size = "md", className }: AvatarStackProps) {
  const shown = items.slice(0, max);
  const rest = items.length - shown.length;
  return (
    <span className={cn("inline-flex items-center", className)} title={items.map((i) => i.name).join(", ")}>
      {shown.map((it, i) => (
        <Avatar
          key={`${it.name}-${i}`}
          name={it.name}
          colorClass={it.colorClass}
          size={size}
          className={cn("ring-2 ring-ph-surface-base", i > 0 && "-ml-1.5")}
        />
      ))}
      {rest > 0 && (
        <span
          className={cn(
            "-ml-1.5 inline-flex items-center justify-center rounded-full bg-ph-surface-sunken px-1.5 text-micro font-semibold text-ph-text-secondary ring-2 ring-ph-surface-base",
            SIZE[size].split(" ")[0].replace("size-", "h-"),
          )}
        >
          +{rest}
        </span>
      )}
    </span>
  );
}
