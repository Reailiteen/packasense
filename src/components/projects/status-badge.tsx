import { statusLabels, type ProjectStatus } from "@/lib/project";

export function StatusBadge({ status }: { status: ProjectStatus }) {
  return <span className="status-chip" data-status={status}>{statusLabels[status]}</span>;
}
