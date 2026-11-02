import { Badge } from "@/components/ui";
import { t } from "@/i18n";
import { LAST_STAGE } from "../physical/rtp";

interface AvailabilityBadgeProps {
	/** The open injury, or null when available; a null stage means no consent for detail. */
	readonly injury: { stage: number | null } | null;
}

/** An athlete's availability as a coloured badge; the dot keeps it readable without colour. */
export function AvailabilityBadge({ injury }: AvailabilityBadgeProps) {
	let variant: "green" | "red" | "amber" = "green";
	let label = t("coach.clinicalStatus.available");
	if (injury) {
		variant = injury.stage === LAST_STAGE ? "green" : "red";
		label = t("coach.clinicalStatus.unavailable");
		if (injury.stage !== null) {
			if (injury.stage > 0 && injury.stage < LAST_STAGE) variant = "amber";
			label = t("coach.clinicalStatus.stage", { stage: String(injury.stage) });
		}
	}
	return (
		<Badge variant={variant}>
			<span
				className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-current align-middle"
				aria-hidden="true"
			/>
			{label}
		</Badge>
	);
}
