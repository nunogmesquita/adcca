import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { TeamEvent } from "@/api/coachCalendar";
import type { WeekPlan, WeekPlanInput } from "@/api/coachPlan";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Alert } from "@/components/ui/Alert";
import { MultiSelectChips } from "@/components/ui/MultiSelectChips";
import { t } from "@/i18n";
import { dayTitle } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { hourText, lisbonParts } from "../calendar/calendarDates";
import { gameDetails, gameTitle } from "../calendar/eventStyle";
import { eventHref } from "../plan/seasonPlan";
import { GameResultText } from "./GameResultText";

/** The most objectives ticked from the block for one week. */
export const MAX_OBJECTIVES = 6;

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

/** Ticked from the block: the objectives the block offers; anything else is the coach's own text. */
export function splitObjectives(objectives: readonly string[], offered: readonly string[]) {
	return {
		picked: objectives.filter((o) => offered.includes(o)),
		text: objectives.filter((o) => !offered.includes(o)).join("\n"),
	};
}

/** One box of the three: its title, what it tells, then its text box, which grows to end level with the others'. */
const BOX = "flex flex-col gap-2 border border-border bg-surface p-3.5";

/**
 * The week's objectives (ticked from its block or written), and the notes on the last game and the
 * next opponent.
 */
export function WeekObjectives({
	week,
	offered,
	lastGame,
	games = [],
	teamId,
	readOnly,
	onSave,
}: WeekObjectivesProps) {
	const [picked, setPicked] = useState(() => splitObjectives(week.objectives, offered).picked);
	const [objectivesText, setObjectivesText] = useState(
		() => splitObjectives(week.objectives, offered).text,
	);
	const [lastGameNotes, setLastGameNotes] = useState(week.lastGameNotes ?? "");
	const [opponentNotes, setOpponentNotes] = useState(week.opponentNotes ?? "");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// The block's objectives, as a value: the list itself is a new one on every render.
	const offeredKey = offered.join("\n");
	// biome-ignore lint/correctness/useExhaustiveDependencies: offeredKey stands for offered
	useEffect(() => {
		const split = splitObjectives(week.objectives, offered);
		setPicked(split.picked);
		setObjectivesText(split.text);
		setLastGameNotes(week.lastGameNotes ?? "");
		setOpponentNotes(week.opponentNotes ?? "");
	}, [week, offeredKey]);

	const [saved, setSaved] = useState(false);

	/** Saves as the coach goes: a pick at once, a note when its box is left. */
	const save = async (next: {
		picked?: string[];
		lastGameNotes?: string;
		opponentNotes?: string;
	}) => {
		const { picked: nextPicked, ...notes } = next;
		const objectives = [...(nextPicked ?? picked), objectivesText.trim()].filter(Boolean);
		const input = { objectives, lastGameNotes, opponentNotes, ...notes };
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
			setError(errorMessage(err, t("coach.yearPlan.errorSave")));
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="space-y-3">
			{error && <Alert>{error}</Alert>}
			<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
				<section className={BOX}>
					<h2 className="text-base font-semibold text-on-surface">
						{t("coach.yearPlan.weekObjectives")}
					</h2>
					{offered.length > 0 && (
						<div>
							<MultiSelectChips
								options={[...offered]}
								selected={picked}
								onChange={(next) => {
									const chosen = next.slice(-MAX_OBJECTIVES);
									setPicked(chosen);
									void save({ picked: chosen });
								}}
								disabled={readOnly}
							/>
						</div>
					)}
					<TextAreaField
						label={t("coach.yearPlan.objectivesText")}
						value={objectivesText}
						onChange={setObjectivesText}
						onBlur={() => void save({})}
						maxLength={2000}
						disabled={readOnly}
						grow
					/>
				</section>
				<section className={BOX}>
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
						grow
					/>
				</section>
				<section className={BOX}>
					<h2 className="text-base font-semibold text-on-surface">
						{t("coach.yearPlan.opponent")}
					</h2>
					<div className="space-y-2 empty:hidden">
						{games.map((event) => {
							const game = event.game;
							if (!game) return null;
							const { date, time } = lisbonParts(event.startsAt);
							const title = gameTitle(game);
							const href = teamId ? eventHref(teamId, event) : null;
							return (
								<div key={event.id} className="space-y-0.5 text-sm text-on-surface">
									{href ? (
										<Link to={href} className="font-semibold text-primary hover:underline">
											{title}
										</Link>
									) : (
										<p className="font-semibold">{title}</p>
									)}
									<p className="first-letter:uppercase">
										{dayTitle(date)},{" "}
										{event.timeTbd ? t("coach.yearPlan.hint.timeTbd") : hourText(time)}
									</p>
									{gameDetails(game).length > 0 && <p>{gameDetails(game).join(" · ")}</p>}
									{(game.venue ?? event.location) && (
										<p className="text-text-light">{game.venue ?? event.location}</p>
									)}
								</div>
							);
						})}
					</div>
					<TextAreaField
						label={t("coach.yearPlan.opponentNotes")}
						value={opponentNotes}
						onChange={setOpponentNotes}
						onBlur={() => void save({})}
						maxLength={2000}
						disabled={readOnly}
						grow
					/>
				</section>
			</div>
			<p role="status" className="text-right text-sm text-text-light">
				{busy ? t("common.saving") : saved ? t("coach.yearPlan.weekSaved") : ""}
			</p>
		</div>
	);
}
