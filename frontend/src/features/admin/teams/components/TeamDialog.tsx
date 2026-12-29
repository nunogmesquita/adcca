import { useState } from "react";
import type { AdminActivity } from "@/api/activities";
import type { Coach } from "@/api/coaches";
import type { CreateTeamRequest, ScheduleSlotRequest, Team } from "@/api/teams";
import { Field, SelectField } from "@/components/form";
import { TextField } from "@/components/form/TextField";
import { FormDialog } from "@/components/ui";
import { weekdayShortLabel } from "@/data/constants";
import { t } from "@/i18n";

interface TeamDialogProps {
	/** The team being changed, or null for a new one. */
	readonly team: Team | null;
	readonly sports: readonly string[];
	readonly coaches: readonly Coach[];
	readonly activities: readonly AdminActivity[];
	/** A rejection is shown in the dialog. */
	readonly onSave: (team: CreateTeamRequest) => Promise<void>;
	readonly onClose: () => void;
}

const slotKey = (slot: ScheduleSlotRequest) => `${slot.weekday}-${slot.startTime}-${slot.endTime}`;

/** The set without [item], or with it when it wasn't there. */
function toggled(set: ReadonlySet<string>, item: string): ReadonlySet<string> {
	const next = new Set(set);
	if (!next.delete(item)) next.add(item);
	return next;
}

/** A team: its escalão when it is new, then its name, coaches, WhatsApp group and training times. */
export function TeamDialog({
	team,
	sports,
	coaches,
	activities,
	onSave,
	onClose,
}: TeamDialogProps) {
	const [name, setName] = useState(team?.name ?? "");
	const [sport, setSport] = useState(team?.sport ?? sports[0] ?? "");
	const [activityId, setActivityId] = useState(team?.activityId ?? "");
	const [whatsappGroupLink, setWhatsappGroupLink] = useState(team?.whatsappGroupLink ?? "");
	const teamCoaches = team?.coaches.map((c) => c.id) ?? [];
	const [coachIds, setCoachIds] = useState<ReadonlySet<string>>(new Set(teamCoaches));
	const [slots, setSlots] = useState<ReadonlySet<string>>(
		new Set((team?.schedule ?? []).map(slotKey)),
	);

	const activity = activities.find((a) => a.id === activityId);
	const schedule = activity?.schedule ?? [];
	const ownSchedule = schedule.filter((slot) => slots.has(slotKey(slot)));
	// Coaches who list the sport; the team's own stay, so an edit never drops one unseen.
	const offered = coaches.filter((c) => c.sports.includes(sport) || teamCoaches.includes(c.id));

	function changeSport(next: string) {
		setSport(next);
		setActivityId("");
		setSlots(new Set());
		const teachesIt = (id: string) => coaches.some((c) => c.id === id && c.sports.includes(next));
		setCoachIds(new Set([...coachIds].filter(teachesIt)));
	}

	const save = () =>
		onSave({
			activityId,
			name: name.trim(),
			coachIds: [...coachIds],
			// None or all of them: the team follows its activity's.
			schedule:
				ownSchedule.length > 0 && ownSchedule.length < schedule.length
					? ownSchedule.map(({ weekday, startTime, endTime }) => ({ weekday, startTime, endTime }))
					: undefined,
			whatsappGroupLink: whatsappGroupLink.trim() || null,
		});

	return (
		<FormDialog
			title={t(team ? "admin.teams.editTitle" : "admin.teams.createTeam")}
			maxWidth="max-w-md"
			submitLabel={t(team ? "common.save" : "common.create")}
			submitDisabled={!name.trim()}
			onSubmit={save}
			onClose={onClose}
		>
			{!team && (
				<>
					<SelectField
						label={t("admin.teams.sport")}
						value={sport}
						options={sports.map((s) => ({ value: s, label: s }))}
						onChange={changeSport}
					/>
					<SelectField
						label={t("admin.teams.levelActivity")}
						value={activityId}
						options={activities
							.filter((a) => a.sport === sport)
							.map((a) => ({ value: a.id, label: a.level }))}
						onChange={(id) => {
							setActivityId(id);
							setSlots(new Set());
						}}
						placeholder={t("admin.teams.selectPlaceholder")}
						required
					/>
				</>
			)}
			<Field
				label={t("admin.teams.teamName")}
				value={name}
				onChange={setName}
				placeholder={t("admin.teams.teamNamePlaceholder")}
				required
			/>
			<fieldset>
				<legend className="text-label mb-1 text-on-surface-variant">
					{t("admin.teams.coachOptional")}
				</legend>
				<div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
					{offered.map((coach) => (
						<TickRow
							key={coach.id}
							checked={coachIds.has(coach.id)}
							onToggle={() => setCoachIds(toggled(coachIds, coach.id))}
						>
							{coach.name}
						</TickRow>
					))}
					{offered.length === 0 && (
						<p className="text-xs text-text-light italic">{t("common.noCoach")}</p>
					)}
				</div>
			</fieldset>
			<div>
				<TextField
					label={t("admin.teams.whatsappLabel")}
					type="url"
					value={whatsappGroupLink}
					onChange={setWhatsappGroupLink}
					placeholder="https://chat.whatsapp.com/..."
					pattern="\s*https://chat\.whatsapp\.com/.+"
					title={t("admin.teams.whatsappInvalid")}
					maxLength={500}
				/>
				<p className="mt-1 text-xs text-text-light">
					{activity && !activity.whatsappGroupLink
						? t("admin.teams.whatsappHintNone", { level: activity.level })
						: t("admin.teams.whatsappHint")}
				</p>
			</div>
			{schedule.length > 0 && (
				<fieldset>
					<legend className="text-label text-on-surface-variant">
						{t("admin.teams.scheduleLabel")}
					</legend>
					<p className="mt-0.5 text-xs text-text-light">{t("admin.teams.scheduleHint")}</p>
					<div className="mt-2 space-y-1.5">
						{schedule.map((slot) => (
							<TickRow
								key={slotKey(slot)}
								checked={slots.has(slotKey(slot))}
								onToggle={() => setSlots(toggled(slots, slotKey(slot)))}
							>
								{weekdayShortLabel(slot.weekday)}{" "}
								<span className="font-normal text-text-light">
									{slot.startTime} – {slot.endTime}
								</span>
							</TickRow>
						))}
					</div>
				</fieldset>
			)}
		</FormDialog>
	);
}

/** One line of a list to tick, as tall as a finger. */
function TickRow({
	checked,
	onToggle,
	children,
}: Readonly<{ checked: boolean; onToggle: () => void; children: React.ReactNode }>) {
	return (
		<label
			className={`flex min-h-11 cursor-pointer items-center gap-2 border px-3 py-1 text-sm font-medium text-on-surface transition ${
				checked ? "border-navy-fill bg-surface-container" : "border-outline hover:bg-surface-dim"
			}`}
		>
			<input type="checkbox" checked={checked} onChange={onToggle} className="checkbox-primary" />
			<span>{children}</span>
		</label>
	);
}
