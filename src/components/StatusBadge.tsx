import { APPLICATION_STATUS_OPTIONS, type ApplicationStatus } from "../types/domain";

interface StatusBadgeProps {
  status: ApplicationStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const label =
    APPLICATION_STATUS_OPTIONS.find((opt) => opt.value === status)?.label ?? status;

  return <span className={`status-badge status-${status}`}>{label}</span>;
}
