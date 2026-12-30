import { useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import type { Paperwork } from "../physical/paperwork";
import { usePaperwork } from "../physical/usePaperwork";

interface PaperworkStatePanelProps<S extends string> {
	readonly paperwork: Paperwork<S>;
	readonly athleteId: string;
	readonly canEdit: boolean;
}

/**
 * A piece of season paperwork (the EMD, Modelo 2) as a card: its badge, and for those who may change
 * it, one chip per state, saved as soon as it is picked. Nothing shows where it does not apply.
 */
export function PaperworkStatePanel<S extends string>({
	paperwork,
	athleteId,
	canEdit,
}: PaperworkStatePanelProps<S>) {
	const { kind, statuses, label } = paperwork;
	const { state, error, pick } = usePaperwork(paperwork, athleteId);
	const [saved, setSaved] = useState(false);
	const saving = useAction(t(`coach.physical.${kind}.errorSave`));

	if (error) return <Alert>{errorMessage(error, t(`coach.physical.${kind}.errorLoad`))}</Alert>;
	if (!state) return null;

	const save = async (picked: S) => {
		setSaved(false);
		setSaved(await saving.run(() => pick(picked)));
	};

	const title = t(`coach.physical.${kind}.title`);
	return (
		<section
			aria-label={title}
			className="mb-4 space-y-3 rounded-xl border border-border bg-surface p-4 sm:mb-6 sm:p-6"
		>
			<div className="flex flex-wrap items-center gap-2">
				<h2 className="text-base font-semibold text-on-surface">{title}</h2>
				<StatusBadge kind={kind} status={state.status} />
			</div>
			{saving.error && <Alert>{saving.error}</Alert>}
			{canEdit && (
				<div className="flex flex-wrap items-center gap-3">
					<ChipGroup<S>
						legend={title}
						hideLegend
						name={`paperwork-${kind}`}
						options={statuses.map((value) => ({ value, label: label(value) }))}
						value={state.status}
						onChange={(status) => void save(status)}
						wrap
					/>
					<p role="status" className="text-sm text-text-light">
						{saved ? t(`coach.physical.${kind}.saved`) : ""}
					</p>
				</div>
			)}
		</section>
	);
}
