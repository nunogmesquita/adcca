import { useEffect, useState } from "react";
import { addMedia, fetchMedia, type MediaLink, removeMedia } from "@/api/coachGameExtras";
import { Alert, LoadingState } from "@/components/ui";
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
	const [links, setLinks] = useState<MediaLink[] | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchMedia(teamId, event.id)
			.then(setLinks)
			.catch((err) => setError(errorMessage(err, t("coach.media.error"))));
	}, [teamId, event.id]);

	if (error) return <Alert>{error}</Alert>;
	if (!links) return <LoadingState />;

	return (
		<div className="max-w-2xl space-y-3">
			<p className="text-sm text-text-light">{t("coach.media.gameHint")}</p>
			<MediaLinksPanel
				links={links}
				onAdd={async (input) => {
					const created = await addMedia(teamId, event.id, input);
					setLinks((list) => [...(list ?? []), created]);
				}}
				onRemove={async (id) => {
					await removeMedia(teamId, event.id, id);
					setLinks((list) => (list ?? []).filter((l) => l.id !== id));
				}}
			/>
		</div>
	);
}
