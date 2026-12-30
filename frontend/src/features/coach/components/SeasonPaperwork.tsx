import { fetchAvailability } from "@/api/coachPhysical";
import { useAsync } from "@/hooks/useAsync";
import { EMD, MODELO2 } from "../physical/paperwork";
import { PaperworkStatePanel } from "./PaperworkStatePanel";

/**
 * This season's paperwork (EMD, Modelo 2) on the coach's athlete record: seen, and changed, as far as
 * the athlete's health record lets them.
 */
export function SeasonPaperwork({ athleteId }: Readonly<{ athleteId: string }>) {
	const { data: access } = useAsync(() => fetchAvailability(athleteId), [athleteId]);

	if (!access?.allSeasons) return null;
	return (
		<>
			<PaperworkStatePanel paperwork={EMD} athleteId={athleteId} canEdit={access.canEdit} />
			<PaperworkStatePanel paperwork={MODELO2} athleteId={athleteId} canEdit={access.canEdit} />
		</>
	);
}
