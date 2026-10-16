import type { CoachAccountStatus } from "@/api/coaches";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";

const VARIANTS = {
	NO_ACCOUNT: "gray",
	INVITED: "blue",
	PROFILE_PENDING: "amber",
	ACTIVE: "green",
	INACTIVE: "red",
} as const;

export function coachAccountStatusLabel(status: CoachAccountStatus): string {
	switch (status) {
		case "INVITED":
			return t("admin.coaches.account.status.invited");
		case "PROFILE_PENDING":
			return t("admin.coaches.account.status.profilePending");
		case "ACTIVE":
			return t("admin.coaches.account.status.active");
		case "INACTIVE":
			return t("admin.coaches.account.status.inactive");
		default:
			return t("admin.coaches.account.status.noAccount");
	}
}

/** Where a coach is in getting access, as a coloured badge. */
export function CoachAccountStatusBadge({ status }: Readonly<{ status: CoachAccountStatus }>) {
	return <Badge variant={VARIANTS[status]}>{coachAccountStatusLabel(status)}</Badge>;
}
