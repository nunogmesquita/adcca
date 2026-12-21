import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { t } from "@/i18n";

interface Score {
	readonly us: number;
	readonly them: number;
}

interface ResultChoiceDialogProps {
	readonly open: boolean;
	/** The result typed by hand. */
	readonly typed: Score;
	/** What the live record says. */
	readonly live: Score;
	readonly saving?: boolean;
	readonly onUseLive: () => void;
	/** Keeps the typed result; also what closing the dialog does. */
	readonly onKeepTyped: () => void;
}

const line = (score: Score) => `${score.us} – ${score.them}`;

/** The typed result and the live record differ: the coach says which one the game keeps. */
export function ResultChoiceDialog({
	open,
	typed,
	live,
	saving = false,
	onUseLive,
	onKeepTyped,
}: ResultChoiceDialogProps) {
	return (
		<ConfirmDialog
			open={open}
			variant="primary"
			title={t("coach.result.choiceTitle")}
			message={t("coach.result.choiceBody", { typed: line(typed), live: line(live) })}
			confirmLabel={t("coach.result.useLive", { score: line(live) })}
			cancelLabel={t("coach.result.keepTyped", { score: line(typed) })}
			loading={saving}
			onConfirm={onUseLive}
			onCancel={onKeepTyped}
		/>
	);
}

/** Whether a typed result must be weighed against the live record's score. */
export function typedDiffers(
	game: {
		resultSource?: string | null;
		result: { goalsFor: number | null; goalsAgainst: number | null };
	},
	live: Score,
): boolean {
	return (
		game.resultSource === "TYPED" &&
		game.result.goalsFor != null &&
		(game.result.goalsFor !== live.us || game.result.goalsAgainst !== live.them)
	);
}
