import { useCallback, useEffect, useState } from "react";
import {
	chapterInputs,
	copyPlaybook,
	fetchPlaybook,
	type Playbook,
	type PlaybookChapter,
	savePlaybook,
} from "@/api/coachPlaybook";
import { ApiError } from "@/api/http";
import { t } from "@/i18n";

/**
 * A team's caderno, saved whole after every change. The page shows the change at once; if another
 * coach saved first, the save is refused and the page asks for a reload instead of overwriting them.
 */
export function usePlaybook(teamId: string) {
	const [playbook, setPlaybook] = useState<Playbook | null>(null);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		fetchPlaybook(teamId)
			.then((found) => !cancelled && setPlaybook(found))
			.catch(
				(err) =>
					!cancelled &&
					setError(err instanceof Error ? err.message : t("coach.playbook.errorLoad")),
			)
			.finally(() => !cancelled && setLoading(false));
		return () => {
			cancelled = true;
		};
	}, [teamId]);

	const save = useCallback(
		async (title: string, chapters: PlaybookChapter[]) => {
			if (!playbook) return;
			const previous = playbook;
			setPlaybook({ ...playbook, title, chapters });
			setSaving(true);
			setError(null);
			try {
				setPlaybook(await savePlaybook(teamId, playbook.version, title, chapterInputs(chapters)));
			} catch (err) {
				setPlaybook(previous);
				setError(
					err instanceof ApiError && err.status === 409
						? t("coach.playbook.stale")
						: err instanceof Error
							? err.message
							: t("coach.playbook.errorSave"),
				);
			} finally {
				setSaving(false);
			}
		},
		[playbook, teamId],
	);

	const saveChapters = useCallback(
		(chapters: PlaybookChapter[]) => save(playbook?.title ?? "", chapters),
		[playbook, save],
	);

	const copyFrom = useCallback(
		async (sourceTeamId: string) => {
			setSaving(true);
			setError(null);
			try {
				setPlaybook(await copyPlaybook(teamId, sourceTeamId));
			} catch (err) {
				setError(err instanceof Error ? err.message : t("coach.playbook.errorSave"));
			} finally {
				setSaving(false);
			}
		},
		[teamId],
	);

	return { playbook, loading, saving, error, save, saveChapters, copyFrom };
}
