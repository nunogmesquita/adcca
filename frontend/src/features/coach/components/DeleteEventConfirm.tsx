import type { AtStake, SeriesScope, TeamEvent } from "@/api/coachCalendar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DeleteGameConfirm } from "@/features/games/components/DeleteGameConfirm";
import { t } from "@/i18n";
import { SeriesScopeDialog } from "./SeriesScopeDialog";

interface DeleteEventConfirmProps {
	readonly event: TeamEvent;
	/** What deleting a game would also delete, so a game with data asks for a typed word. */
	readonly loadAtStake?: () => Promise<AtStake>;
	readonly loading?: boolean;
	/** FOLLOWING also deletes the later events of its weekly series. */
	readonly onConfirm: (scope: SeriesScope) => unknown;
	readonly onCancel: () => void;
}

/** Asks before an event is deleted: which ones for a weekly event, and what goes with a game. */
export function DeleteEventConfirm({
	event,
	loadAtStake,
	loading = false,
	onConfirm,
	onCancel,
}: DeleteEventConfirmProps) {
	const isGame = event.type === "GAME";
	if (isGame && loadAtStake) {
		return (
			<DeleteGameConfirm
				loadAtStake={loadAtStake}
				loading={loading}
				onConfirm={() => onConfirm("ONE")}
				onCancel={onCancel}
			/>
		);
	}
	if (event.seriesId && !isGame) {
		return (
			<SeriesScopeDialog
				title={t("coach.calendar.seriesDeleteTitle")}
				message={t("coach.calendar.seriesDeleteMessage")}
				danger
				loading={loading}
				onPick={onConfirm}
				onCancel={onCancel}
			/>
		);
	}
	return (
		<ConfirmDialog
			open
			title={t("coach.calendar.eventDeleteTitle")}
			message={t("coach.calendar.eventDeleteMessage")}
			confirmLabel={t("coach.calendar.eventDeleteConfirm")}
			cancelLabel={t("coach.calendar.eventKeep")}
			loading={loading}
			loadingText={t("common.saving")}
			onConfirm={() => onConfirm("ONE")}
			onCancel={onCancel}
		/>
	);
}
