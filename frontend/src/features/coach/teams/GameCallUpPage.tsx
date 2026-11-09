import { useCallback, useEffect, useState } from "react";
import { fetchGuestCandidates } from "@/api/coachAttendance";
import { type CallUp, fetchCallUp, saveCallUp } from "@/api/coachGames";
import { type FunctionDoc, fetchFunctionDoc } from "@/api/coachTeams";
import { Alert, Button } from "@/components/ui";
import { t } from "@/i18n";
import { type CallUpDraft, copyFrom, isDirty, toDraft, toInput } from "../attendance/callUpDraft";
import { lisbonInstant, lisbonParts } from "../calendar/calendarDates";
import { CallUpEditor } from "../components/CallUpEditor";
import { CallUpSheet } from "../components/CallUpSheet";
import { useGame } from "./GameContext";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

const clock = (instant: string) => lisbonParts(instant).time;

/** The call-up of a game: pick the squad, set the meeting, save, and print it. */
export function GameCallUpPage() {
	const { teamId, teamName } = useTeamContext();
	const features = useTeamFeatures();
	const { event, sameDayGames = [] } = useGame();
	const [copying, setCopying] = useState(false);
	const [callUp, setCallUp] = useState<CallUp | null>(null);
	const [saved, setSaved] = useState<CallUpDraft | null>(null);
	const [draft, setDraft] = useState<CallUpDraft | null>(null);
	const [functions, setFunctions] = useState<FunctionDoc | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);
	const [justSaved, setJustSaved] = useState(false);

	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		setError(null);
		Promise.all([
			fetchCallUp(teamId, event.id),
			// The game's Funções print with the call-up; without them the call-up still prints.
			fetchFunctionDoc(teamId, "game", event.id).catch(() => null),
		])
			.then(([loaded, doc]) => {
				if (cancelled) return;
				const initial = toDraft(loaded, clock);
				setCallUp(loaded);
				setSaved(initial);
				setDraft(initial);
				setFunctions(doc);
			})
			.catch((err) => {
				if (!cancelled) setError(err instanceof Error ? err.message : t("coach.callUp.errorLoad"));
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [teamId, event.id]);

	const searchGuests = useCallback(
		(query: string) => fetchGuestCandidates(teamId, query),
		[teamId],
	);

	if (loading) return <p className="text-sm text-text-light">{t("coach.callUp.loading")}</p>;
	if (!callUp || !draft || !saved) return <Alert>{error ?? t("coach.callUp.errorLoad")}</Alert>;

	const dirty = isDirty(draft, saved);
	const gameDay = lisbonParts(event.startsAt).date;

	const save = async () => {
		setSaving(true);
		setError(null);
		try {
			const next = await saveCallUp(
				teamId,
				event.id,
				toInput(draft, callUp.version, (time) => lisbonInstant(gameDay, time)),
			);
			const nextDraft = toDraft(next, clock);
			setCallUp(next);
			setSaved(nextDraft);
			setDraft(nextDraft);
			setJustSaved(true);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.callUp.errorSave"));
		} finally {
			setSaving(false);
		}
	};

	let status = "";
	if (dirty) status = t("coach.callUp.unsaved");
	else if (justSaved) status = t("coach.callUp.saved");

	return (
		<div className="space-y-5">
			{error && <Alert>{error}</Alert>}
			{sameDayGames.length > 0 && (
				<div className="flex flex-wrap items-center gap-2 text-sm">
					<span className="text-text-light">{t("coach.callUp.copyFrom")}</span>
					{sameDayGames.map((other) => (
						<Button
							key={other.id}
							variant="outline"
							size="sm"
							disabled={copying}
							onClick={async () => {
								setCopying(true);
								setError(null);
								try {
									setDraft(copyFrom(draft, await fetchCallUp(teamId, other.id)));
									setJustSaved(false);
								} catch (err) {
									setError(err instanceof Error ? err.message : t("coach.callUp.errorLoad"));
								} finally {
									setCopying(false);
								}
							}}
						>
							{t("coach.callUp.copyGame", {
								time: clock(other.startsAt),
								opponent: other.game?.opponent ?? "",
							})}
						</Button>
					))}
				</div>
			)}
			<CallUpEditor
				showPositions={features.showPositions}
				showBirthQuarter={features.growth}
				draft={draft}
				recordPlayers={event.game?.recordPlayers ?? true}
				searchGuests={searchGuests}
				onChange={(next) => {
					setJustSaved(false);
					setDraft(next);
				}}
			/>

			<div className="sticky bottom-16 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:bottom-0">
				<p role="status" className="text-sm text-text-light">
					{status}
				</p>
				<div className="flex gap-2">
					<Button variant="outline" onClick={() => window.print()} disabled={dirty}>
						{t("coach.callUp.print")}
					</Button>
					<Button
						onClick={save}
						loading={saving}
						loadingText={t("common.saving")}
						disabled={saving || !dirty}
					>
						{t("coach.callUp.save")}
					</Button>
				</div>
			</div>

			<CallUpSheet teamName={teamName} event={event} callUp={callUp} functions={functions} />
		</div>
	);
}
