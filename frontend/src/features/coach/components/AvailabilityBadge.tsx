import { Badge } from "@/components/ui/Badge";
import { statusLabel, statusTone, TONE_BADGE } from "@/components/ui/status";
import { t } from "@/i18n";
import { LAST_STAGE } from "../physical/rtp";

interface AvailabilityBadgeProps {
	/** The open injury, or null when available; a null stage means no consent for detail. */
	readonly injury: { stage: number | null } | null;
}

/** Where an injured athlete is: unavailable, recovering at a stage, or back at the last one. */
function availabilityOf(injury: AvailabilityBadgeProps["injury"]): string {
	if (!injury) return "AVAILABLE";
	if (injury.stage === LAST_STAGE) return "AVAILABLE";
	if (injury.stage !== null && injury.stage > 0) return "RECOVERING";
	return "UNAVAILABLE";
}

/** An athlete's availability as a coloured badge; the dot keeps it readable without colour. */
export function AvailabilityBadge({ injury }: AvailabilityBadgeProps) {
	const status = availabilityOf(injury);
	// With consent, an injury names its return-to-play stage instead of the plain status.
	let label = statusLabel("availability", injury ? "UNAVAILABLE" : "AVAILABLE");
	if (injury?.stage != null)
		label = t("coach.clinicalStatus.stage", { stage: String(injury.stage) });
	return (
		<Badge variant={TONE_BADGE[statusTone("availability", status)]}>
			<span
				className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-current align-middle"
				aria-hidden="true"
			/>
			{label}
		</Badge>
	);
}
