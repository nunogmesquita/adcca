import { useMemo, useState } from "react";
import {
	type Activity,
	ENROLLMENT_URL,
	SCHOOL_YEAR_ORDER,
	activities,
} from "../data/activities";

export function SchedulesPage() {
	const [birthYear, setBirthYear] = useState("");
	const [schoolYear, setSchoolYear] = useState("");
	const [sport, setSport] = useState("");

	const allBirthYears = useMemo(
		() => [...new Set(activities.flatMap((a) => a.birthYears))].sort((a, b) => b - a),
		[],
	);
	const allSchoolYears = useMemo(() => {
		const years = [...new Set(activities.flatMap((a) => a.schoolYears))];
		return years.sort((a, b) => SCHOOL_YEAR_ORDER.indexOf(a) - SCHOOL_YEAR_ORDER.indexOf(b));
	}, []);
	const allSports = useMemo(() => [...new Set(activities.map((a) => a.sport))].sort(), []);

	const filtered = useMemo(() => {
		return activities.filter((a) => {
			const matchBirth = !birthYear || a.birthYears.includes(Number(birthYear));
			const matchSchool = !schoolYear || a.schoolYears.includes(schoolYear);
			const matchSport = !sport || a.sport === sport;
			return matchBirth && matchSchool && matchSport;
		});
	}, [birthYear, schoolYear, sport]);

	const mainActivities = filtered.filter((a) => a.type === "main");
	const hoopiActivities = filtered.filter((a) => a.type === "hoopi");
	const hasFilters = birthYear || schoolYear || sport;

	function resetFilters() {
		setBirthYear("");
		setSchoolYear("");
		setSport("");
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
						{allBirthYears.map((y) => <option key={y} value={y}>{y}</option>)}
					</FilterSelect>
					<FilterSelect label="Ano Escolar" value={schoolYear} onChange={setSchoolYear}>
						<option value="">Todos</option>
						{allSchoolYears.map((y) => <option key={y} value={y}>{y}</option>)}
					</FilterSelect>
					<FilterSelect label="Modalidade" value={sport} onChange={setSport}>
						<option value="">Todas</option>
						{allSports.map((s) => <option key={s} value={s}>{s}</option>)}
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
						href={ENROLLMENT_URL}
						target="_blank"
						rel="noopener noreferrer"
						className="rounded-md bg-secondary px-6 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-secondary-dark"
					>
						Inscrever agora
					</a>
				</div>

				<p className="py-4 text-sm text-text-light">
					{hasFilters ? (
						<>A mostrar <strong className="text-primary">{filtered.length}</strong> atividade(s) compatível(eis).</>
					) : (
						<>A mostrar <strong className="text-primary">todas as {filtered.length}</strong> atividades disponíveis.</>
					)}
				</p>

				{mainActivities.length > 0 && (
					<ActivityGrid activities={mainActivities} type="main" />
				)}

				{hoopiActivities.length > 0 && (
					<ActivityGrid activities={hoopiActivities} type="hoopi" />
				)}

				{filtered.length === 0 && (
					<div className="py-16 text-center text-text-light">
						Nenhuma atividade encontrada para os filtros selecionados.
					</div>
				)}

				<div className="my-8 rounded-xl bg-bg-light p-6">
					<h3 className="mb-3 font-display text-3xl text-primary">Informações Importantes</h3>
					<ul className="space-y-2 text-xs text-text">
						<li className="border-b border-border pb-2"><strong>Desconto de 20%</strong> para irmãos e/ou atletas que frequentem mais do que uma modalidade.</li>
						<li className="border-b border-border pb-2"><strong>Taxa de inscrição (Futsal, Voleibol):</strong> 30 EUR/ano — inclui exame médico e seguro desportivo.</li>
						<li className="border-b border-border pb-2"><strong>Taxa de inscrição (Xadrez, Dança, Ginástica, Piscina, Hoopi):</strong> 20 EUR/ano — inclui seguro desportivo.</li>
						<li><strong>Adapt. Meio Aquático — Bebés:</strong> Obrigatória a presença de um adulto na piscina.</li>
					</ul>
				</div>
			</div>
		</div>
	);
}

function FilterSelect({
	label, value, onChange, children,
}: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
	return (
		<div className="min-w-[160px] flex-1">
			<label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-text">{label}</label>
			<select
				value={value}
				onChange={(e) => onChange(e.target.value)}
				className="w-full appearance-none rounded-md border-2 border-border bg-white px-3 py-2.5 text-sm text-gray-800 focus:border-primary focus:outline-none"
			>
				{children}
			</select>
		</div>
	);
}

function ActivityGrid({ activities, type }: { activities: Activity[]; type: "main" | "hoopi" }) {
	let currentSport = "";
	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{activities.map((activity, index) => {
				const showSubtitle = activity.sport !== currentSport;
				if (showSubtitle) currentSport = activity.sport;
				const subtitleColor = type === "hoopi" ? "text-secondary border-secondary" : "text-primary border-primary";
				const prefix = type === "hoopi" ? `Projeto Hoopi - ${activity.sport}` : activity.sport;
				return (
					<>
						{showSubtitle && (
							<div key={`sub-${activity.sport}`} className={`col-span-full mt-6 mb-2 border-l-[3px] pl-3 font-heading text-base font-semibold ${subtitleColor}`}>
								{prefix}
							</div>
						)}
						<ActivityCard key={`${activity.sport}-${activity.level}-${index}`} activity={activity} />
					</>
				);
			})}
		</div>
	);
}

function ActivityCard({ activity }: { activity: Activity }) {
	const borderColor = activity.type === "hoopi" ? "border-l-secondary" : "border-l-primary";
	const priceColor = activity.type === "hoopi" ? "bg-secondary" : "bg-primary";
	const sportLabel = activity.type === "hoopi" ? `Projeto Hoopi - ${activity.sport}` : activity.sport;

	return (
		<a
			href={ENROLLMENT_URL}
			target="_blank"
			rel="noopener noreferrer"
			className={`flex flex-col rounded-xl border border-border ${borderColor} border-l-4 bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md`}
		>
			<div className="text-[11px] font-bold uppercase tracking-wider text-secondary">
				{sportLabel}
			</div>
			<div className="mt-1 font-heading text-lg font-semibold text-gray-800">
				{activity.level}
			</div>
			<div className="mt-3 flex-1 space-y-1 text-xs leading-relaxed">
				<Row label="Dias" value={activity.days} />
				<Row label="Horário" value={activity.schedule.join(" / ")} />
				<Row label="Treinador" value={activity.coach} />
				<Row label="Local" value={activity.location} />
				<Row label="Início" value={activity.start} />
				<Row label="Nascimento" value={activity.birthYears.join(", ")} />
				{activity.note && (
					<div className="mt-2 flex gap-1.5 rounded-md border border-secondary bg-orange-50 p-2 text-[11px] text-amber-800">
						<span>⚠️</span>
						<span>{activity.note}</span>
					</div>
				)}
			</div>
			<span className={`mt-4 self-center rounded-full ${priceColor} px-3 py-1 text-xs font-semibold text-white`}>
				{activity.price}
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
