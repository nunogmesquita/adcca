import { useEffect, useState } from "react";
import type { AtStake } from "@/api/coachCalendar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { TypedConfirmDialog } from "@/components/ui/TypedConfirmDialog";
import { t } from "@/i18n";

interface DeleteGameConfirmProps {
	/** What deleting the game would also delete; asked when the dialog opens. */
	readonly loadAtStake: () => Promise<AtStake>;
	readonly loading?: boolean;
	readonly onConfirm: () => void;
	readonly onCancel: () => void;
}

/** "What we lose" in words, e.g. "convocatória com 12 atletas, 48 registos do jogo ao vivo". */
export function atStakeItems(stake: AtStake): string[] {
	return [
		stake.calledUp > 0 ? t("games.atStake.calledUp", { count: stake.calledUp }) : null,
		stake.liveEvents > 0 ? t("games.atStake.liveEvents", { count: stake.liveEvents }) : null,
		stake.efforts > 0 ? t("games.atStake.efforts", { count: stake.efforts }) : null,
		stake.media > 0 ? t("games.atStake.media", { count: stake.media }) : null,
	].filter((item): item is string => item !== null);
}

/**
 * Confirms deleting a game. A game nobody has worked on asks once; one with a call-up, a live log,
 * effort or media lists what goes with it and asks for the word typed.
 */
export function DeleteGameConfirm({
	loadAtStake,
	loading = false,
	onConfirm,
	onCancel,
}: DeleteGameConfirmProps) {
	const [stake, setStake] = useState<AtStake | null>(null);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let cancelled = false;
		loadAtStake()
			.then((s) => !cancelled && setStake(s))
			.catch(() => !cancelled && setFailed(true));
		return () => {
			cancelled = true;
		};
	}, [loadAtStake]);

	// Without knowing what is at stake, ask for the typed word to be safe.
	const items = stake ? atStakeItems(stake) : [];
	if (stake === null && !failed) return null;
	if (failed || items.length > 0) {
		return (
			<TypedConfirmDialog
				title={t("games.atStake.title")}
				confirmText={t("games.atStake.confirmWord")}
				confirmLabel={t("games.atStake.confirm")}
				loading={loading}
				onConfirm={onConfirm}
				onCancel={onCancel}
			>
				<p>{t("games.atStake.message")}</p>
				{items.length > 0 && <p>{t("games.atStake.withData", { items: items.join(", ") })}</p>}
			</TypedConfirmDialog>
		);
	}
	return (
		<ConfirmDialog
			open
			variant="danger"
			title={t("games.atStake.title")}
			message={t("games.atStake.message")}
			confirmLabel={t("games.atStake.confirm")}
			cancelLabel={t("games.atStake.keep")}
			loading={loading}
			loadingText={t("common.saving")}
			onConfirm={onConfirm}
			onCancel={onCancel}
		/>
	);
}
