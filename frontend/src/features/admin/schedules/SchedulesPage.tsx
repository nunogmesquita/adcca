import { useEffect, useMemo, useState } from "react";
import {
	type AdminActivity,
	fetchAdminActivities,
	fetchSeasons,
	type Season,
} from "@/api/admin.ts";
import { schoolYearLabel } from "@/data/constants.ts";

const WEEKDAYS = [
	{ key: "MONDAY", label: "Segunda" },
	{ key: "TUESDAY", label: "Terça" },
	{ key: "WEDNESDAY", label: "Quarta" },
	{ key: "THURSDAY", label: "Quinta" },
	{ key: "FRIDAY", label: "Sexta" },
] as const;

const LOCATION_COLORS: Record<string, { bg: string; border: string; text: string }> = {
	Pavilhão: { bg: "bg-blue-100", border: "border-blue-500", text: "text-blue-900" },
	"Ginásio Pequeno": {
		bg: "bg-emerald-100",
		border: "border-emerald-500",
		text: "text-emerald-900",
	},
	"Campo da Rampa": { bg: "bg-amber-100", border: "border-amber-500", text: "text-amber-900" },
	Bosque: { bg: "bg-green-100", border: "border-green-600", text: "text-green-900" },
	"Sala ADCCA": { bg: "bg-purple-100", border: "border-purple-500", text: "text-purple-900" },
	"Sala Xadrez": { bg: "bg-rose-100", border: "border-rose-500", text: "text-rose-900" },
	"Piscina das Termas": { bg: "bg-cyan-100", border: "border-cyan-500", text: "text-cyan-900" },
};

interface ScheduleBlock {
	activity: AdminActivity;
	weekday: string;
	startTime: string;
	endTime: string;
}

interface ColumnAssignment {
	block: ScheduleBlock;
	column: number;
	totalColumns: number;
}

/**
 * Assigns columns to overlapping schedule blocks so they render side by side.
 * Uses a greedy algorithm: for each block, find the first column where it doesn't overlap.
 * Then normalizes totalColumns per overlap group.
 */
function assignColumns(blocks: ScheduleBlock[]): ColumnAssignment[] {
	if (blocks.length === 0) return [];

	const sorted = [...blocks].sort(
		(a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime),
	);

	const assignments = placeBlocksInColumns(sorted);
	return normalizeClusters(assignments);
}

function placeBlocksInColumns(sorted: ScheduleBlock[]): { block: ScheduleBlock; column: number }[] {
	const assignments: { block: ScheduleBlock; column: number }[] = [];
	const columnEnds: number[] = [];

	for (const block of sorted) {
		const start = timeToMinutes(block.startTime);
		const col = columnEnds.findIndex((end) => end <= start);

		if (col !== -1) {
			columnEnds[col] = timeToMinutes(block.endTime);
			assignments.push({ block, column: col });
		} else {
			columnEnds.push(timeToMinutes(block.endTime));
			assignments.push({ block, column: columnEnds.length - 1 });
		}
	}

	return assignments;
}

function normalizeClusters(
	assignments: { block: ScheduleBlock; column: number }[],
): ColumnAssignment[] {
	const result: ColumnAssignment[] = [];
	const used = new Array(assignments.length).fill(false);

	for (let i = 0; i < assignments.length; i++) {
		if (used[i]) continue;

		const cluster = buildCluster(assignments, used, i);

		// biome-ignore lint/style/noNonNullAssertion: cluster indices are from assignments array
		const totalColumns = Math.max(...cluster.map((idx) => assignments[idx]!.column)) + 1;
		for (const idx of cluster) {
			// biome-ignore lint/style/noNonNullAssertion: cluster indices are from assignments array
			const a = assignments[idx]!;
			result.push({ block: a.block, column: a.column, totalColumns });
		}
	}

	return result;
}

function buildCluster(
	assignments: { block: ScheduleBlock; column: number }[],
	used: boolean[],
	startIdx: number,
): number[] {
	const cluster: number[] = [startIdx];
	used[startIdx] = true;
	// biome-ignore lint/style/noNonNullAssertion: index guaranteed within bounds
	let clusterEnd = timeToMinutes(assignments[startIdx]!.block.endTime);

	for (let j = startIdx + 1; j < assignments.length; j++) {
		if (used[j]) continue;
		// biome-ignore lint/style/noNonNullAssertion: index guaranteed within bounds
		const jAssignment = assignments[j]!;
		const jStart = timeToMinutes(jAssignment.block.startTime);
		if (jStart < clusterEnd) {
			cluster.push(j);
			used[j] = true;
			const jEnd = timeToMinutes(jAssignment.block.endTime);
			if (jEnd > clusterEnd) clusterEnd = jEnd;
		}
	}

	return cluster;
}

function timeToMinutes(time: string): number {
	const parts = time.split(":").map(Number);
	return (parts[0] ?? 0) * 60 + (parts[1] ?? 0);
}

function minutesToTime(minutes: number): string {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function AdminSchedulesPage() {
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [activities, setActivities] = useState<AdminActivity[]>([]);
	const [loading, setLoading] = useState(true);
	const [filterSports, setFilterSports] = useState<Set<string>>(new Set());
	const [filterLocations, setFilterLocations] = useState<Set<string>>(new Set(["Pavilhão"]));

	const activeSeason = useMemo(() => seasons.find((s) => s.active), [seasons]);

	useEffect(() => {
		fetchSeasons().then((data) => {
			setSeasons(data);
			// If no active season, stop loading
			if (!data.some((s) => s.active)) {
				setLoading(false);
			}
		});
	}, []);

	useEffect(() => {
		if (!activeSeason) return;
		setLoading(true);
		fetchAdminActivities(activeSeason.name)
			.then(setActivities)
			.finally(() => setLoading(false));
	}, [activeSeason]);

	const filteredActivities = useMemo(() => {
		return activities.filter((a) => {
			const matchSport = filterSports.size === 0 || filterSports.has(a.sport);
			const matchLocation = filterLocations.size === 0 || filterLocations.has(a.location);
			return matchSport && matchLocation;
		});
	}, [activities, filterSports, filterLocations]);

	const scheduleBlocks: ScheduleBlock[] = useMemo(() => {
		return filteredActivities.flatMap((activity) =>
			activity.schedule.map((slot) => ({
				activity,
				weekday: slot.weekday,
				startTime: slot.startTime,
				endTime: slot.endTime,
			})),
		);
	}, [filteredActivities]);

	// Auto-adapt time range
	const { startHour, endHour } = useMemo(() => {
		if (scheduleBlocks.length === 0) return { startHour: 8, endHour: 20 };
		let minMinutes = 24 * 60;
		let maxMinutes = 0;
		for (const block of scheduleBlocks) {
			const start = timeToMinutes(block.startTime);
			const end = timeToMinutes(block.endTime);
			if (start < minMinutes) minMinutes = start;
			if (end > maxMinutes) maxMinutes = end;
		}
		return {
			startHour: Math.floor(minMinutes / 60),
			endHour: Math.ceil(maxMinutes / 60),
		};
	}, [scheduleBlocks]);

	const allSports = useMemo(
		() =>
			[...new Set(activities.map((a) => a.sport))]
				.sort((a, b) => a.localeCompare(b))
				.map((key) => ({ key, label: key })),
		[activities],
	);

	const allLocations = useMemo(
		() =>
			[...new Set(activities.map((a) => a.location))]
				.sort((a, b) => a.localeCompare(b))
				.map((key) => ({ key, label: key })),
		[activities],
	);

	// Group blocks by weekday
	const blocksByDay = useMemo(() => {
		const map: Record<string, ScheduleBlock[]> = {};
		for (const day of WEEKDAYS) {
			map[day.key] = scheduleBlocks
				.filter((b) => b.weekday === day.key)
				.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
		}
		return map;
	}, [scheduleBlocks]);

	// Generate time slot labels
	const timeSlots = useMemo(() => {
		const slots: string[] = [];
		for (let h = startHour; h < endHour; h++) {
			slots.push(minutesToTime(h * 60));
		}
		return slots;
	}, [startHour, endHour]);

	if (loading) {
		return (
			<div>
				<h1 className="font-heading text-2xl font-semibold text-gray-800">Horários</h1>
				<p className="mt-4 text-sm text-text-light">A carregar...</p>
			</div>
		);
	}

	return (
		<div>
			<div className="flex items-center justify-between">
				<div>
					<h1 className="font-heading text-2xl font-semibold text-gray-800">Horários</h1>
					<p className="mt-1 text-sm text-text-light">
						Calendário semanal de atividades
						{activeSeason ? ` — Época ${activeSeason.name}` : ""}
					</p>
				</div>
			</div>

			{/* Filters */}
			<div className="mt-5 flex flex-wrap items-end gap-4">
				<MultiSelectFilter
					id="filter-sport"
					label="Modalidade"
					options={allSports}
					selected={filterSports}
					onChange={setFilterSports}
				/>

				<MultiSelectFilter
					id="filter-location"
					label="Local"
					options={allLocations}
					selected={filterLocations}
					onChange={setFilterLocations}
				/>

				{(filterSports.size > 0 || filterLocations.size > 0) && (
					<button
						type="button"
						onClick={() => {
							setFilterSports(new Set());
							setFilterLocations(new Set());
						}}
						className="rounded-md bg-text px-4 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 cursor-pointer"
					>
						Limpar filtros
					</button>
				)}
			</div>

			{/* Weekly Calendar */}
			<div className="mt-6 overflow-x-auto rounded-xl border border-border bg-white">
				<div className="grid min-w-225 grid-cols-[80px_repeat(5,1fr)]">
					{/* Header row */}
					<div className="border-b border-border bg-bg-light p-3" />
					{WEEKDAYS.map((day) => (
						<div
							key={day.key}
							className="border-b border-l border-border bg-bg-light p-3 text-center text-sm font-semibold text-gray-700"
						>
							{day.label}
						</div>
					))}

					{/* Time column + day columns */}
					<div className="relative border-r border-border">
						{timeSlots.map((time) => (
							<div
								key={time}
								className="flex h-16 items-start justify-end border-b border-border px-2 pt-1 text-xs text-text-light"
							>
								{time}
							</div>
						))}
					</div>

					{WEEKDAYS.map((day) => {
						const dayBlocks = blocksByDay[day.key] ?? [];
						const columns = assignColumns(dayBlocks);

						return (
							<div
								key={day.key}
								className="relative border-l border-border"
								style={{ height: `${(endHour - startHour) * 64}px` }}
							>
								{/* Hour grid lines */}
								{timeSlots.map((time, i) => (
									<div
										key={time}
										className="absolute left-0 right-0 border-b border-border"
										style={{ top: `${i * 64}px`, height: "64px" }}
									/>
								))}

								{/* Activity blocks */}
								{columns.map(({ block, column, totalColumns }) => {
									const startMin = timeToMinutes(block.startTime) - startHour * 60;
									const duration = timeToMinutes(block.endTime) - timeToMinutes(block.startTime);
									const topPx = (startMin / 60) * 64;
									const heightPx = (duration / 60) * 64;
									const colors = LOCATION_COLORS[block.activity.location] ?? {
										bg: "bg-gray-100",
										border: "border-gray-400",
										text: "text-gray-900",
									};

									const widthPercent = 100 / totalColumns;
									const leftPercent = column * widthPercent;

									return (
										<div
											key={`${block.activity.id}-${block.weekday}-${block.startTime}`}
											className={`group absolute overflow-visible rounded-md border-l-4 ${colors.border} ${colors.bg} px-2 py-1 shadow-sm`}
											style={{
												top: `${topPx}px`,
												height: `${heightPx}px`,
												left: `calc(${leftPercent}% + 2px)`,
												width: `calc(${widthPercent}% - 4px)`,
											}}
										>
											<p
												className={`text-[11px] font-semibold leading-tight ${colors.text} truncate`}
											>
												{block.activity.sport}
											</p>
											<p className={`text-[10px] leading-tight ${colors.text} truncate`}>
												{block.activity.level}
											</p>
											{heightPx > 40 && (
												<p className="text-[10px] leading-tight text-text-light truncate">
													{block.startTime}–{block.endTime}
												</p>
											)}

											{/* Hover tooltip */}
											<div className="pointer-events-none absolute left-full top-0 z-50 ml-2 hidden w-52 rounded-lg border border-border bg-white p-3 shadow-lg group-hover:block">
												<p className="text-xs font-semibold text-gray-800">
													{block.activity.sport} — {block.activity.level}
												</p>
												<div className="mt-2 space-y-1 text-[11px] text-text">
													<p>
														<span className="font-medium">Horário:</span> {block.startTime}–
														{block.endTime}
													</p>
													<p>
														<span className="font-medium">Local:</span> {block.activity.location}
													</p>
													<p>
														<span className="font-medium">Treinador:</span>{" "}
														{block.activity.coach ?? "A definir"}
													</p>
													<p>
														<span className="font-medium">Programa:</span> {block.activity.program}
													</p>
													{block.activity.birthYears.length > 0 && (
														<p>
															<span className="font-medium">Nascimento:</span>{" "}
															{block.activity.birthYears.join(", ")}
														</p>
													)}
													{block.activity.schoolYears.length > 0 && (
														<p>
															<span className="font-medium">Escolaridade:</span>{" "}
															{block.activity.schoolYears
																.map((sy) => schoolYearLabel(sy))
																.join(", ")}
														</p>
													)}
													<p>
														<span className="font-medium">Preço:</span> {block.activity.price} €/mês
													</p>
													{block.activity.note && (
														<p className="mt-1 italic text-amber-700">⚠️ {block.activity.note}</p>
													)}
												</div>
											</div>
										</div>
									);
								})}
							</div>
						);
					})}
				</div>
			</div>

			{/* Legend (clickable as filter) */}
			<div className="mt-5 flex flex-wrap gap-3">
				{allLocations.map((loc) => {
					const colors = LOCATION_COLORS[loc.key];
					if (!colors) return null;
					const isActive = filterLocations.size === 0 || filterLocations.has(loc.key);
					const legendClass = isActive
						? `${colors.border} ${colors.bg}`
						: "border-gray-300 bg-gray-100";
					return (
						<button
							type="button"
							key={loc.key}
							onClick={() => {
								const next = new Set(filterLocations);
								if (next.has(loc.key)) {
									next.delete(loc.key);
								} else {
									next.add(loc.key);
								}
								setFilterLocations(next);
							}}
							className={`flex cursor-pointer items-center gap-2 rounded-md border-l-4 px-3 py-1.5 transition ${legendClass}`}
						>
							<span className={`text-xs font-medium ${isActive ? colors.text : "text-gray-400"}`}>
								{loc.label}
							</span>
						</button>
					);
				})}
			</div>

			{/* Summary */}
			<p className="mt-4 text-xs text-text-light">
				{filteredActivities.length} atividade(s) · {scheduleBlocks.length} bloco(s) no horário
			</p>
		</div>
	);
}

function MultiSelectFilter({
	id,
	label,
	options,
	selected,
	onChange,
}: Readonly<{
	id: string;
	label: string;
	options: { key: string; label: string }[];
	selected: Set<string>;
	onChange: (next: Set<string>) => void;
}>) {
	const [open, setOpen] = useState(false);

	function toggle(key: string) {
		const next = new Set(selected);
		if (next.has(key)) {
			next.delete(key);
		} else {
			next.add(key);
		}
		onChange(next);
	}

	const displayLabel = getDisplayLabel(selected, options);

	return (
		<div className="relative">
			<span className="mb-1 block text-xs font-medium text-text-light">{label}</span>
			<button
				type="button"
				id={id}
				onClick={() => setOpen(!open)}
				className="flex min-w-40 items-center justify-between gap-2 rounded border border-border bg-white px-2 py-1.5 text-sm text-gray-800 cursor-pointer"
			>
				<span className="truncate">{displayLabel}</span>
				<span className="text-[10px] text-text-light">{open ? "▲" : "▼"}</span>
			</button>
			{open && (
				<>
					<button
						type="button"
						className="fixed inset-0 z-40 cursor-default"
						onClick={() => setOpen(false)}
						aria-label="Fechar"
					/>
					<div className="absolute left-0 top-full z-50 mt-1 max-h-60 min-w-45 overflow-y-auto rounded-lg border border-border bg-white py-1 shadow-lg">
						{options.map((opt) => {
							const isChecked = selected.has(opt.key);
							return (
								<button
									type="button"
									key={opt.key}
									onClick={() => toggle(opt.key)}
									className="flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-bg-light"
								>
									<span
										className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${isChecked ? "border-primary bg-primary text-white" : "border-border bg-white"}`}
									>
										{isChecked && "✓"}
									</span>
									<span className="truncate">{opt.label}</span>
								</button>
							);
						})}
					</div>
				</>
			)}
		</div>
	);
}

function getDisplayLabel(selected: Set<string>, options: { key: string; label: string }[]): string {
	if (selected.size === 0) return `Todos (${options.length})`;
	if (selected.size === 1) {
		return options.find((o) => o.key === [...selected][0])?.label ?? "1 selecionado";
	}
	return `${selected.size} selecionados`;
}
