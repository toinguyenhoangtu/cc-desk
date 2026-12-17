import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CountPill } from "./CountPill";
export interface SegmentedItem {
  value: string;
  label: string;
  count?: number;
}
/** Nút chuyển dạng phân đoạn (Danh sách | Board) trên Radix Tabs. Nội dung do trang tự render theo value. */
export function SegmentedTabs({
  value,
  onValueChange,
  items,
  className,
}: {
  value: string;
  onValueChange: (v: string) => void;
  items: SegmentedItem[];
  className?: string;
}) {
  return (
    <Tabs value={value} onValueChange={onValueChange} className={className}>
      <TabsList>
        {items.map((it) => (
          <TabsTrigger key={it.value} value={it.value}>
            {it.label}
            {it.count != null && <CountPill value={it.count} />}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
