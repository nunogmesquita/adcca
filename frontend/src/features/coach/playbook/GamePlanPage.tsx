import { useEffect, useState } from "react";
import { fetchGamePlan, type GamePlan, type GamePlanMove, saveGamePlan } from "@/api/coachGamePlan";
import { fetchPlaybook, type Playbook } from "@/api/coachPlaybook";
import { ApiError } from "@/api/http";
import { Alert, Button } from "@/components/ui";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { A4ExportDialog } from "../components/A4ExportDialog";
import { dayTitle } from "../components/CalendarAgenda";
import { benchChoices } from "../print/playbookChoices";
import { useGame } from "../teams/GameContext";
import { useTeamContext } from "../teams/TeamContext";
import { CadernoMovePicker } from "./components/CadernoMovePicker";
import { MoveThumb } from "./components/MoveThumb";

const slug = (value: string) =>
	value
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-");

/** A game's plan: what the opponent does, and the caderno's moves for this game with a note each. */
export function GamePlanPage() {
	const { teamId, teamName } = useTeamContext();
	const { event } = useGame();
	const [plan, setPlan] = useState<GamePlan | null>(null);
	const [playbook, setPlaybook] = useState<Playbook | null>(null);
	const [opponentNote, setOpponentNote] = useState("");
	const [moves, setMoves] = useState<GamePlanMove[]>([]);
	const [loading, setLoading] = useState(true);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const [picking, setPicking] = useState(false);
	const [printing, setPrinting] = useState(false);

	useEffect(() => {
		let cancelled = false;
		Promise.all([fetchGamePlan(teamId, event.id), fetchPlaybook(teamId)])
			.then(([found, caderno]) => {
				if (cancelled) return;
				setPlan(found);
				setOpponentNote(found.opponentNote ?? "");
				setMoves(found.moves);
				setPlaybook(caderno);
			})
			.catch(
				(err) =>
					!cancelled &&
					setError(err instanceof Error ? err.message : t("coach.gamePlan.errorLoad")),
			)
			.finally(() => !cancelled && setLoading(false));
		return () => {
			cancelled = true;
		};
	}, [teamId, event.id]);

	if (loading) return <p className="text-sm text-text-light">{t("coach.gamePlan.loading")}</p>;

	const save = async () => {
		setBusy(true);
		setError(null);
		setNotice(null);
		try {
			const saved = await saveGamePlan(
				teamId,
				event.id,
				plan?.version ?? null,
				opponentNote || null,
				moves.map((m) => ({ moveId: m.move.id, note: m.note })),
			);
			setPlan(saved);
			setMoves(saved.moves);
			setNotice(t("coach.gamePlan.saved"));
		} catch (err) {
			setError(
				err instanceof ApiError && err.status === 409
					? t("coach.gamePlan.stale")
					: err instanceof Error
						? err.message
						: t("coach.gamePlan.errorSave"),
			);
		} finally {
			setBusy(false);
		}
	};

	const { date, time } = lisbonParts(event.startsAt);
	const gameLine = [event.game?.opponent, `${dayTitle(date)}, ${time}`].filter(Boolean).join(", ");

	return (
		<div className="max-w-3xl space-y-5">
			{error && <Alert>{error}</Alert>}
			{notice && <Alert tone="success">{notice}</Alert>}
			<label className="flex flex-col gap-1.5 text-base font-semibold text-navy dark:text-on-surface">
				{t("coach.gamePlan.opponent")}
				<textarea
					className="min-h-24 rounded-lg border border-outline bg-surface px-3 py-2 text-base font-normal text-on-surface"
					maxLength={1000}
					value={opponentNote}
					onChange={(e) => setOpponentNote(e.target.value)}
				/>
			</label>

			<section aria-labelledby="game-plan-moves" className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<h2
						id="game-plan-moves"
						className="text-base font-semibold text-navy dark:text-on-surface"
					>
						{t("coach.gamePlan.moves")}
					</h2>
					<Button size="sm" variant="outline" onClick={() => setPicking(true)} disabled={busy}>
						{t("coach.gamePlan.add")}
					</Button>
				</div>
				{moves.length === 0 ? (
					<p className="text-sm text-on-surface-variant">{t("coach.gamePlan.empty")}</p>
				) : (
					<ol className="flex flex-col gap-3">
						{moves.map((entry, index) => (
							<li
								key={entry.move.id}
								className="rounded-xl border border-outline-variant bg-surface p-3"
							>
								<div className="flex items-center gap-3">
									<span className="w-28 shrink-0">
										<MoveThumb move={entry.move} />
									</span>
									<span className="min-w-0 flex-1">
										{entry.chapter ? (
											<span className="block text-sm text-on-surface-variant">{entry.chapter}</span>
										) : null}
										<span className="block text-base font-bold">{entry.move.title}</span>
									</span>
									<button
										type="button"
										aria-label={t("coach.gamePlan.remove", { name: entry.move.title })}
										onClick={() => setMoves(moves.filter((_, i) => i !== index))}
										className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container"
									>
										<svg
											viewBox="0 0 24 24"
											width="18"
											height="18"
											fill="none"
											stroke="currentColor"
											strokeWidth="2"
											aria-hidden="true"
										>
											<path d="M6 6l12 12M18 6L6 18" />
										</svg>
									</button>
								</div>
								<label className="mt-2 flex flex-col gap-1 text-sm text-on-surface-variant">
									{t("coach.gamePlan.note")}
									<input
										className="min-h-11 rounded-lg border border-outline bg-surface px-3 text-base text-on-surface"
										maxLength={160}
										value={entry.note ?? ""}
										onChange={(e) =>
											setMoves(
												moves.map((m, i) =>
													i === index ? { ...m, note: e.target.value || null } : m,
												),
											)
										}
									/>
								</label>
							</li>
						))}
					</ol>
				)}
			</section>

			<p className="text-sm text-on-surface-variant">
				{plan?.kickedOff ? t("coach.gamePlan.frozen") : t("coach.gamePlan.kept")}
			</p>
			<div className="flex flex-wrap gap-2">
				<Button onClick={() => void save()} disabled={busy}>
					{t("coach.gamePlan.save")}
				</Button>
				<Button variant="outline" onClick={() => setPrinting(true)} disabled={moves.length === 0}>
					{t("coach.gamePlan.print")}
				</Button>
			</div>

			{picking ? (
				<CadernoMovePicker
					chapters={playbook?.chapters ?? []}
					exclude={moves.map((m) => m.move.id)}
					onClose={() => setPicking(false)}
					onAdd={(picked) => {
						setMoves([
							...moves,
							...picked.map((p) => ({ move: p.move, chapter: p.chapter, note: null })),
						]);
						setPicking(false);
					}}
				/>
			) : null}

			{printing ? (
				<A4ExportDialog
					sheets={benchChoices(
						{
							team: teamName,
							season: playbook?.season ?? "",
							game: gameLine,
							opponentNote: opponentNote || null,
							entries: moves.map((m) => ({ move: m.move, chapter: m.chapter ?? "", note: m.note })),
						},
						`plano-de-jogo-${slug(event.game?.opponent ?? teamName)}`,
					)}
					onClose={() => setPrinting(false)}
				/>
			) : null}
		</div>
	);
}
