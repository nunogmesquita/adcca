import { useMemo, useState } from "react";
import type { ActivityResponse } from "../api/client";
import { useAllActivities } from "../hooks/useAllActivities";

const SCHOOL_YEAR_ORDER = [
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

export function SchedulesPage() {
	const { activities, loading } = useAllActivities();
	const [birthYear, setBirthYear] = useState("");
	const [schoolYear, setSchoolYear] = useState("");
	const [sport, setSport] = useState("");

	const allBirthYears = useMemo(
		() => [...new Set(activities.flatMap((a) => a.birthYears))].sort((a, b) => b - a),
		[activities],
	);
	const allSchoolYears = useMemo(() => {
		const years = [...new Set(activities.flatMap((a) => a.schoolYears.map((sy) => sy.key)))];
		return years.sort((a, b) => SCHOOL_YEAR_ORDER.indexOf(a) - SCHOOL_YEAR_ORDER.indexOf(b));
	}, [activities]);
	const allSports = useMemo(
		() => [...new Set(activities.map((a) => a.sport))].sort(),
		[activities],
	);

	const filtered = useMemo(() => {
		return activities.filter((a) => {
			const matchBirth = !birthYear || a.birthYears.includes(Number(birthYear));
			const matchSchool = !schoolYear || a.schoolYears.some((sy) => sy.key === schoolYear);
			const matchSport = !sport || a.sport === sport;
			return matchBirth && matchSchool && matchSport;
		});
	}, [activities, birthYear, schoolYear, sport]);

	const regularActivities = filtered.filter((a) => a.programKey === "REGULAR");
	const hoopiActivities = filtered.filter((a) => a.programKey === "HOOPI");
	const hasFilters = birthYear || schoolYear || sport;

	function resetFilters() {
		setBirthYear("");
		setSchoolYear("");
		setSport("");
	}

	if (loading) {
		return <div className="py-20 text-center text-text-light">A carregar atividades...</div>;
	}

	return (
		<div>
			<section className="bg-primary py-10 text-center">
				<div className="container">
					<h1 className="font-display text-5xl font-semibold text-white">
						Horários e Atividades 2026/2027
					</h1>
					<p className="mt-1 text-sm text-white/85">
						Encontre a atividade ideal para o seu filho(a)
					</p>
				</div>
			</section>

			<section className="sticky top-0 z-50 border-b-[3px] border-secondary bg-bg-light py-6">
				<div className="container flex flex-wrap items-end gap-4">
					<FilterSelect label="Ano de Nascimento" value={birthYear} onChange={setBirthYear}>
						<option value="">Todos</option>
						{allBirthYears.map((y) => (
							<option key={y} value={y}>
								{y}
							</option>
						))}
					</FilterSelect>
					<FilterSelect label="Ano Escolar" value={schoolYear} onChange={setSchoolYear}>
						<option value="">Todos</option>
						{allSchoolYears.map((y) => {
							const display = activities.flatMap((a) => a.schoolYears).find((sy) => sy.key === y);
							return (
								<option key={y} value={y}>
									{display?.displayName ?? y}
								</option>
							);
						})}
					</FilterSelect>
					<FilterSelect label="Modalidade" value={sport} onChange={setSport}>
						<option value="">Todas</option>
						{allSports.map((s) => (
							<option key={s} value={s}>
								{s}
							</option>
						))}
					</FilterSelect>
					<button
						type="button"
						onClick={resetFilters}
						className="shrink-0 rounded-md bg-text px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800"
					>
						Limpar filtros
					</button>
				</div>
			</section>

			<div className="container">
				<div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-gradient-to-br from-primary to-primary-dark p-4 px-6">
					<span className="font-heading text-base font-semibold text-white">
						Inscrições abertas para a Época 2026/2027!
					</span>
					<a
						href="/inscricoes"
						className="rounded-md bg-secondary px-6 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark"
					>
						Inscrever agora
					</a>
				</div>

				<p className="py-4 text-sm text-text-light">
					{hasFilters ? (
						<>
							A mostrar <strong className="text-primary">{filtered.length}</strong> atividade(s)
							compatível(eis).
						</>
					) : (
						<>
							A mostrar <strong className="text-primary">todas as {filtered.length}</strong>{" "}
							atividades disponíveis.
						</>
					)}
				</p>

				{regularActivities.length > 0 && (
					<ActivityGrid activities={regularActivities} variant="regular" />
				)}

				{hoopiActivities.length > 0 && (
					<ActivityGrid activities={hoopiActivities} variant="hoopi" />
				)}

				{filtered.length === 0 && (
					<div className="py-16 text-center text-text-light">
						Nenhuma atividade encontrada para os filtros selecionados.
					</div>
				)}

				<div className="my-8 rounded-xl bg-bg-light p-6">
					<h3 className="mb-3 font-display text-3xl text-primary">Informações Importantes</h3>
					<ul className="space-y-2 text-xs text-text">
						<li className="border-b border-border pb-2">
							<strong>Desconto de 20%</strong> para irmãos e/ou atletas que frequentem mais do que
							uma modalidade.
						</li>
						<li className="border-b border-border pb-2">
							<strong>Taxa de inscrição (Futsal, Voleibol):</strong> 30 €/ano — inclui exame médico
							e seguro desportivo.
						</li>
						<li className="border-b border-border pb-2">
							<strong>Taxa de inscrição (Xadrez, Dança, Ginástica, Piscina, Hoopi):</strong> 20
							€/ano — inclui seguro desportivo.
						</li>
						<li>
							<strong>Adapt. Meio Aquático — Bebés:</strong> Obrigatória a presença de um adulto na
							piscina.
						</li>
					</ul>
				</div>
			</div>
		</div>
	);
}

function FilterSelect({
	label,
	value,
	onChange,
	children,
}: {
	label: string;
	value: string;
	onChange: (v: string) => void;
	children: React.ReactNode;
}) {
	return (
		<label className="min-w-[160px] flex-1">
			<span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-text">
				{label}
			</span>
			<select
				value={value}
				onChange={(e) => onChange(e.target.value)}
				className="w-full appearance-none rounded-md border-2 border-border bg-white px-3 py-2.5 text-sm text-gray-800 focus:border-primary focus:outline-none"
			>
				{children}
			</select>
		</label>
	);
}

function ActivityGrid({
	activities,
	variant,
}: {
	activities: ActivityResponse[];
	variant: "regular" | "hoopi";
}) {
	let currentSport = "";
	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{activities.map((activity) => {
				const showSubtitle = activity.sport !== currentSport;
				if (showSubtitle) currentSport = activity.sport;
				const subtitleColor =
					variant === "hoopi" ? "text-secondary border-secondary" : "text-primary border-primary";
				const prefix = variant === "hoopi" ? `Projeto Hoopi - ${activity.sport}` : activity.sport;
				return (
					<>
						{showSubtitle && (
							<div
								key={`sub-${activity.sport}`}
								className={`col-span-full mt-6 mb-2 border-l-[3px] pl-3 font-heading text-base font-semibold ${subtitleColor}`}
							>
								{prefix}
							</div>
						)}
						<ActivityCard key={activity.id} activity={activity} variant={variant} />
					</>
				);
			})}
		</div>
	);
}

function ActivityCard({
	activity,
	variant,
}: {
	activity: ActivityResponse;
	variant: "regular" | "hoopi";
}) {
	const borderColor = variant === "hoopi" ? "border-l-secondary" : "border-l-primary";
	const priceColor = variant === "hoopi" ? "bg-secondary" : "bg-primary";
	const sportLabel = variant === "hoopi" ? `Projeto Hoopi - ${activity.sport}` : activity.sport;

	const scheduleDisplay = activity.schedule
		.map((s) => `${s.weekday} ${s.startTime}-${s.endTime}`)
		.join(" / ");

	return (
		<a
			href="/inscricoes"
			className={`flex flex-col rounded-xl border border-border ${borderColor} border-l-4 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md`}
		>
			<div className="text-[11px] font-bold uppercase tracking-wider text-secondary">
				{sportLabel}
			</div>
			<div className="mt-1 font-heading text-lg font-semibold text-gray-800">{activity.level}</div>
			<div className="mt-3 flex-1 space-y-1 text-xs leading-relaxed">
				<Row label="Horário" value={scheduleDisplay} />
				<Row label="Treinador" value={activity.coach ?? "A definir"} />
				<Row label="Local" value={activity.location} />
				<Row label="Nascimento" value={formatBirthYears(activity.birthYears)} />
				{activity.note && (
					<div className="mt-2 flex gap-1.5 rounded-md border border-secondary bg-orange-50 p-2 text-[11px] text-amber-800">
						<span>⚠️</span>
						<span>{activity.note}</span>
					</div>
				)}
			</div>
			<span
				className={`mt-4 self-center rounded-full ${priceColor} px-3 py-1 text-xs font-semibold text-white`}
			>
				{activity.price} €/mês
			</span>
		</a>
	);
}

function Row({ label, value }: { label: string; value: string }) {
	return (
		<div className="flex gap-2">
			<span className="min-w-[80px] shrink-0 font-semibold text-text">{label}</span>
			<span className="text-gray-600">{value}</span>
		</div>
	);
}

function formatBirthYears(years: number[]): string {
	if (years.length === 0) return "";
	const sorted = [...years].sort((a, b) => a - b);
	if (sorted.length === 1) return String(sorted[0]);

	// Check if it's a consecutive range
	// biome-ignore lint/style/noNonNullAssertion: sorted is non-empty, index is safe
	const isConsecutive = sorted.every((y, i) => i === 0 || y === sorted[i - 1]! + 1);
	if (isConsecutive) return `${sorted[0]}-${sorted[sorted.length - 1]}`;

	// Group into consecutive ranges
	const ranges: string[] = [];
	// biome-ignore lint/style/noNonNullAssertion: sorted is non-empty
	let start = sorted[0]!;
	// biome-ignore lint/style/noNonNullAssertion: sorted is non-empty
	let end = sorted[0]!;

	for (let i = 1; i < sorted.length; i++) {
		if (sorted[i] === end + 1) {
			// biome-ignore lint/style/noNonNullAssertion: index is within bounds
			end = sorted[i]!;
		} else {
			ranges.push(start === end ? String(start) : `${start}-${end}`);
			// biome-ignore lint/style/noNonNullAssertion: index is within bounds
			start = sorted[i]!;
			// biome-ignore lint/style/noNonNullAssertion: index is within bounds
			end = sorted[i]!;
		}
	}
	ranges.push(start === end ? String(start) : `${start}-${end}`);

	return ranges.join(", ");
}
