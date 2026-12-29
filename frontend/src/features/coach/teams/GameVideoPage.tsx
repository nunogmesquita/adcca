import { addMedia, fetchMedia, removeMedia } from "@/api/coachGameExtras";
import { Alert, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { MediaLinksPanel } from "../components/MediaLinksPanel";
import { useGame } from "./GameContext";
import { useTeamContext } from "./TeamContext";

/**
 * The game's video: a link to the recording kept on YouTube or Google Drive, opened from here. The
 * club does not host the files; the kick-off time, if given, places each event of the statistics
 * in the video.
 */
export function GameVideoPage() {
	const { teamId } = useTeamContext();
	const { event } = useGame();
	const {
		data: links,
		status,
		error,
		setData: setLinks,
	} = useAsync(() => fetchMedia(teamId, event.id), [teamId, event.id]);

	if (status === "error") return <Alert>{errorMessage(error, t("coach.media.error"))}</Alert>;
	if (!links) return <LoadingState />;

	return (
		<div className="max-w-2xl space-y-3">
			<p className="text-sm text-text-light">{t("coach.media.gameHint")}</p>
			<MediaLinksPanel
				links={links}
				onAdd={async (input) => {
					const created = await addMedia(teamId, event.id, input);
					setLinks((list) => [...list, created]);
				}}
				onRemove={async (id) => {
					await removeMedia(teamId, event.id, id);
					setLinks((list) => list.filter((l) => l.id !== id));
				}}
			/>
		</div>
	);
}
