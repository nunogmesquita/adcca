import { useEffect, useState } from "react";
import {
	type AdminActivity,
	type Coach,
	createActivity,
	createCoach,
	createLevel,
	createSport,
	deleteActivity,
	fetchCoaches,
	fetchLevels,
	fetchSports,
	type Level,
	type Sport,
	updateActivity,
} from "../../../api/admin";
import { SPORTS } from "../../../data/constants";
import { DeleteConfirmDialog } from "./DeleteConfirmDialog";

const sportLabel = (key: string) => SPORTS.find((s) => s.key === key)?.label ?? key;

const LOCATIONS = [
	{ key: "PAVILHAO", label: "Pavilhão" },
	{ key: "GINASIO_PEQUENO", label: "Ginásio Pequeno" },
	{ key: "CAMPO_DA_RAMPA", label: "Campo da Rampa" },
	{ key: "BOSQUE", label: "Bosque" },
	{ key: "SALA_ADCCA", label: "Sala ADCCA" },
	{ key: "SALA_XADREZ", label: "Sala Xadrez" },
	{ key: "PISCINA_DAS_TERMAS", label: "Piscina das Termas" },
];

const PROGRAMS = [
	{ key: "REGULAR", label: "Regular" },
	{ key: "HOOPI", label: "Hoopi" },
];

const WEEKDAYS = [
	{ key: "MONDAY", label: "Segunda-feira" },
	{ key: "TUESDAY", label: "Terça-feira" },
	{ key: "WEDNESDAY", label: "Quarta-feira" },
	{ key: "THURSDAY", label: "Quinta-feira" },
	{ key: "FRIDAY", label: "Sexta-feira" },
];

const SCHOOL_YEARS = [
	"VERDINHOS",
	"VERDES",
	"LARANJAS",
	"AMARELOS",
	"AZUIS",
	"VERMELHOS",
	"ANO_1",
	"ANO_2",
	"ANO_3",
	"ANO_4",
	"ANO_5",
	"ANO_6",
	"ANO_7",
	"ANO_8",
	"ANO_9",
	"ANO_10",
	"ANO_11",
	"ANO_12",
	"ANO_FAC_1",
];

const SCHOOL_YEAR_LABELS: Record<string, string> = {
	VERDINHOS: "Verdinhos",
	VERDES: "Verdes",
	LARANJAS: "Laranjas",
	AMARELOS: "Amarelos",
	AZUIS: "Azuis",
	VERMELHOS: "Vermelhos",
	ANO_1: "1.º Ano",
	ANO_2: "2.º Ano",
	ANO_3: "3.º Ano",
	ANO_4: "4.º Ano",
	ANO_5: "5.º Ano",
	ANO_6: "6.º Ano",
	ANO_7: "7.º Ano",
	ANO_8: "8.º Ano",
	ANO_9: "9.º Ano",
	ANO_10: "10.º Ano",
	ANO_11: "11.º Ano",
	ANO_12: "12.º Ano",
	ANO_FAC_1: "1.º Ano Faculdade",
};

interface ActivityFormProps {
	season: string;
	activity: AdminActivity | null;
	startEditing?: boolean;
	onSave: () => void;
	onCancel: () => void;
	onDelete?: () => void;
}

interface ScheduleEntry {
	weekday: string;
	startTime: string;
	endTime: string;
}

export function ActivityForm({
	season,
	activity,
	startEditing,
	onSave,
	onCancel,
	onDelete,
}: ActivityFormProps) {
	const isEdit = !!activity;
	const [editing, setEditing] = useState(!isEdit || !!startEditing);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [deleteWarning, setDeleteWarning] = useState<string | null>(null);
	const [sports, setSports] = useState<Sport[]>([]);
	const [levels, setLevels] = useState<Level[]>([]);
	const [coaches, setCoaches] = useState<Coach[]>([]);
	const [sport, setSport] = useState(activity?.sportKey || "");
	const [levelId, setLevelId] = useState("");
	const [schedule, setSchedule] = useState<ScheduleEntry[]>(
		activity?.schedule.map((s) => ({
			weekday: s.weekdayKey,
			startTime: s.startTime,
			endTime: s.endTime,
		})) || [{ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }],
	);
	const [coachId, setCoachId] = useState("");
	const [price, setPrice] = useState(String(activity?.price || ""));
	const [location, setLocation] = useState(activity?.locationKey || "");
	const [program, setProgram] = useState(activity?.programKey || "REGULAR");
	const [birthYears, setBirthYears] = useState(activity?.birthYears.join(", ") || "");
	const [selectedSchoolYears, setSelectedSchoolYears] = useState<Set<string>>(
		new Set(activity?.schoolYears.map((s) => s.key) || []),
	);
	const [startDate, setStartDate] = useState(activity?.startDate || "");
	const [note, setNote] = useState(activity?.note || "");
	const [insuranceFee, setInsuranceFee] = useState(
		activity?.insuranceFee != null ? String(activity.insuranceFee) : "",
	);
	const [annualEnrollmentFee, setAnnualEnrollmentFee] = useState(
		activity?.annualEnrollmentFee != null ? String(activity.annualEnrollmentFee) : "",
	);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Create inline states
	const [showCreateSport, setShowCreateSport] = useState(false);
	const [newSportLabel, setNewSportLabel] = useState("");
	const [showCreateLevel, setShowCreateLevel] = useState(false);
	const [newLevelName, setNewLevelName] = useState("");
	const [showCreateCoach, setShowCreateCoach] = useState(false);
	const [newCoachName, setNewCoachName] = useState("");

	useEffect(() => {
		fetchSports()
			.then(setSports)
			.catch(() => {
				// Fallback to hardcoded list if endpoint not available
				setSports([
					{ key: "FUTSAL", label: "Futsal" },
					{ key: "VOLEIBOL", label: "Voleibol" },
					{ key: "XADREZ", label: "Xadrez" },
					{ key: "DANCA_CRIATIVA", label: "Dança Criativa" },
					{ key: "GINASTICA", label: "Ginástica" },
					{ key: "ADAPT_MEIO_AQUATICO", label: "Adapt. Meio Aquático" },
					{ key: "PATINAGEM", label: "Patinagem" },
					{ key: "TENIS", label: "Ténis" },
					{ key: "KARATE", label: "Karaté" },
				]);
			});
		fetchLevels().then((data) => {
			setLevels(data);
			if (activity) {
				const match = data.find(
					(l) => l.sportKey === activity.sportKey && l.name === activity.level,
				);
				if (match) setLevelId(match.id);
			}
		});
		fetchCoaches().then(setCoaches);
	}, [activity]);

	const filteredLevels = levels.filter((l) => l.sportKey === sport);

	function toggleSchoolYear(key: string) {
		const next = new Set(selectedSchoolYears);
		if (next.has(key)) next.delete(key);
		else next.add(key);
		setSelectedSchoolYears(next);
	}

	function handleBirthYearsChange(value: string) {
		const cleaned = value.replace(/[^\d, ]/g, "");
		setBirthYears(cleaned);
	}

	function addScheduleSlot() {
		setSchedule([...schedule, { weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }]);
	}

	function removeScheduleSlot(index: number) {
		setSchedule(schedule.filter((_, i) => i !== index));
	}

	function updateScheduleSlot(index: number, field: keyof ScheduleEntry, value: string) {
		const updated = [...schedule];
		const current = updated[index];
		if (current) {
			updated[index] = { ...current, [field]: value };
		}
		setSchedule(updated);
	}

	function handleCancelEdit() {
		if (startEditing) {
			onCancel();
			return;
		}
		if (activity) {
			setSport(activity.sportKey || "");
			setSchedule(
				activity.schedule.map((s) => ({
					weekday: s.weekdayKey,
					startTime: s.startTime,
					endTime: s.endTime,
				})),
			);
			setPrice(String(activity.price || ""));
			setLocation(activity.locationKey || "");
			setProgram(activity.programKey || "REGULAR");
			setBirthYears(activity.birthYears.join(", ") || "");
			setSelectedSchoolYears(new Set(activity.schoolYears.map((s) => s.key)));
			setStartDate(activity.startDate || "");
			setNote(activity.note || "");
			setInsuranceFee(activity.insuranceFee != null ? String(activity.insuranceFee) : "");
			setAnnualEnrollmentFee(
				activity.annualEnrollmentFee != null ? String(activity.annualEnrollmentFee) : "",
			);
		}
		setEditing(false);
		setError(null);
	}

	async function handleDelete() {
		if (!activity) return;
		const result = await deleteActivity(activity.id);
		if (result.deleted) {
			onDelete?.();
		} else {
			setDeleteWarning(result.message);
		}
	}

	async function handleForceDelete() {
		if (!activity) return;
		await deleteActivity(activity.id, true);
		onDelete?.();
	}

	async function handleCreateSport() {
		if (!newSportLabel) return;
		const key = newSportLabel
			.toUpperCase()
			.replace(/\s+/g, "_")
			.replace(/[^A-Z0-9_]/g, "");
		const created = await createSport(key, newSportLabel);
		setSports([...sports, created]);
		setSport(created.key);
		setLevelId("");
		setShowCreateSport(false);
		setNewSportLabel("");
	}

	async function handleCreateLevel() {
		if (!newLevelName || !sport) return;
		const level = await createLevel({
			sport,
			name: newLevelName,
			groupKey: newLevelName.toUpperCase().replace(/\s+/g, "_"),
			displayOrder: filteredLevels.length + 1,
		});
		setLevels([...levels, level]);
		setLevelId(level.id);
		setShowCreateLevel(false);
		setNewLevelName("");
	}

	async function handleCreateCoach() {
		if (!newCoachName) return;
		const coach = await createCoach({ name: newCoachName });
		setCoaches([...coaches, coach]);
		setCoachId(coach.id);
		setShowCreateCoach(false);
		setNewCoachName("");
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		setLoading(true);
		setError(null);

		const parsedBirthYears = birthYears
			.split(",")
			.map((y) => Number.parseInt(y.trim(), 10))
			.filter((y) => !Number.isNaN(y));

		try {
			if (isEdit) {
				await updateActivity(activity.id, {
					levelId,
					schedule,
					coachId: coachId || undefined,
					price: Number.parseFloat(price),
					location,
					program,
					birthYears: parsedBirthYears,
					schoolYears: [...selectedSchoolYears],
					startDate: startDate || undefined,
					note: note || undefined,
					insuranceFee: insuranceFee ? Number.parseFloat(insuranceFee) : undefined,
					annualEnrollmentFee: annualEnrollmentFee
						? Number.parseFloat(annualEnrollmentFee)
						: undefined,
				});
			} else {
				await createActivity({
					season,
					sport,
					levelId,
					schedule,
					coachId: coachId || undefined,
					price: Number.parseFloat(price),
					location,
					program,
					birthYears: parsedBirthYears,
					schoolYears: [...selectedSchoolYears],
					startDate: startDate || undefined,
					note: note || undefined,
					insuranceFee: insuranceFee ? Number.parseFloat(insuranceFee) : undefined,
					annualEnrollmentFee: annualEnrollmentFee
						? Number.parseFloat(annualEnrollmentFee)
						: undefined,
				});
			}
			onSave();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao guardar atividade");
		} finally {
			setLoading(false);
		}
	}

	const disabledFieldClass = "form-input bg-gray-100 cursor-not-allowed";
	const editableFieldClass = "form-input bg-white";

	return (
		<div className="max-w-4xl">
			{/* Back + Actions */}
			<div className="flex items-center justify-between mb-6">
				{isEdit && !editing ? (
					<button
						type="button"
						onClick={onCancel}
						className="text-sm text-primary hover:underline cursor-pointer"
					>
						← Voltar às atividades
					</button>
				) : isEdit && editing ? (
					<button
						type="button"
						onClick={handleCancelEdit}
						className="text-sm text-primary hover:underline cursor-pointer"
					>
						← Cancelar edição
					</button>
				) : (
					<button
						type="button"
						onClick={onCancel}
						className="text-sm text-primary hover:underline cursor-pointer"
					>
						← Voltar às atividades
					</button>
				)}
				{isEdit && !editing ? (
					<div className="flex gap-2">
						<button
							type="button"
							onClick={() => setEditing(true)}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
						>
							Editar
						</button>
						<button
							type="button"
							onClick={() => setShowDeleteDialog(true)}
							className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
						>
							Eliminar
						</button>
					</div>
				) : isEdit && editing ? (
					<div className="flex gap-2">
						<button
							type="submit"
							form="activity-form"
							disabled={loading}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
						>
							{loading ? "A guardar..." : "Guardar"}
						</button>
					</div>
				) : null}
			</div>

			{isEdit && activity && (
				<div className="mb-8">
					<h1 className="text-2xl font-semibold text-gray-800">
						{sportLabel(activity.sportKey)} — {activity.level}
					</h1>
					<p className="text-sm text-text-light mt-1">Época: {season}</p>
				</div>
			)}

			{!isEdit && (
				<div className="mb-6">
					<h1 className="font-heading text-2xl font-semibold text-gray-800">Criar atividade</h1>
					<p className="mt-1 text-sm text-text-light">Época: {season}</p>
				</div>
			)}

			{error && (
				<div className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700">
					{error}
				</div>
			)}

			{/* Read-only view */}
			{isEdit && !editing && activity && (
				<div className="space-y-8">
					<ReadSection title="Atividade">
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
							<ReadField label="Modalidade" value={sportLabel(activity.sportKey)} />
							<ReadField label="Escalão" value={activity.level} />
							<ReadField label="Preço" value={`${activity.price} EUR`} />
							<ReadField label="Local" value={activity.location} />
							<ReadField label="Programa" value={activity.programKey} />
							<ReadField label="Treinador" value={activity.coach ?? "A definir"} />
							<ReadField
								label="Data de início"
								value={
									activity.startDate ? new Date(activity.startDate).toLocaleDateString("pt-PT") : ""
								}
							/>
							<ReadField label="Nota" value={activity.note ?? ""} />
							<ReadField
								label="Seguro"
								value={activity.insuranceFee != null ? `${activity.insuranceFee} EUR` : ""}
							/>
							<ReadField
								label="Inscrição Anual"
								value={
									activity.annualEnrollmentFee != null ? `${activity.annualEnrollmentFee} EUR` : ""
								}
							/>
						</div>
					</ReadSection>
					<ReadSection title="Horário">
						<div className="space-y-1">
							{activity.schedule.map((s) => (
								<p key={`${s.weekdayKey}-${s.startTime}`} className="text-sm text-gray-800">
									<span className="font-medium">{s.weekday}</span> {s.startTime}–{s.endTime}
								</p>
							))}
						</div>
					</ReadSection>
					<ReadSection title="Anos de nascimento">
						<p className="text-sm text-gray-800">
							{activity.birthYears.length > 0 ? activity.birthYears.join(", ") : "—"}
						</p>
					</ReadSection>
					<ReadSection title="Anos escolares">
						{activity.schoolYears.length > 0 ? (
							<div className="flex flex-wrap gap-2">
								{activity.schoolYears.map((sy) => (
									<span
										key={sy.key}
										className="rounded bg-primary/10 px-2 py-1 text-xs font-medium text-primary"
									>
										{SCHOOL_YEAR_LABELS[sy.key] ?? sy.key}
									</span>
								))}
							</div>
						) : (
							<p className="text-sm text-gray-800">—</p>
						)}
					</ReadSection>
				</div>
			)}

			<form
				id="activity-form"
				onSubmit={handleSubmit}
				className={`${!editing ? "hidden" : ""} max-w-2xl space-y-4`}
			>
				{/* Sport + Level (non-editable in edit mode) */}
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="sport">
							Modalidade *
						</label>
						<div className="flex gap-2">
							<select
								id="sport"
								value={sport}
								onChange={(e) => {
									setSport(e.target.value);
									setLevelId("");
								}}
								disabled={isEdit}
								className={isEdit ? disabledFieldClass : editableFieldClass}
								required
							>
								<option value="">Selecionar...</option>
								{sports.map((s) => (
									<option key={s.key} value={s.key}>
										{s.label}
									</option>
								))}
							</select>
							{!isEdit && (
								<button
									type="button"
									onClick={() => setShowCreateSport(true)}
									className="shrink-0 rounded border border-border px-2 text-xs text-primary hover:bg-bg-light cursor-pointer"
									title="Criar modalidade"
								>
									+
								</button>
							)}
						</div>
						{showCreateSport && (
							<div className="mt-2 rounded border border-border bg-bg-light p-2 space-y-2">
								<input
									type="text"
									value={newSportLabel}
									onChange={(e) => setNewSportLabel(e.target.value)}
									placeholder="Nome (ex: Basquetebol)"
									className="form-input text-xs"
								/>
								<div className="flex gap-2">
									<button
										type="button"
										onClick={handleCreateSport}
										className="rounded bg-primary px-2 py-1 text-xs text-white cursor-pointer"
									>
										Criar
									</button>
									<button
										type="button"
										onClick={() => setShowCreateSport(false)}
										className="text-xs text-text-light cursor-pointer"
									>
										Cancelar
									</button>
								</div>
							</div>
						)}
					</div>
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="level">
							Escalão *
						</label>
						<div className="flex gap-2">
							<select
								id="level"
								value={levelId}
								onChange={(e) => setLevelId(e.target.value)}
								className={editableFieldClass}
								required
							>
								<option value="">Selecionar...</option>
								{filteredLevels.map((l) => (
									<option key={l.id} value={l.id}>
										{l.name}
									</option>
								))}
							</select>
							<button
								type="button"
								onClick={() => setShowCreateLevel(true)}
								className="shrink-0 rounded border border-border px-2 text-xs text-primary hover:bg-bg-light cursor-pointer"
								title="Criar escalão"
							>
								+
							</button>
						</div>
						{showCreateLevel && (
							<div className="mt-2 rounded border border-border bg-bg-light p-2 space-y-2">
								<input
									type="text"
									value={newLevelName}
									onChange={(e) => setNewLevelName(e.target.value)}
									placeholder="Nome (ex: Infantis D)"
									className="form-input text-xs"
								/>
								<div className="flex gap-2">
									<button
										type="button"
										onClick={handleCreateLevel}
										className="rounded bg-primary px-2 py-1 text-xs text-white cursor-pointer"
									>
										Criar
									</button>
									<button
										type="button"
										onClick={() => setShowCreateLevel(false)}
										className="text-xs text-text-light cursor-pointer"
									>
										Cancelar
									</button>
								</div>
							</div>
						)}
					</div>
				</div>

				{/* Price, Location, Program */}
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="price">
							Preço (EUR) *
						</label>
						<input
							id="price"
							type="number"
							step="0.01"
							value={price}
							onChange={(e) => setPrice(e.target.value)}
							className={editableFieldClass}
							required
						/>
					</div>
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="location">
							Local *
						</label>
						<select
							id="location"
							value={location}
							onChange={(e) => setLocation(e.target.value)}
							className={editableFieldClass}
							required
						>
							<option value="">Selecionar...</option>
							{LOCATIONS.map((l) => (
								<option key={l.key} value={l.key}>
									{l.label}
								</option>
							))}
						</select>
					</div>
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="program">
							Programa *
						</label>
						<select
							id="program"
							value={program}
							onChange={(e) => setProgram(e.target.value)}
							className={editableFieldClass}
							required
						>
							{PROGRAMS.map((p) => (
								<option key={p.key} value={p.key}>
									{p.label}
								</option>
							))}
						</select>
					</div>
				</div>

				{/* Coach dropdown */}
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="coach">
						Treinador
					</label>
					<div className="flex gap-2">
						<select
							id="coach"
							value={coachId}
							onChange={(e) => setCoachId(e.target.value)}
							className={editableFieldClass}
						>
							<option value="">Sem treinador atribuído</option>
							{coaches.map((c) => (
								<option key={c.id} value={c.id}>
									{c.name}
								</option>
							))}
						</select>
						<button
							type="button"
							onClick={() => setShowCreateCoach(true)}
							className="shrink-0 rounded border border-border px-2 text-xs text-primary hover:bg-bg-light cursor-pointer"
							title="Criar treinador"
						>
							+
						</button>
					</div>
					{showCreateCoach && (
						<div className="mt-2 rounded border border-border bg-bg-light p-2 space-y-2">
							<input
								type="text"
								value={newCoachName}
								onChange={(e) => setNewCoachName(e.target.value)}
								placeholder="Nome do treinador"
								className="form-input text-xs"
							/>
							<div className="flex gap-2">
								<button
									type="button"
									onClick={handleCreateCoach}
									className="rounded bg-primary px-2 py-1 text-xs text-white cursor-pointer"
								>
									Criar
								</button>
								<button
									type="button"
									onClick={() => setShowCreateCoach(false)}
									className="text-xs text-text-light cursor-pointer"
								>
									Cancelar
								</button>
							</div>
						</div>
					)}
				</div>

				{/* Schedule */}
				<div>
					<div className="mb-2 flex items-center justify-between">
						<span className="text-sm font-medium text-gray-800">Horário *</span>
						<button
							type="button"
							onClick={addScheduleSlot}
							className="text-xs font-medium text-primary hover:underline cursor-pointer"
						>
							+ Adicionar
						</button>
					</div>
					<div className="space-y-2">
						{schedule.map((slot, i) => (
							<div
								key={`${slot.weekday}-${slot.startTime}-${slot.endTime}`}
								className="flex items-center gap-2"
							>
								<select
									value={slot.weekday}
									onChange={(e) => updateScheduleSlot(i, "weekday", e.target.value)}
									className={`${editableFieldClass} flex-1`}
								>
									{WEEKDAYS.map((d) => (
										<option key={d.key} value={d.key}>
											{d.label}
										</option>
									))}
								</select>
								<input
									type="time"
									value={slot.startTime}
									onChange={(e) => updateScheduleSlot(i, "startTime", e.target.value)}
									className={`${editableFieldClass} w-28`}
								/>
								<span className="text-text-light">—</span>
								<input
									type="time"
									value={slot.endTime}
									onChange={(e) => updateScheduleSlot(i, "endTime", e.target.value)}
									className={`${editableFieldClass} w-28`}
								/>
								{schedule.length > 1 && (
									<button
										type="button"
										onClick={() => removeScheduleSlot(i)}
										className="cursor-pointer"
									>
										🗑️
									</button>
								)}
							</div>
						))}
					</div>
				</div>

				{/* Birth years */}
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="birthYears">
						Anos de nascimento (separados por vírgulas)
					</label>
					<input
						id="birthYears"
						type="text"
						value={birthYears}
						onChange={(e) => handleBirthYearsChange(e.target.value)}
						placeholder="2016, 2017, 2018"
						className={editableFieldClass}
						pattern="[0-9, ]*"
					/>
				</div>

				{/* School years multi-select */}
				<div>
					<span className="mb-2 block text-sm font-medium text-gray-800">Anos escolares</span>
					<div className="flex flex-wrap gap-2 rounded border border-border bg-white p-3">
						{SCHOOL_YEARS.map((sy) => (
							<button
								key={sy}
								type="button"
								onClick={() => toggleSchoolYear(sy)}
								className={`cursor-pointer rounded px-2 py-1 text-xs font-medium transition ${
									selectedSchoolYears.has(sy)
										? "bg-primary text-white"
										: "bg-bg-light text-text-light hover:bg-border"
								}`}
							>
								{SCHOOL_YEAR_LABELS[sy] || sy}
							</button>
						))}
					</div>
				</div>

				{/* Start date + note */}
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="startDate">
							Data de início
						</label>
						<input
							id="startDate"
							type="date"
							value={startDate}
							onChange={(e) => setStartDate(e.target.value)}
							className={editableFieldClass}
						/>
					</div>
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="note">
							Nota
						</label>
						<input
							id="note"
							type="text"
							value={note}
							onChange={(e) => setNote(e.target.value)}
							placeholder="Nota adicional..."
							className={editableFieldClass}
						/>
					</div>
				</div>

				{/* Insurance + Annual Enrollment Fee */}
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="insuranceFee">
							Seguro (EUR)
						</label>
						<input
							id="insuranceFee"
							type="number"
							step="0.01"
							min="0"
							value={insuranceFee}
							onChange={(e) => setInsuranceFee(e.target.value)}
							placeholder="Ex: 25.00"
							className={editableFieldClass}
						/>
					</div>
					<div>
						<label
							className="mb-1 block text-sm font-medium text-gray-800"
							htmlFor="annualEnrollmentFee"
						>
							Inscrição Anual (EUR)
						</label>
						<input
							id="annualEnrollmentFee"
							type="number"
							step="0.01"
							min="0"
							value={annualEnrollmentFee}
							onChange={(e) => setAnnualEnrollmentFee(e.target.value)}
							placeholder="Ex: 40.00"
							className={editableFieldClass}
						/>
					</div>
				</div>

				{error && (
					<div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700">
						{error}
					</div>
				)}

				<div className="flex gap-3 pt-4">
					{!isEdit && (
						<>
							<button
								type="submit"
								disabled={loading}
								className="rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
							>
								{loading ? "A guardar..." : "Criar atividade"}
							</button>
							<button
								type="button"
								onClick={onCancel}
								disabled={loading}
								className="rounded-lg border border-border px-6 py-2.5 text-sm font-medium text-text hover:bg-border cursor-pointer"
							>
								Cancelar
							</button>
						</>
					)}
				</div>
			</form>

			{showDeleteDialog && activity && (
				<DeleteConfirmDialog
					activity={activity}
					warning={deleteWarning}
					onConfirm={handleDelete}
					onForceConfirm={handleForceDelete}
					onCancel={() => {
						setShowDeleteDialog(false);
						setDeleteWarning(null);
					}}
				/>
			)}
		</div>
	);
}

function ReadSection({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<div className="mb-2">
			<h2 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b border-border">
				{title}
			</h2>
			{children}
		</div>
	);
}

function ReadField({ label, value }: { label: string; value: string }) {
	return (
		<div>
			<p className="text-xs font-medium text-text-light mb-1">{label}</p>
			<p className="text-sm text-gray-800">{value || "—"}</p>
		</div>
	);
}
