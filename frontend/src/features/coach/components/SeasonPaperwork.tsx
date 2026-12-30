import { useEffect, useState } from "react";
import { fetchAvailability } from "@/api/coachPhysical";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { EMD, MODELO2 } from "../physical/paperwork";
import { PaperworkStatePanel } from "./PaperworkStatePanel";

/**
 * This season's paperwork (EMD, Modelo 2) on the athlete record. The admin changes it; a coach sees
 * it, and changes it, as far as the athlete's health record lets them.
 */
export function SeasonPaperwork({ athleteId }: Readonly<{ athleteId: string }>) {
	const base = usePanelBase();
	const readOnly = useReadOnly();
	const coach = base === "/treinador";
	const [access, setAccess] = useState<{ see: boolean; edit: boolean } | null>(
		coach ? null : { see: !readOnly, edit: !readOnly },
	);

	useEffect(() => {
		if (!coach) return;
		let current = true;
		fetchAvailability(athleteId)
			.then((it) => current && setAccess({ see: it.allSeasons, edit: it.canEdit }))
			.catch(() => current && setAccess({ see: false, edit: false }));
		return () => {
			current = false;
		};
	}, [coach, athleteId]);

	if (!access?.see) return null;
	return (
		<>
			<PaperworkStatePanel paperwork={EMD} athleteId={athleteId} canEdit={access.edit} />
			<PaperworkStatePanel paperwork={MODELO2} athleteId={athleteId} canEdit={access.edit} />
		</>
	);
}
