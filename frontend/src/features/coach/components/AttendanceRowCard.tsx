import { useId, useState } from "react";
import { Link } from "react-router";
import {
	ATTENDANCE_STATUSES,
	type AttendanceRow,
	trained,
	type Wellness,
} from "@/api/coachAttendance";
import { NumberInput } from "@/components/form/NumberInput";
import { SelectField } from "@/components/form/SelectField";
import { Avatar, Icon } from "@/components/ui";
import { Badge } from "@/components/ui/Badge";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { usePanelBase } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";
import { shortName } from "@/utils/shortName";
import { withEffort, withMinutes, withStatus } from "../attendance/attendanceSheet";
import { AttendanceStatusPicker } from "./AttendanceStatusPicker";

const EFFORT = Array.from({ length: 11 }, (_, i) => i);
const WELLNESS_SCALE = Array.from({ length: 7 }, (_, i) => String(i + 1));
const NOTE_MAX = 500;

const WELLNESS_FIELDS = [
	["sleep", "coach.attendance.sleep"],
	["fatigue", "coach.attendance.fatigue"],
	["stress", "coach.attendance.stress"],
	["soreness", "coach.attendance.soreness"],
] as const;

interface AttendanceRowCardProps {
	readonly row: AttendanceRow;
	readonly minutes: number;
	/** Asks each athlete who trained the perceived effort (0 to 10). */
	readonly effortEnabled: boolean;
	/** Also asks the four wellness questions. */
	readonly wellnessEnabled: boolean;
	readonly onChange: (row: AttendanceRow) => void;
	/** Only guests and trial children can be taken off the sheet. */
	readonly onRemove?: () => void;
	/** For sports with no shirts, effort or injuries: just who came, and a note. */
	readonly lean?: boolean;
	/** Unique on the page, so the radio groups don't share a name. */
	readonly index: number;
}

/**
 * One athlete on the attendance sheet, one line: number, name and status, with a note on demand;
 * under it, effort and wellness for those who trained when the training asks them.
 */
export function AttendanceRowCard({
	row,
	minutes,
	effortEnabled,
	wellnessEnabled,
	onChange,
	onRemove,
	lean = false,
	index,
}: AttendanceRowCardProps) {
	const minutesId = useId();
	const base = usePanelBase();
	// The note stays out of the way until the coach asks for it, or there already is one.
	const [noteOpen, setNoteOpen] = useState(Boolean(row.note));
	const didTrain = trained(row.status);
	const wellness: Wellness = row.wellness ?? {
		sleep: null,
		fatigue: null,
		stress: null,
		soreness: null,
	};

	const statuses = ATTENDANCE_STATUSES.filter(
		(value) => !lean || value !== "INJURED" || row.status === "INJURED",
	);
	const showDetails = !lean && didTrain && !row.trial && (row.status === "LATE" || effortEnabled);

	return (
		<li className="px-3 py-2.5 md:px-4">
			<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
				{!lean && (
					<span className="w-7 shrink-0 text-center font-display text-xl leading-none text-primary">
						{row.jerseyNumber ?? "–"}
					</span>
				)}
				{!row.trial && (
					<Avatar initial={initials(row.name)} photoUrl={row.photoUrl} alt="" size="xs" />
				)}
				<p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
					{row.athleteId ? (
						<Link
							to={
								row.guest
									? `${base}/atletas/${row.athleteId}`
									: `../plantel?atleta=${row.athleteId}`
							}
							className="truncate text-sm font-semibold text-on-surface hover:text-primary hover:underline"
						>
							{shortName(row.name)}
						</Link>
					) : (
						<span className="truncate text-sm font-semibold text-on-surface">
							{shortName(row.name)}
						</span>
					)}
					{row.guest && <Badge variant="blue">{t("coach.attendance.guest")}</Badge>}
					{row.trial && <Badge variant="navy">{t("coach.attendance.trial")}</Badge>}
					{row.injured && !lean && <Badge variant="red">{t("coach.attendance.injured")}</Badge>}
					{row.birthYear != null && row.guest && (
						<span className="text-xs text-text-light">{row.birthYear}</span>
					)}
				</p>
				<div className="flex shrink-0 items-center gap-1">
					<AttendanceStatusPicker
						name={row.name}
						group={`status-${index}`}
						options={statuses}
						value={row.status}
						onChange={(status) => onChange(withStatus(row, status, minutes))}
					/>
					{noteOpen ? (
						// Nothing to say after all: the note closes, and whatever was typed goes with it.
						<button
							type="button"
							onClick={() => {
								setNoteOpen(false);
								if (row.note) onChange({ ...row, note: null });
							}}
							aria-label={t("coach.attendance.removeNote", { name: row.name })}
							title={t("coach.attendance.removeNote", { name: row.name })}
							className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted transition hover:text-on-surface"
						>
							<Icon name="playlist_remove" />
						</button>
					) : (
						<button
							type="button"
							onClick={() => setNoteOpen(true)}
							aria-label={t("coach.attendance.addNote", { name: row.name })}
							className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted transition hover:text-on-surface"
						>
							<Icon name="edit_note" />
						</button>
					)}
					{onRemove && (
						<button
							type="button"
							onClick={onRemove}
							aria-label={t("coach.attendance.removeRow", { name: row.name })}
							className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted transition hover:text-status-danger-text"
						>
							<Icon name="close" />
						</button>
					)}
				</div>
			</div>

			{showDetails && (
				<div className="mt-3 space-y-3 md:pl-10">
					{row.status === "LATE" && (
						<div className="max-w-40">
							<label htmlFor={minutesId} className="text-label mb-1 block text-on-surface">
								{t("coach.attendance.minutesTrained")}
							</label>
							<NumberInput
								id={minutesId}
								className="form-input"
								value={row.minutes ?? minutes}
								min={0}
								max={minutes}
								onChange={(value) => onChange(withMinutes(row, value))}
							/>
						</div>
					)}
					{effortEnabled && (
						<ChipGroup<string>
							legend={`${t("coach.attendance.effort")} · ${row.name}`}
							name={`effort-${index}`}
							options={EFFORT.map((n) => ({ value: String(n), label: String(n) }))}
							value={row.rpe == null ? null : String(row.rpe)}
							onChange={(v) => onChange(withEffort(row, Number(v), minutes))}
							hint={effortHint(row.rpe, row.loadAu)}
						/>
					)}
					{effortEnabled && wellnessEnabled && (
						<fieldset>
							<legend className="text-label mb-1 text-on-surface">
								{t("coach.attendance.wellness")}
							</legend>
							<p className="mb-2 text-xs text-text-light">{t("coach.attendance.wellnessHint")}</p>
							<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
								{WELLNESS_FIELDS.map(([key, label]) => (
									<SelectField
										key={key}
										label={t(label)}
										value={wellness[key]?.toString() ?? ""}
										nullable
										nullLabel="—"
										onChange={(v) =>
											onChange({
												...row,
												wellness: { ...wellness, [key]: v === "" ? null : Number(v) },
											})
										}
										options={WELLNESS_SCALE.map((n) => ({ value: n, label: n }))}
									/>
								))}
							</div>
						</fieldset>
					)}
				</div>
			)}

			{noteOpen && (
				<label className="mt-2 block md:pl-10">
					<span className="sr-only">
						{t("coach.attendance.note")} · {row.name}
					</span>
					<input
						type="text"
						value={row.note ?? ""}
						maxLength={NOTE_MAX}
						// biome-ignore lint/a11y/noAutofocus: opened by the coach's tap on the note button
						autoFocus={!row.note}
						onChange={(e) => onChange({ ...row, note: e.target.value })}
						placeholder={`${t("coach.attendance.note")}: ${t("coach.attendance.notePlaceholder")}`}
						className="min-h-10 w-full rounded border border-border bg-surface px-2 text-base text-on-surface focus:border-on-surface focus:outline-none md:text-sm"
					/>
				</label>
			)}
		</li>
	);
}

function effortHint(rpe: number | null, load: number | null): string | undefined {
	if (rpe == null) return undefined;
	const anchors: Record<number, string> = {
		0: t("coach.attendance.effort0"),
		3: t("coach.attendance.effort3"),
		5: t("coach.attendance.effort5"),
		7: t("coach.attendance.effort7"),
		10: t("coach.attendance.effort10"),
	};
	const anchor = anchors[rpe];
	const loadText = load == null ? "" : t("coach.attendance.effortLoad", { load: String(load) });
	return [anchor, loadText].filter(Boolean).join(" · ") || undefined;
}
