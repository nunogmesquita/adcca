import { useMemo, useState } from "react";
import {
	type Activity,
	ENROLLMENT_URL,
	SCHOOL_YEAR_ORDER,
	activities,
} from "../data/activities";
import "./SchedulesPage.css";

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
		return years.sort(
			(a, b) => SCHOOL_YEAR_ORDER.indexOf(a) - SCHOOL_YEAR_ORDER.indexOf(b),
		);
	}, []);

	const allSports = useMemo(
		() => [...new Set(activities.map((a) => a.sport))].sort(),
		[],
	);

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
		<div className="schedules">
			<div className="schedules__header">
				<div className="container">
					<h1 className="schedules__title">Horários e Atividades 2026/2027</h1>
					<p className="schedules__subtitle">
						Encontre a atividade ideal para o seu filho(a)
					</p>
				</div>
			</div>

			<div className="schedules__filters">
				<div className="container">
					<div className="filters">
						<div className="filters__group">
							<label htmlFor="filter-birth">Ano de Nascimento</label>
							<select
								id="filter-birth"
								value={birthYear}
								onChange={(e) => setBirthYear(e.target.value)}
							>
								<option value="">Todos</option>
								{allBirthYears.map((y) => (
									<option key={y} value={y}>
										{y}
									</option>
								))}
							</select>
						</div>

						<div className="filters__group">
							<label htmlFor="filter-school">Ano Escolar</label>
							<select
								id="filter-school"
								value={schoolYear}
								onChange={(e) => setSchoolYear(e.target.value)}
							>
								<option value="">Todos</option>
								{allSchoolYears.map((y) => (
									<option key={y} value={y}>
										{y}
									</option>
								))}
							</select>
						</div>

						<div className="filters__group">
							<label htmlFor="filter-sport">Modalidade</label>
							<select
								id="filter-sport"
								value={sport}
								onChange={(e) => setSport(e.target.value)}
							>
								<option value="">Todas</option>
								{allSports.map((s) => (
									<option key={s} value={s}>
										{s}
									</option>
								))}
							</select>
						</div>

						<button className="filters__reset" onClick={resetFilters} type="button">
							Limpar filtros
						</button>
					</div>
				</div>
			</div>

			<div className="container">
				<div className="schedules__cta">
					<span>Inscrições abertas para a Época 2026/2027!</span>
					<a
						href={ENROLLMENT_URL}
						target="_blank"
						rel="noopener noreferrer"
						className="schedules__cta-btn"
					>
						Inscrever agora
					</a>
				</div>

				<p className="schedules__results">
					{hasFilters ? (
						<>
							A mostrar <strong>{filtered.length}</strong> atividade(s) compatível(eis)
							com os filtros selecionados.
						</>
					) : (
						<>
							A mostrar <strong>todas as {filtered.length}</strong> atividades
							disponíveis.
						</>
					)}
				</p>

				{mainActivities.length > 0 && (
					<section>
						<h2 className="schedules__section-title">Atividades Regulares</h2>
						<ActivityGrid activities={mainActivities} type="main" />
					</section>
				)}

				{hoopiActivities.length > 0 && (
					<section>
						<h2 className="schedules__section-title schedules__section-title--hoopi">
							Projeto Hoopi (4.ª feira - tarde)
						</h2>
						<ActivityGrid activities={hoopiActivities} type="hoopi" />
					</section>
				)}

				{filtered.length === 0 && (
					<div className="schedules__empty">
						<p>Nenhuma atividade encontrada para os filtros selecionados.</p>
					</div>
				)}

				<div className="schedules__notes">
					<h3>Informações Importantes</h3>
					<ul>
						<li>
							<strong>Desconto de 20%</strong> para irmãos e/ou atletas que frequentem
							mais do que uma modalidade na ADCCA.
						</li>
						<li>
							<strong>Taxa de inscrição (Futsal, Voleibol):</strong> 30 EUR/ano —
							inclui exame médico desportivo e seguro desportivo anual.
						</li>
						<li>
							<strong>Taxa de inscrição (Xadrez, Dança, Ginástica, Piscina, Hoopi):</strong>{" "}
							20 EUR/ano — inclui seguro desportivo anual.
						</li>
						<li>
							<strong>Adaptação ao Meio Aquático — Bebés:</strong> Neste escalão será
							obrigatória a presença de um adulto na piscina, com a criança.
						</li>
					</ul>
				</div>
			</div>
		</div>
	);
}

function ActivityGrid({
	activities,
	type,
}: { activities: Activity[]; type: "main" | "hoopi" }) {
	let currentSport = "";

	return (
		<div className="activity-grid">
			{activities.map((activity, index) => {
				const showSubtitle = activity.sport !== currentSport;
				if (showSubtitle) currentSport = activity.sport;

				return (
					<>
						{showSubtitle && (
							<div
								key={`subtitle-${activity.sport}`}
								className={`activity-grid__subtitle ${type === "hoopi" ? "activity-grid__subtitle--hoopi" : ""}`}
							>
								{activity.sport}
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
	return (
		<a
			href={ENROLLMENT_URL}
			target="_blank"
			rel="noopener noreferrer"
			className={`activity-card ${activity.type === "hoopi" ? "activity-card--hoopi" : ""}`}
		>
			<div className="activity-card__sport">{activity.sport}</div>
			<div className="activity-card__level">{activity.level}</div>
			<div className="activity-card__details">
				<div className="activity-card__row">
					<span className="activity-card__label">Dias</span>
					<span className="activity-card__value">{activity.days}</span>
				</div>
				<div className="activity-card__row">
					<span className="activity-card__label">Horário</span>
					<span className="activity-card__value">
						{activity.schedule.map((s, i) => (
							<span key={i}>
								{s}
								{i < activity.schedule.length - 1 && <br />}
							</span>
						))}
					</span>
				</div>
				<div className="activity-card__row">
					<span className="activity-card__label">Treinador</span>
					<span className="activity-card__value">{activity.coach}</span>
				</div>
				<div className="activity-card__row">
					<span className="activity-card__label">Local</span>
					<span className="activity-card__value">{activity.location}</span>
				</div>
				<div className="activity-card__row">
					<span className="activity-card__label">Início</span>
					<span className="activity-card__value">{activity.start}</span>
				</div>
				<div className="activity-card__row">
					<span className="activity-card__label">Nascimento</span>
					<span className="activity-card__value">
						{activity.birthYears.join(", ")}
					</span>
				</div>
				{activity.note && (
					<div className="activity-card__note">{activity.note}</div>
				)}
			</div>
			<span className="activity-card__price">{activity.price}</span>
		</a>
	);
}
