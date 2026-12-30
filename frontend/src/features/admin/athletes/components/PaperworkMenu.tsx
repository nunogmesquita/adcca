import { useEffect } from "react";
import { reportRequestFailure, StatusMenuButton, showSuccess, statusTone } from "@/components/ui";
import type { Paperwork } from "@/features/coach/physical/paperwork";
import { usePaperwork } from "@/features/coach/physical/usePaperwork";
import { t } from "@/i18n";

interface PaperworkMenuProps<S extends string> {
	readonly paperwork: Paperwork<S>;
	readonly athleteId: string;
	/** The phone's version, with the state under the name. */
	readonly stacked: boolean;
	/** Raised each time the athlete's activities change, which can make it apply or not. */
	readonly changes?: number;
}

/**
 * The EMD or the Modelo 2 as a button at the top of the athlete's page: where it stands this season,
 * and a menu to change it. Nothing shows where it does not apply.
 */
export function PaperworkMenu<S extends string>({
	paperwork,
	athleteId,
	stacked,
	changes,
}: PaperworkMenuProps<S>) {
	const { kind, statuses, label } = paperwork;
	const { state, error, pick } = usePaperwork(paperwork, athleteId, changes);

	useEffect(() => {
		if (error) reportRequestFailure(error);
	}, [error]);

	if (!state) return null;

	const save = (status: S) =>
		pick(status).then(() => showSuccess(t(`coach.physical.${kind}.saved`)), reportRequestFailure);

	return (
		<StatusMenuButton
			label={t(`coach.physical.${kind}.short`)}
			title={t(`coach.physical.${kind}.title`)}
			options={statuses.map((value) => ({
				value,
				label: label(value),
				tone: statusTone(kind, value),
			}))}
			value={state.status}
			onPick={(status) => void save(status)}
			stacked={stacked}
		/>
	);
}
