import { useState } from "react";
import type { InjuredInput } from "@/api/coachPhysical";
import { Field } from "@/components/form/Field";
import { Alert } from "@/components/ui/Alert";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { NOTE_MAX } from "../physical/injured";

export interface HurtInGame {
	readonly athleteId: string;
	readonly name: string;
	/** The game minute it happened in, counted from kickoff. */
	readonly minute: number;
}

interface GameInjuryOfferProps {
	/** Players tagged hurt in the game, one offer each; empty shows nothing. */
	readonly hurt: readonly HurtInGame[];
	/** The game's day, as yyyy-mm-dd: when the injury started. */
	readonly day: string;
	readonly onSave: (athleteId: string, input: InjuredInput) => Promise<void>;
	/** All offers answered: recorded, or left for later (Início keeps an alert for those). */
	readonly onDone: () => void;
}

/**
 * When the game ends: for each player tagged hurt, the offer to mark them injured since the game's
 * day, with a short note. "Mais tarde" leaves it as an alert on Início.
 */
export function GameInjuryOffer({ hurt, day, onSave, onDone }: GameInjuryOfferProps) {
	const [index, setIndex] = useState(0);
	const [note, setNote] = useState("");
	const saving = useAction(t("coach.physical.injured.errorSave"));
	const current = hurt[index];
	if (!current) return null;

	const next = () => {
		setNote("");
		saving.setError(null);
		if (index + 1 >= hurt.length) onDone();
		setIndex(index + 1);
	};
	const save = () =>
		saving.run(async () => {
			await onSave(current.athleteId, {
				injured: true,
				note: note.trim() || null,
				startedOn: day,
			});
			next();
		});

	return (
		<ConfirmDialog
			open
			variant="primary"
			title={t("coach.live.injuryOfferTitle")}
			message={t("coach.live.injuryOfferBody", {
				name: current.name,
				minute: String(current.minute),
			})}
			confirmLabel={t("coach.live.injuryRecordNow")}
			cancelLabel={t("coach.live.injuryLater")}
			loading={saving.busy}
			loadingText={t("common.saving")}
			onConfirm={save}
			onCancel={next}
		>
			<div className="mt-4 space-y-3">
				<Field
					label={t("coach.physical.injured.note")}
					value={note}
					onChange={setNote}
					maxLength={NOTE_MAX}
				/>
				{saving.error && <Alert>{saving.error}</Alert>}
			</div>
		</ConfirmDialog>
	);
}
