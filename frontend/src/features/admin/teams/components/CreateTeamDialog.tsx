import type React from "react";
import { useMemo, useState } from "react";
import type { AdminActivity } from "@/api/activities";
import type { Coach } from "@/api/coaches";
import type { ScheduleSlotRequest } from "@/api/teams.ts";
import { TextField } from "@/components/form/TextField";
import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";

interface CreateTeamDialogProps {
	sports: string[];
	coaches: Coach[];
	activities: AdminActivity[];
	onConfirm: (
		name: string,
		activityId: string,
		coachIds: string[] | undefined,
		schedule: ScheduleSlotRequest[] | undefined,
		/** Null follows the activity's group. */
		whatsappGroupLink: string | null,
	) => void;
	onCancel: () => void;
	/** If provided, pre-fills the form for editing */
	initialName?: string;
	initialCoachIds?: string[];
	initialActivityId?: string;
	initialSchedule?: ScheduleSlotRequest[];
	initialWhatsappGroupLink?: string | null;
	title?: string;
	/** When editing, hide sport/activity selection */
	editMode?: boolean;
}

const WEEKDAY_LABELS: Record<string, string> = {
	MONDAY: t("data.weekdaysAbbr.MONDAY"),
	TUESDAY: t("data.weekdaysAbbr.TUESDAY"),
	WEDNESDAY: t("data.weekdaysAbbr.WEDNESDAY"),
	THURSDAY: t("data.weekdaysAbbr.THURSDAY"),
	FRIDAY: t("data.weekdaysAbbr.FRIDAY"),
	SATURDAY: t("data.weekdaysAbbr.SATURDAY"),
	SUNDAY: t("data.weekdaysAbbr.SUNDAY"),
};

function slotKey(slot: { weekday: string; startTime: string; endTime: string }): string {
	return `${slot.weekday}-${slot.startTime}-${slot.endTime}`;
}

export function CreateTeamDialog({
	sports,
	coaches,
	activities,
	onConfirm,
	onCancel,
	initialName = "",
	initialCoachIds = [],
	initialActivityId = "",
	initialSchedule,
	initialWhatsappGroupLink,
	title = t("admin.teams.createTeam"),
	editMode = false,
}: Readonly<CreateTeamDialogProps>) {
	const [name, setName] = useState(initialName);
	const [selectedCoachIds, setSelectedCoachIds] = useState<Set<string>>(
		() => new Set(initialCoachIds),
	);
	const [selectedSport, setSelectedSport] = useState(
		() => activities.find((a) => a.id === initialActivityId)?.sport ?? sports[0] ?? "",
	);
	const [whatsappGroupLink, setWhatsappGroupLink] = useState(initialWhatsappGroupLink ?? "");
	const [activityId, setActivityId] = useState(initialActivityId);

	// Schedule slot selection — tracks which slots are selected by their key
	const [selectedSlots, setSelectedSlots] = useState<Set<string>>(() => {
		if (initialSchedule) {
			return new Set(initialSchedule.map((s) => slotKey(s)));
		}
		return new Set<string>();
	});

	const sportActivities = useMemo(
		() => activities.filter((a) => a.sport === selectedSport),
		[activities, selectedSport],
	);

	// Only coaches who list the team's sport as a speciality; coaches already on the
	// team stay visible so editing never silently drops them.
	const sportCoaches = useMemo(
		() => coaches.filter((c) => c.sports.includes(selectedSport) || initialCoachIds.includes(c.id)),
		[coaches, selectedSport, initialCoachIds],
	);

	// Get the selected activity's schedule slots
	const selectedActivity = useMemo(
		() => activities.find((a) => a.id === (activityId || initialActivityId)),
		[activities, activityId, initialActivityId],
	);

	const activitySchedule = selectedActivity?.schedule ?? [];

	const toggleSlot = (slot: { weekday: string; startTime: string; endTime: string }) => {
		const key = slotKey(slot);
		setSelectedSlots((prev) => {
			const next = new Set(prev);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});
	};

	const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
		e.preventDefault();
		if (!name.trim()) return;
		const targetActivity = activityId || sportActivities[0]?.id;
		if (!targetActivity && !editMode) return;

		// Build schedule from selected slots (only if some but not all are selected)
		let schedule: ScheduleSlotRequest[] | undefined;
		if (selectedSlots.size > 0 && selectedSlots.size < activitySchedule.length) {
			schedule = activitySchedule
				.filter((s) => selectedSlots.has(slotKey(s)))
				.map((s) => ({ weekday: s.weekday, startTime: s.startTime, endTime: s.endTime }));
		} else if (selectedSlots.size === activitySchedule.length) {
			// All selected = inherit from activity (null)
			schedule = undefined;
		}

		onConfirm(
			name.trim(),
			targetActivity || initialActivityId,
			selectedCoachIds.size > 0 ? [...selectedCoachIds] : undefined,
			schedule,
			whatsappGroupLink.trim() || null,
		);
	};

	const canSubmit = name.trim() && (editMode || activityId || sportActivities.length > 0);

	return (
		<Dialog open={true} onClose={onCancel} title={title} maxWidth="max-w-md">
			<form onSubmit={handleSubmit} className="max-h-[70vh] overflow-y-auto">
				<div className="space-y-4">
					{/* Sport & Activity selection — only in create mode */}
					{!editMode && (
						<>
							<div>
								<label htmlFor="team-sport" className="block text-xs font-medium text-text-light">
									{t("admin.teams.sport")}
								</label>
								<select
									id="team-sport"
									value={selectedSport}
									onChange={(e) => {
										setSelectedSport(e.target.value);
										setActivityId("");
										setSelectedSlots(new Set());
										// Drop coaches that don't have the new sport as a speciality
										setSelectedCoachIds((prev) => {
											const allowed = new Set(
												coaches.filter((c) => c.sports.includes(e.target.value)).map((c) => c.id),
											);
											return new Set([...prev].filter((id) => allowed.has(id)));
										});
									}}
									className="form-input mt-1 w-full"
									aria-label={t("admin.teams.sport")}
								>
									{sports.map((s) => (
										<option key={s} value={s}>
											{s}
										</option>
									))}
								</select>
							</div>

							<div>
								<label
									htmlFor="team-activity"
									className="block text-xs font-medium text-text-light"
								>
									{t("admin.teams.levelActivity")}
								</label>
								<select
									id="team-activity"
									value={activityId}
									onChange={(e) => {
										setActivityId(e.target.value);
										setSelectedSlots(new Set());
									}}
									className="form-input mt-1 w-full"
									aria-label={t("admin.teams.levelActivity")}
									required
								>
									<option value="">{t("admin.teams.selectPlaceholder")}</option>
									{sportActivities.map((a) => (
										<option key={a.id} value={a.id}>
											{a.level}
										</option>
									))}
								</select>
							</div>
						</>
					)}

					<div>
						<label htmlFor="team-name" className="block text-xs font-medium text-text-light">
							{t("admin.teams.teamName")}
						</label>
						<input
							id="team-name"
							type="text"
							value={name}
							onChange={(e) => setName(e.target.value)}
							placeholder={t("admin.teams.teamNamePlaceholder")}
							className="form-input mt-1 w-full"
							autoFocus
							required
						/>
					</div>

					<div>
						<label htmlFor="team-coach" className="block text-xs font-medium text-text-light">
							{t("admin.teams.coachOptional")}
						</label>
						<div className="mt-1 max-h-32 overflow-y-auto rounded-lg border border-border p-2 space-y-1">
							{sportCoaches.map((coach) => (
								<label
									key={coach.id}
									className={`flex min-h-11 items-center gap-2 px-2 py-1 cursor-pointer transition ${
										selectedCoachIds.has(coach.id)
											? "bg-surface-container border border-navy-fill"
											: "hover:bg-bg-light border border-transparent"
									}`}
								>
									<input
										type="checkbox"
										checked={selectedCoachIds.has(coach.id)}
										onChange={() => {
											setSelectedCoachIds((prev) => {
												const next = new Set(prev);
												if (next.has(coach.id)) next.delete(coach.id);
												else next.add(coach.id);
												return next;
											});
										}}
										className="h-4 w-4 rounded border-outline text-primary checkbox-primary"
									/>
									<span className="text-sm text-on-surface">{coach.name}</span>
								</label>
							))}
							{sportCoaches.length === 0 && (
								<p className="text-xs text-text-light italic">{t("common.noCoach")}</p>
							)}
						</div>
					</div>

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
							{selectedActivity && !selectedActivity.whatsappGroupLink
								? t("admin.teams.whatsappHintNone", { level: selectedActivity.level })
								: t("admin.teams.whatsappHint")}
						</p>
					</div>

					{/* Schedule slot selection */}
					{activitySchedule.length > 0 && (
						<div>
							<p className="block text-xs font-medium text-text-light">
								{t("admin.teams.scheduleLabel")}
							</p>
							<p className="mt-0.5 text-[10px] text-text-light">{t("admin.teams.scheduleHint")}</p>
							<div className="mt-2 space-y-1.5">
								{activitySchedule.map((slot) => {
									const key = slotKey(slot);
									const isSelected = selectedSlots.has(key);
									return (
										<label
											key={key}
											className={`flex min-h-11 items-center gap-2 border px-3 py-2 cursor-pointer transition ${
												isSelected
													? "border-navy-fill bg-surface-container"
													: "border-outline hover:bg-surface-dim"
											}`}
										>
											<input
												type="checkbox"
												checked={isSelected}
												onChange={() => toggleSlot(slot)}
												className="checkbox-primary"
											/>
											<span className="text-sm font-medium text-on-surface">
												{WEEKDAY_LABELS[slot.weekday] ?? slot.weekday}
											</span>
											<span className="text-sm text-text-light">
												{slot.startTime} – {slot.endTime}
											</span>
										</label>
									);
								})}
							</div>
						</div>
					)}
				</div>

				<DialogFooter>
					<Button variant="outline" onClick={onCancel}>
						{t("common.cancel")}
					</Button>
					<Button type="submit" disabled={!canSubmit}>
						{initialName ? t("common.save") : t("common.create")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
