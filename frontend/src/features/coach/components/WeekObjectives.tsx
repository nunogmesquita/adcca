import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { TeamEvent } from "@/api/coachCalendar";
import type { WeekPlan, WeekPlanInput } from "@/api/coachPlan";
import { TextAreaField } from "@/components/form/TextAreaField";
import { EmptyState } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { MultiSelectChips } from "@/components/ui/MultiSelectChips";
import { t } from "@/i18n";
import { lisbonParts } from "../calendar/calendarDates";
import { gameDetails, gameTitle } from "../calendar/eventStyle";
import { eventHref } from "../plan/seasonPlan";
import { dayTitle } from "./CalendarAgenda";
import { GameResultText } from "./GameResultText";

const MAX_OBJECTIVES = 6;

interface WeekObjectivesProps {
	readonly week: WeekPlan;
	/** What the current block offers. */
	readonly offered: readonly string[];
	/** The last game played, to read its result beside the note on it. */
	readonly lastGame: TeamEvent | null;
	/** The week's games, told under Adversário. */
	readonly games?: readonly TeamEvent[];
	readonly teamId?: string;
	readonly readOnly?: boolean;
	readonly onSave: (week: WeekPlanInput) => Promise<void>;
}

/** The week's objectives, picked from its block, and the notes on the last game and the next opponent. */
export function WeekObjectives({
	week,
	offered,
	lastGame,
	games = [],
	teamId,
	readOnly,
	onSave,
}: WeekObjectivesProps) {
	const [objectives, setObjectives] = useState(week.objectives);
	const [lastGameNotes, setLastGameNotes] = useState(week.lastGameNotes ?? "");
	const [opponentNotes, setOpponentNotes] = useState(week.opponentNotes ?? "");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		setObjectives(week.objectives);
		setLastGameNotes(week.lastGameNotes ?? "");
		setOpponentNotes(week.opponentNotes ?? "");
	}, [week]);

	const [saved, setSaved] = useState(false);

	/** Saves as the coach goes: a pick at once, a note when its box is left. */
	const save = async (next: {
		objectives?: string[];
		lastGameNotes?: string;
		opponentNotes?: string;
	}) => {
		const input = { objectives, lastGameNotes, opponentNotes, ...next };
		const unchanged =
			input.objectives.join("\n") === week.objectives.join("\n") &&
			input.lastGameNotes === (week.lastGameNotes ?? "") &&
			input.opponentNotes === (week.opponentNotes ?? "");
		if (readOnly || unchanged) return;
		setBusy(true);
		setError(null);
		setSaved(false);
		try {
			await onSave(input);
			setSaved(true);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.yearPlan.errorSave"));
		} finally {
			setBusy(false);
		}
	};

	const options = [...new Set([...offered, ...objectives])];

	return (
		<div className="space-y-3">
			{error && <Alert>{error}</Alert>}
			<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
				<section className="space-y-2 border border-border bg-surface p-3.5">
					<h2 className="text-base font-semibold text-on-surface">
						{t("coach.yearPlan.weekObjectives")}
					</h2>
					{options.length === 0 ? (
						<EmptyState variant="section" message={t("coach.yearPlan.noObjectives")} />
					) : (
						<MultiSelectChips
							options={options}
							selected={objectives}
							onChange={(next) => {
								const picked = next.slice(-MAX_OBJECTIVES);
								setObjectives(picked);
								void save({ objectives: picked });
							}}
							disabled={readOnly}
						/>
					)}
				</section>
				<section className="space-y-2 border border-border bg-surface p-3.5">
					<h2 className="text-base font-semibold text-on-surface">
						{t("coach.yearPlan.lastGame")}
					</h2>
					{lastGame && (
						<p className="text-sm font-semibold text-on-surface">
							<GameResultText event={lastGame} />
						</p>
					)}
					<TextAreaField
						label={t("coach.yearPlan.lastGameNotes")}
						value={lastGameNotes}
						onChange={setLastGameNotes}
						onBlur={() => void save({})}
						maxLength={2000}
						disabled={readOnly}
					/>
				</section>
				<section className="space-y-2 border border-border bg-surface p-3.5">
					<h2 className="text-base font-semibold text-on-surface">
						{t("coach.yearPlan.opponent")}
					</h2>
					{games.map((event) => {
						const game = event.game;
						if (!game) return null;
						const { date, time } = lisbonParts(event.startsAt);
						const title = gameTitle(game);
						return (
							<div key={event.id} className="space-y-0.5 text-sm text-on-surface">
								{teamId ? (
									<Link
										to={eventHref(teamId, event)}
										className="font-semibold text-primary hover:underline"
									>
										{title}
									</Link>
								) : (
									<p className="font-semibold">{title}</p>
								)}
								<p className="first-letter:uppercase">
									{dayTitle(date)},{" "}
									{event.timeTbd ? t("coach.yearPlan.hint.timeTbd") : time.replace(":", "h")}
								</p>
								{gameDetails(game).length > 0 && <p>{gameDetails(game).join(" · ")}</p>}
								{(game.venue ?? event.location) && (
									<p className="text-text-light">{game.venue ?? event.location}</p>
								)}
							</div>
						);
					})}
					<TextAreaField
						label={t("coach.yearPlan.opponentNotes")}
						value={opponentNotes}
						onChange={setOpponentNotes}
						onBlur={() => void save({})}
						maxLength={2000}
						disabled={readOnly}
					/>
				</section>
			</div>
			<p role="status" className="text-right text-sm text-text-light">
				{busy ? t("common.saving") : saved ? t("coach.yearPlan.weekSaved") : ""}
			</p>
		</div>
	);
}
