import type { CoachAccountStatus } from "@/api/coaches";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { statusLabel } from "@/components/ui/status";

export function coachAccountStatusLabel(status: CoachAccountStatus): string {
	return statusLabel("coachAccount", status);
}

/** Where a coach is in getting access, as a coloured badge. */
export function CoachAccountStatusBadge({ status }: Readonly<{ status: CoachAccountStatus }>) {
	return <StatusBadge kind="coachAccount" status={status} />;
}
