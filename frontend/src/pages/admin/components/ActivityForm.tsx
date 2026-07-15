import { useEffect, useState } from "react";
import {
	type AdminActivity,
	type Coach,
	createActivity,
	createCoach,
	createLevel,
	fetchCoaches,
	fetchLevels,
	type Level,
	updateActivity,
} from "../../../api/admin";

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
	onSave: () => void;
	onCancel: () => void;
}

interface ScheduleEntry {
	weekday: string;
	startTime: string;
	endTime: string;
}

export function ActivityForm({ season, activity, onSave, onCancel }: ActivityFormProps) {
	const isEdit = !!activity;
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
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// Create inline states
	const [showCreateLevel, setShowCreateLevel] = useState(false);
	const [newLevelName, setNewLevelName] = useState("");
	const [newLevelGroupKey, setNewLevelGroupKey] = useState("");
	const [showCreateCoach, setShowCreateCoach] = useState(false);
	const [newCoachName, setNewCoachName] = useState("");

	useEffect(() => {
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
		// Only allow digits, commas, and spaces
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

	async function handleCreateLevel() {
		if (!newLevelName || !sport) return;
		const level = await createLevel({
			sport,
			name: newLevelName,
			groupKey: newLevelGroupKey || newLevelName.toUpperCase().replace(/\s+/g, "_"),
			displayOrder: filteredLevels.length + 1,
		});
		setLevels([...levels, level]);
		setLevelId(level.id);
		setShowCreateLevel(false);
		setNewLevelName("");
		setNewLevelGroupKey("");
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
		<div>
			<h1 className="font-heading text-2xl font-semibold text-gray-800 cursor-pointer">
				{isEdit ? "Editar atividade" : "Criar atividade"}
			</h1>
			<p className="mt-1 text-sm text-text-light">Época: {season}</p>

			<form onSubmit={handleSubmit} className="mt-6 max-w-2xl space-y-4">
				{/* Sport + Level (non-editable in edit mode) */}
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="sport">
							Modalidade *
						</label>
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
							{SPORTS.map((s) => (
								<option key={s.key} value={s.key}>
									{s.label}
								</option>
							))}
						</select>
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
								<input
									type="text"
									value={newLevelGroupKey}
									onChange={(e) => setNewLevelGroupKey(e.target.value)}
									placeholder="Chave grupo (ex: INFANTIS)"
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

				{/* Birth years (numbers + comma only) */}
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

				{error && (
					<div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700">
						{error}
					</div>
				)}

				<div className="flex gap-3 pt-4">
					<button
						type="submit"
						disabled={loading}
						className="rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
					>
						{loading ? "A guardar..." : isEdit ? "Guardar alterações" : "Criar atividade"}
					</button>
					<button
						type="button"
						onClick={onCancel}
						disabled={loading}
						className="rounded-lg border border-border px-6 py-2.5 text-sm font-medium text-text hover:bg-border cursor-pointer"
					>
						Cancelar
					</button>
				</div>
			</form>
		</div>
	);
}
