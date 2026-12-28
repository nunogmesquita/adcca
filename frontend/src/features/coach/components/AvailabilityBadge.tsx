import type { OpenInjury } from "@/api/coachPhysical";
import { Badge } from "@/components/ui/Badge";
import { statusLabel, statusTone, TONE_BADGE } from "@/components/ui/status";

interface AvailabilityBadgeProps {
	/** The open injury, or null when available. */
	readonly injury: OpenInjury | null;
}

/** Injured or available, as a coloured badge; the dot keeps it readable without colour. */
export function AvailabilityBadge({ injury }: AvailabilityBadgeProps) {
	const status = injury ? "INJURED" : "AVAILABLE";
	return (
		<Badge variant={TONE_BADGE[statusTone("availability", status)]}>
			<span
				className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-current align-middle"
				aria-hidden="true"
			/>
			{statusLabel("availability", status)}
		</Badge>
	);
}
