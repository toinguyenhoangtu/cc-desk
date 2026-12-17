import { PageHeader } from "@/components/crm";
import type { Route } from "@/lib/route";
// Trang giữ chỗ cho tới khi có trang Phiên (Board) thật.
export function BoardPage({ route }: { route: Extract<Route, { name: "board" }> }) {
  return (
    <div className="flex flex-col gap-4 p-4 md:p-6" data-board-status={route.status}>
      <PageHeader title="Phiên" description="Trang này đang được xây dựng." />
    </div>
  );
}
