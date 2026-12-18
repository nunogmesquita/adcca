import { useEffect, useState } from "react";
import { fetchPhysicalReport } from "@/api/coachPhysical";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { EmdPanel } from "./EmdPanel";
import { Modelo2Panel } from "./Modelo2Panel";

/**
 * This season's paperwork (EMD, Modelo 2) on the athlete record. The admin changes it; a coach sees
 * it, and changes it, as far as the athlete's physical record lets them.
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
		fetchPhysicalReport(athleteId)
			.then((report) => current && setAccess({ see: report.allSeasons, edit: report.canEdit }))
			.catch(() => current && setAccess({ see: false, edit: false }));
		return () => {
			current = false;
		};
	}, [coach, athleteId]);

	if (!access?.see) return null;
	return (
		<>
			<EmdPanel athleteId={athleteId} canEdit={access.edit} card />
			<Modelo2Panel athleteId={athleteId} canEdit={access.edit} card />
		</>
	);
}
