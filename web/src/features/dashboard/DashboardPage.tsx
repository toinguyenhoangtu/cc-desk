import { PageHeader } from "@/components/crm";
// Trang giữ chỗ cho tới khi có trang Dashboard thật.
export function DashboardPage() {
  return (
    <div className="flex flex-col gap-4 p-4 md:p-6">
      <PageHeader title="Dashboard" description="Trang này đang được xây dựng." />
    </div>
  );
}
