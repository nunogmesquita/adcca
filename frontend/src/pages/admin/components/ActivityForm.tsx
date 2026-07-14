import { useEffect, useState } from "react";
import {
	type AdminActivity,
	createActivity,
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
	const [sport, setSport] = useState(activity?.sportKey || "");
	const [levelId, setLevelId] = useState("");
	const [schedule, setSchedule] = useState<ScheduleEntry[]>(
		activity?.schedule.map((s) => ({
			weekday: s.weekdayKey,
			startTime: s.startTime,
			endTime: s.endTime,
		})) || [{ weekday: "MONDAY", startTime: "17:00", endTime: "18:00" }],
	);
	const [coach, setCoach] = useState(activity?.coach || "");
	const [price, setPrice] = useState(String(activity?.price || ""));
	const [location, setLocation] = useState(activity?.locationKey || "");
	const [program, setProgram] = useState(activity?.programKey || "REGULAR");
	const [birthYears, setBirthYears] = useState(activity?.birthYears.join(", ") || "");
	const [schoolYears, setSchoolYears] = useState(
		activity?.schoolYears.map((s) => s.key).join(", ") || "",
	);
	const [startDate, setStartDate] = useState(activity?.startDate || "");
	const [note, setNote] = useState(activity?.note || "");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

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
	}, [activity]);

	const filteredLevels = levels.filter((l) => l.sportKey === sport);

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

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		setLoading(true);
		setError(null);

		const parsedBirthYears = birthYears
			.split(",")
			.map((y) => Number.parseInt(y.trim(), 10))
			.filter((y) => !Number.isNaN(y));
		const parsedSchoolYears = schoolYears
			.split(",")
			.map((y) => y.trim())
			.filter(Boolean);

		try {
			if (isEdit) {
				await updateActivity(activity.id, {
					levelId,
					schedule,
					coach: coach || undefined,
					price: Number.parseFloat(price),
					location,
					program,
					birthYears: parsedBirthYears,
					schoolYears: parsedSchoolYears,
					startDate: startDate || undefined,
					note: note || undefined,
				});
			} else {
				await createActivity({
					season,
					sport,
					levelId,
					schedule,
					coach: coach || undefined,
					price: Number.parseFloat(price),
					location,
					program,
					birthYears: parsedBirthYears,
					schoolYears: parsedSchoolYears,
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

	return (
		<div>
			<h1 className="font-heading text-2xl font-semibold text-gray-800">
				{isEdit ? "Editar atividade" : "Criar atividade"}
			</h1>
			<p className="mt-1 text-sm text-text-light">Época: {season}</p>

			<form onSubmit={handleSubmit} className="mt-6 max-w-2xl space-y-4">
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
							className="form-input"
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
						<select
							id="level"
							value={levelId}
							onChange={(e) => setLevelId(e.target.value)}
							className="form-input"
							required
						>
							<option value="">Selecionar...</option>
							{filteredLevels.map((l) => (
								<option key={l.id} value={l.id}>
									{l.name}
								</option>
							))}
						</select>
					</div>
				</div>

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
							className="form-input"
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
							className="form-input"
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
							className="form-input"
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

				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="coach">
						Treinador
					</label>
					<input
						id="coach"
						type="text"
						value={coach}
						onChange={(e) => setCoach(e.target.value)}
						placeholder="Nome do treinador"
						className="form-input"
					/>
				</div>

				{/* Schedule */}
				<div>
					<div className="mb-2 flex items-center justify-between">
						<span className="text-sm font-medium text-gray-800">Horário *</span>
						<button
							type="button"
							onClick={addScheduleSlot}
							className="text-xs font-medium text-primary hover:underline"
						>
							+ Adicionar horário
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
									className="form-input flex-1"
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
									className="form-input w-28"
								/>
								<span className="text-text-light">—</span>
								<input
									type="time"
									value={slot.endTime}
									onChange={(e) => updateScheduleSlot(i, "endTime", e.target.value)}
									className="form-input w-28"
								/>
								{schedule.length > 1 && (
									<button
										type="button"
										onClick={() => removeScheduleSlot(i)}
										className="text-xs text-red-500 hover:underline"
									>
										×
									</button>
								)}
							</div>
						))}
					</div>
				</div>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="birthYears">
							Anos de nascimento (separados por vírgula)
						</label>
						<input
							id="birthYears"
							type="text"
							value={birthYears}
							onChange={(e) => setBirthYears(e.target.value)}
							placeholder="2016, 2017, 2018"
							className="form-input"
						/>
					</div>
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="schoolYears">
							Anos escolares (separados por vírgula)
						</label>
						<input
							id="schoolYears"
							type="text"
							value={schoolYears}
							onChange={(e) => setSchoolYears(e.target.value)}
							placeholder="ANO_4, ANO_5, ANO_6"
							className="form-input"
						/>
					</div>
				</div>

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
							className="form-input"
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
							className="form-input"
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
						className="rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50"
					>
						{loading ? "A guardar..." : isEdit ? "Guardar alterações" : "Criar atividade"}
					</button>
					<button
						type="button"
						onClick={onCancel}
						disabled={loading}
						className="rounded-lg border border-border px-6 py-2.5 text-sm font-medium text-text hover:bg-bg-light"
					>
						Cancelar
					</button>
				</div>
			</form>
		</div>
	);
}
