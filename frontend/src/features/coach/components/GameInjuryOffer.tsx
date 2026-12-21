import { useState } from "react";
import type { InjuryInput } from "@/api/coachPhysical";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { t } from "@/i18n";
import { InjuryDialog } from "./InjuryDialog";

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
	readonly sports?: readonly string[];
	readonly onSave: (athleteId: string, input: InjuryInput) => Promise<void>;
	/** All offers answered: recorded, or left for later (Início keeps an alert for those). */
	readonly onDone: () => void;
}

/**
 * When the game ends: for each player tagged hurt, the offer to record the injury now, with the day,
 * the game and the minute filled in. "Mais tarde" leaves it as an alert on Início.
 */
export function GameInjuryOffer({ hurt, day, sports, onSave, onDone }: GameInjuryOfferProps) {
	const [index, setIndex] = useState(0);
	const [recording, setRecording] = useState(false);
	const current = hurt[index];
	const next = () => {
		setRecording(false);
		if (index + 1 >= hurt.length) onDone();
		setIndex(index + 1);
	};
	if (!current) return null;

	return (
		<>
			<ConfirmDialog
				open={!recording}
				title={t("coach.live.injuryOfferTitle")}
				message={t("coach.live.injuryOfferBody", {
					name: current.name,
					minute: String(current.minute),
				})}
				confirmLabel={t("coach.live.injuryRecordNow")}
				cancelLabel={t("coach.live.injuryLater")}
				onConfirm={() => setRecording(true)}
				onCancel={next}
			/>
			{recording && (
				<InjuryDialog
					key={current.athleteId}
					injury={null}
					sports={sports}
					draft={{ startedOn: day, occurredIn: "GAME", matchMinute: current.minute }}
					onClose={next}
					onSave={async (input) => {
						await onSave(current.athleteId, input);
						next();
					}}
				/>
			)}
		</>
	);
}
