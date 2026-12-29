import { useEffect, useState } from "react";
import { fetchWeekPlan, saveWeekPlan, type WeekPlan } from "@/api/coachPlan";
import { TextAreaField } from "@/components/form/TextAreaField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { IconButton } from "@/components/ui/IconButton";
import { MultiSelectChips } from "@/components/ui/MultiSelectChips";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { MAX_OBJECTIVES, splitObjectives } from "./WeekObjectives";

interface CurrentWeekObjectivesProps {
	readonly teamId: string;
	/** Monday of the week. */
	readonly monday: string;
	/** What the week's training block offers to tick. */
	readonly offered: readonly string[];
	readonly readOnly?: boolean;
}

/**
 * The week's objectives in one line, beside the microciclo's title, as written on Microciclo; a
 * pencil opens them to change, the notes on the games left as they are.
 */
export function CurrentWeekObjectives({
	teamId,
	monday,
	offered,
	readOnly = false,
}: CurrentWeekObjectivesProps) {
	const [week, setWeek] = useState<WeekPlan | null>(null);
	const [editing, setEditing] = useState(false);

	useEffect(() => {
		let cancelled = false;
		fetchWeekPlan(teamId, monday)
			.then((loaded) => !cancelled && setWeek(loaded))
			// The objectives are an extra here: the trainings still show without them.
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, [teamId, monday]);

	if (!week) return null;
	const objectives = week.objectives.filter(Boolean);
	if (objectives.length === 0 && readOnly) return null;

	return (
		<>
			<span className="inline-flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
				{objectives.length > 0 ? (
					<>
						<span className="font-normal">· {t("coach.yearPlan.weekObjectives")}:</span>
						<span className="font-normal text-on-surface">{objectives.join(" · ")}</span>
					</>
				) : (
					<span className="font-normal">· {t("coach.units.noObjectives")}</span>
				)}
				{!readOnly && (
					<IconButton
						icon="edit"
						label={t("coach.units.editObjectives")}
						onClick={() => setEditing(true)}
					/>
				)}
			</span>
			{editing && (
				<ObjectivesDialog
					week={week}
					offered={offered}
					onClose={() => setEditing(false)}
					onSave={async (next) => {
						setWeek(
							await saveWeekPlan(teamId, monday, {
								objectives: next,
								lastGameNotes: week.lastGameNotes,
								opponentNotes: week.opponentNotes,
							}),
						);
						setEditing(false);
					}}
				/>
			)}
		</>
	);
}

function ObjectivesDialog({
	week,
	offered,
	onClose,
	onSave,
}: {
	readonly week: WeekPlan;
	readonly offered: readonly string[];
	readonly onClose: () => void;
	readonly onSave: (objectives: string[]) => Promise<void>;
}) {
	const split = splitObjectives(week.objectives, offered);
	const [picked, setPicked] = useState(split.picked);
	const [text, setText] = useState(split.text);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const save = async () => {
		setBusy(true);
		setError(null);
		try {
			await onSave([...picked, text.trim()].filter(Boolean));
		} catch (err) {
			setError(errorMessage(err, t("coach.yearPlan.errorSave")));
			setBusy(false);
		}
	};

	return (
		<Dialog open onClose={onClose} title={t("coach.yearPlan.weekObjectives")}>
			<div className="space-y-4">
				{error && <Alert>{error}</Alert>}
				{offered.length > 0 && (
					<MultiSelectChips
						options={[...offered]}
						selected={picked}
						onChange={(next) => setPicked(next.slice(-MAX_OBJECTIVES))}
					/>
				)}
				<TextAreaField
					label={t("coach.yearPlan.objectivesText")}
					value={text}
					onChange={setText}
					maxLength={2000}
				/>
				<div className="flex justify-end gap-2">
					<Button variant="outline" onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button onClick={() => void save()} disabled={busy}>
						{busy ? t("common.saving") : t("common.save")}
					</Button>
				</div>
			</div>
		</Dialog>
	);
}
