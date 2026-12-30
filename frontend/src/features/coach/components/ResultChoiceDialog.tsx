import { Alert, ConfirmDialog } from "@/components/ui";
import { useAction } from "@/hooks/useAction";
import { t } from "@/i18n";
import { handResultToLive } from "../live/resultChoice";

interface Score {
	readonly us: number;
	readonly them: number;
}

interface TypedResult {
	readonly goalsFor: number | null;
	readonly goalsAgainst: number | null;
}

interface ResultChoiceDialogProps {
	readonly teamId: string;
	readonly eventId: string;
	/** The result typed by hand. */
	readonly typed: TypedResult;
	/** What the live record says. */
	readonly live: Score;
	/** The game now has the live record's result. */
	readonly onLiveUsed: () => Promise<unknown>;
	/** Answered either way; closing the question keeps the typed result. */
	readonly onClose: () => void;
}

const line = (score: Score) => `${score.us} – ${score.them}`;

/** The typed result and the live record differ: the coach says which one the game keeps. */
export function ResultChoiceDialog({
	teamId,
	eventId,
	typed,
	live,
	onLiveUsed,
	onClose,
}: ResultChoiceDialogProps) {
	const handing = useAction();
	const typedScore = { us: typed.goalsFor ?? 0, them: typed.goalsAgainst ?? 0 };

	const takeLive = async () => {
		const done = await handing.run(async () => {
			await handResultToLive(teamId, eventId);
			await onLiveUsed();
		});
		if (done) onClose();
	};

	return (
		<ConfirmDialog
			open
			variant="primary"
			title={t("coach.result.choiceTitle")}
			message={t("coach.result.choiceBody", { typed: line(typedScore), live: line(live) })}
			confirmLabel={t("coach.result.useLive", { score: line(live) })}
			cancelLabel={t("coach.result.keepTyped", { score: line(typedScore) })}
			loading={handing.busy}
			onConfirm={takeLive}
			onCancel={onClose}
		>
			{handing.error && <Alert>{handing.error}</Alert>}
		</ConfirmDialog>
	);
}

/** Whether a typed result must be weighed against the live record's score. */
export function typedDiffers(
	game: {
		resultSource?: string | null;
		result: TypedResult;
	},
	live: Score,
): boolean {
	return (
		game.resultSource === "TYPED" &&
		game.result.goalsFor != null &&
		(game.result.goalsFor !== live.us || game.result.goalsAgainst !== live.them)
	);
}
