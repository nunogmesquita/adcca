import type { ClinicalStatus } from "@/api/coachTeams";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";

type Status = ClinicalStatus["status"];

const VARIANTS = {
	AVAILABLE: "green",
	INJURED: "red",
	RECOVERING: "amber",
	SUSPENDED: "gray",
} as const;

export function clinicalStatusLabel(status: Status): string {
	switch (status) {
		case "INJURED":
			return t("coach.clinicalStatus.injured");
		case "RECOVERING":
			return t("coach.clinicalStatus.recovering");
		case "SUSPENDED":
			return t("coach.clinicalStatus.suspended");
		default:
			return t("coach.clinicalStatus.available");
	}
}

/** An athlete's availability as a coloured badge; the dot keeps it readable without colour. */
export function ClinicalStatusBadge({ status }: Readonly<{ status: Status }>) {
	return (
		<Badge variant={VARIANTS[status]}>
			<span
				className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-current align-middle"
				aria-hidden="true"
			/>
			{clinicalStatusLabel(status)}
		</Badge>
	);
}
