import type { EmdStatus, Modelo2Status } from "@/api/coachPhysical";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface PaperworkBadgesProps {
	readonly emd?: EmdStatus | null;
	readonly modelo2?: Modelo2Status | null;
}

/**
 * Warnings about the season's paperwork: the EMD not done or unsigned, the Modelo 2 not handed in.
 * Nothing shows while it is in order, or for sports that don't ask for it (null).
 */
export function PaperworkBadges({ emd, modelo2 }: PaperworkBadgesProps) {
	return (
		<>
			{emd && emd !== "DONE" && <StatusBadge kind="emd" status={emd} />}
			{modelo2 === "PENDING" && <StatusBadge kind="modelo2" status={modelo2} />}
		</>
	);
}
