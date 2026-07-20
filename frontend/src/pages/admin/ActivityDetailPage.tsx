import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
	type ActivityEnrolledAthlete,
	type AdminActivity,
	fetchActivityAthletes,
	fetchAdminActivities,
	fetchSeasons,
} from "../../api/admin";
import { locationLabel, programLabel, sportLabel, weekdayLabel } from "../../data/constants";
import { formatDate, formatSchoolYear } from "../../utils/schoolYear";
import { AdminDetailPage } from "./components/AdminDetailPage";
import { DetailField } from "./components/DetailField";
import { DetailSection } from "./components/DetailSection";

export function ActivityDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [activity, setActivity] = useState<AdminActivity | null>(null);
	const [athletes, setAthletes] = useState<ActivityEnrolledAthlete[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		setError(null);

		async function load() {
			const seasons = await fetchSeasons();
			const activeSeason = seasons.find((s) => s.active);
			if (!activeSeason) return null;
			const activities = await fetchAdminActivities(activeSeason.name);
			return activities.find((a) => a.id === id) ?? null;
		}

		Promise.all([load(), fetchActivityAthletes(id)])
			.then(([act, enrolledAthletes]) => {
				setActivity(act);
				setAthletes(enrolledAthletes);
			})
			.catch((err) => setError(err.message || "Erro ao carregar atividade"))
			.finally(() => setLoading(false));
	}, [id]);

	if (loading) return <p className="text-sm text-text-light">A carregar...</p>;

	if (error || !activity) {
		return (
			<div>
				<button
					type="button"
					onClick={() => navigate("/admin/atividades")}
					className="mb-4 text-sm text-primary hover:underline cursor-pointer"
				>
					← Voltar às atividades
				</button>
				<p className="text-sm text-red-600">{error ?? "Atividade não encontrada."}</p>
			</div>
		);
	}

	const subtitle = [
		`Época ${activity.season}`,
		activity.schedule
			.map((s) => `${weekdayLabel(s.weekday)} ${s.startTime}-${s.endTime}`)
			.join(", "),
		activity.coach,
	]
		.filter(Boolean)
		.join(" · ");

	return (
		<AdminDetailPage
			backLabel="Voltar às atividades"
			onBack={() => navigate("/admin/atividades")}
			title={`${activity.sport} — ${activity.level}`}
			subtitle={subtitle}
			onEdit={() => navigate(`/admin/atividades/${id}/editar`)}
		>
			<DetailSection title="Informações da atividade">
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<DetailField label="Modalidade" value={sportLabel(activity.sport)} />
					<DetailField label="Escalão" value={activity.level} />
					<DetailField label="Preço" value={`${activity.price} EUR/mês`} />
					<DetailField label="Local" value={locationLabel(activity.location)} />
					<DetailField label="Programa" value={programLabel(activity.program)} />
					<DetailField label="Treinador" value={activity.coach ?? "A definir"} />
					{activity.insuranceFee != null && (
						<DetailField label="Seguro" value={`${activity.insuranceFee} EUR`} />
					)}
					{activity.annualEnrollmentFee != null && (
						<DetailField label="Inscrição anual" value={`${activity.annualEnrollmentFee} EUR`} />
					)}
				</div>
			</DetailSection>

			<DetailSection title="Atletas inscritos" count={athletes.length}>
				{athletes.length === 0 ? (
					<p className="text-sm text-text-light">Nenhum atleta inscrito nesta atividade.</p>
				) : (
					<div className="overflow-x-auto">
						<table className="w-full text-sm">
							<thead>
								<tr className="border-b border-border text-left text-xs text-text-light uppercase tracking-wide">
									<th className="pb-2 pr-4">Nome</th>
									<th className="pb-2 pr-4">Nascimento</th>
									<th className="pb-2 pr-4">Género</th>
									<th className="pb-2 pr-4">Ano escolar</th>
									<th className="pb-2">Encarregado de Educação</th>
								</tr>
							</thead>
							<tbody>
								{athletes.map((a) => (
									<tr
										key={a.athleteId}
										className="border-b border-border/50 hover:bg-bg-light cursor-pointer"
										onClick={() => navigate(`/admin/atletas/${a.athleteId}`)}
									>
										<td className="py-2 pr-4 font-medium text-primary hover:underline">
											{a.athleteName}
										</td>
										<td className="py-2 pr-4">{formatDate(a.birthDate)}</td>
										<td className="py-2 pr-4">{a.gender === "M" ? "Masculino" : "Feminino"}</td>
										<td className="py-2 pr-4">{formatSchoolYear(a.schoolYear)}</td>
										<td className="py-2">{a.parentName}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}
			</DetailSection>
		</AdminDetailPage>
	);
}
