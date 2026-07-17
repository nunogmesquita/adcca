import { useMemo, useState } from "react";
import type { AdminActivity, Coach } from "../../../../api/admin";
import type { ScheduleSlotRequest } from "../../../../api/teams";

interface CreateTeamDialogProps {
	coaches: Coach[];
	activities: AdminActivity[];
	onConfirm: (
		name: string,
		activityId: string,
		coachId: string | undefined,
		schedule: ScheduleSlotRequest[] | undefined,
	) => void;
	onCancel: () => void;
	/** If provided, pre-fills the form for editing */
	initialName?: string;
	initialCoachId?: string | null;
	initialActivityId?: string;
	initialSchedule?: ScheduleSlotRequest[];
	title?: string;
	/** When editing, hide sport/activity selection */
	editMode?: boolean;
}

const SPORTS = [
	{ key: "FUTSAL", label: "Futsal" },
	{ key: "VOLEIBOL", label: "Voleibol" },
	{ key: "XADREZ", label: "Xadrez" },
	{ key: "DANCA_CRIATIVA", label: "Dança Criativa" },
	{ key: "GINASTICA", label: "Ginástica" },
	{ key: "ADAPT_MEIO_AQUATICO", label: "Adapt. Meio Aquático" },
	{ key: "PATINAGEM", label: "Patinagem" },
	{ key: "TENIS", label: "Ténis" },
	{ key: "KARATE", label: "Karaté" },
];

const WEEKDAY_LABELS: Record<string, string> = {
	MONDAY: "Seg",
	TUESDAY: "Ter",
	WEDNESDAY: "Qua",
	THURSDAY: "Qui",
	FRIDAY: "Sex",
	SATURDAY: "Sáb",
	SUNDAY: "Dom",
};

function slotKey(slot: {
	weekday: string;
	weekdayKey?: string;
	startTime: string;
	endTime: string;
}): string {
	const wd = slot.weekdayKey ?? slot.weekday;
	return `${wd}-${slot.startTime}-${slot.endTime}`;
}

export function CreateTeamDialog({
	coaches,
	activities,
	onConfirm,
	onCancel,
	initialName = "",
	initialCoachId = null,
	initialActivityId = "",
	initialSchedule,
	title = "Criar equipa",
	editMode = false,
}: CreateTeamDialogProps) {
	const [name, setName] = useState(initialName);
	const [coachId, setCoachId] = useState(initialCoachId ?? "");
	const [selectedSport, setSelectedSport] = useState(
		() => activities.find((a) => a.id === initialActivityId)?.sportKey ?? "FUTSAL",
	);
	const [activityId, setActivityId] = useState(initialActivityId);

	// Schedule slot selection — tracks which slots are selected by their key
	const [selectedSlots, setSelectedSlots] = useState<Set<string>>(() => {
		if (initialSchedule) {
			return new Set(initialSchedule.map((s) => slotKey(s)));
		}
		return new Set<string>();
	});

	const sportActivities = useMemo(
		() => activities.filter((a) => a.sportKey === selectedSport),
		[activities, selectedSport],
	);

	// Get the selected activity's schedule slots
	const selectedActivity = useMemo(
		() => activities.find((a) => a.id === (activityId || initialActivityId)),
		[activities, activityId, initialActivityId],
	);

	const activitySchedule = selectedActivity?.schedule ?? [];

	const toggleSlot = (slot: {
		weekday: string;
		weekdayKey: string;
		startTime: string;
		endTime: string;
	}) => {
		const key = slotKey(slot);
		setSelectedSlots((prev) => {
			const next = new Set(prev);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});
	};

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		if (!name.trim()) return;
		const targetActivity = activityId || sportActivities[0]?.id;
		if (!targetActivity && !editMode) return;

		// Build schedule from selected slots (only if some but not all are selected)
		let schedule: ScheduleSlotRequest[] | undefined;
		if (selectedSlots.size > 0 && selectedSlots.size < activitySchedule.length) {
			schedule = activitySchedule
				.filter((s) => selectedSlots.has(slotKey(s)))
				.map((s) => ({ weekday: s.weekdayKey, startTime: s.startTime, endTime: s.endTime }));
		} else if (selectedSlots.size === activitySchedule.length) {
			// All selected = inherit from activity (null)
			schedule = undefined;
		}

		onConfirm(name.trim(), targetActivity || initialActivityId, coachId || undefined, schedule);
	};

	const canSubmit = name.trim() && (editMode || activityId || sportActivities.length > 0);

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<form
				onSubmit={handleSubmit}
				className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg max-h-[90vh] overflow-y-auto"
			>
				<h3 className="font-heading text-lg font-semibold text-gray-800">{title}</h3>

				<div className="mt-4 space-y-4">
					{/* Sport & Activity selection — only in create mode */}
					{!editMode && (
						<>
							<div>
								<label htmlFor="team-sport" className="block text-xs font-medium text-text-light">
									Modalidade
								</label>
								<select
									id="team-sport"
									value={selectedSport}
									onChange={(e) => {
										setSelectedSport(e.target.value);
										setActivityId("");
										setSelectedSlots(new Set());
									}}
									className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"
									aria-label="Modalidade"
								>
									{SPORTS.map((s) => (
										<option key={s.key} value={s.key}>
											{s.label}
										</option>
									))}
								</select>
							</div>

							<div>
								<label
									htmlFor="team-activity"
									className="block text-xs font-medium text-text-light"
								>
									Escalão / Atividade
								</label>
								<select
									id="team-activity"
									value={activityId}
									onChange={(e) => {
										setActivityId(e.target.value);
										setSelectedSlots(new Set());
									}}
									className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"
									aria-label="Escalão / Atividade"
									required
								>
									<option value="">Selecionar...</option>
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
							Nome da equipa
						</label>
						<input
							id="team-name"
							type="text"
							value={name}
							onChange={(e) => setName(e.target.value)}
							placeholder="Ex: Equipa A"
							className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
							// biome-ignore lint/a11y/noAutofocus: intentional UX for dialog focus
							autoFocus
							required
						/>
					</div>

					<div>
						<label htmlFor="team-coach" className="block text-xs font-medium text-text-light">
							Treinador (opcional)
						</label>
						<select
							id="team-coach"
							value={coachId}
							onChange={(e) => setCoachId(e.target.value)}
							className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"
							aria-label="Treinador (opcional)"
						>
							<option value="">Sem treinador</option>
							{coaches.map((coach) => (
								<option key={coach.id} value={coach.id}>
									{coach.name}
								</option>
							))}
						</select>
					</div>

					{/* Schedule slot selection */}
					{activitySchedule.length > 0 && (
						<div>
							<p className="block text-xs font-medium text-text-light">
								Horários (selecione os desta equipa)
							</p>
							<p className="mt-0.5 text-[10px] text-text-light">
								Se nenhum for selecionado, herda todos os horários da atividade
							</p>
							<div className="mt-2 space-y-1.5">
								{activitySchedule.map((slot) => {
									const key = slotKey(slot);
									const isSelected = selectedSlots.has(key);
									return (
										<label
											key={key}
											className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer transition ${
												isSelected
													? "border-primary bg-primary/5"
													: "border-border hover:border-primary/30"
											}`}
										>
											<input
												type="checkbox"
												checked={isSelected}
												onChange={() => toggleSlot(slot)}
												className="h-4 w-4 rounded border-gray-300 text-primary accent-primary"
											/>
											<span className="text-sm font-medium text-gray-800">
												{WEEKDAY_LABELS[slot.weekdayKey] ?? slot.weekday}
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

				<div className="mt-6 flex justify-end gap-3">
					<button
						type="button"
						onClick={onCancel}
						className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
					>
						Cancelar
					</button>
					<button
						type="submit"
						disabled={!canSubmit}
						className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
					>
						{initialName ? "Guardar" : "Criar"}
					</button>
				</div>
			</form>
		</div>
	);
}
