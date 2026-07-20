import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
	type ActivityEnrolledAthlete,
	type AdminActivity,
	fetchActivityAthletes,
	fetchAdminActivities,
	fetchSeasons,
} from "../../api/admin";
import { formatDate, formatSchoolYear } from "../../utils/schoolYear";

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

		// Load activity details and enrolled athletes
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

	if (loading) {
		return <p className="text-sm text-text-light">A carregar...</p>;
	}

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

	return (
		<div className="max-w-4xl">
			{/* Back */}
			<button
				type="button"
				onClick={() => navigate("/admin/atividades")}
				className="mb-4 text-sm text-primary hover:underline cursor-pointer"
			>
				← Voltar às atividades
			</button>

			{/* Title: Sport — Level */}
			<h1 className="text-2xl font-semibold text-gray-800 mb-1">
				{activity.sport} — {activity.level}
			</h1>
			<p className="text-sm text-text-light mb-6">
				Época {activity.season} ·{" "}
				{activity.schedule.map((s) => `${s.weekday} ${s.startTime}-${s.endTime}`).join(", ")}
				{activity.coach && ` · ${activity.coach}`}
			</p>

			{/* Activity Info */}
			<div className="rounded-xl border border-border bg-white p-6 mb-6">
				<h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">
					Informações da atividade
				</h2>
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<InfoField label="Modalidade" value={activity.sport} />
					<InfoField label="Escalão" value={activity.level} />
					<InfoField label="Preço" value={`${activity.price} EUR/mês`} />
					<InfoField label="Local" value={activity.location} />
					<InfoField label="Programa" value={activity.programKey} />
					<InfoField label="Treinador" value={activity.coach ?? "A definir"} />
					{activity.insuranceFee != null && (
						<InfoField label="Seguro" value={`${activity.insuranceFee} EUR`} />
					)}
					{activity.annualEnrollmentFee != null && (
						<InfoField label="Inscrição anual" value={`${activity.annualEnrollmentFee} EUR`} />
					)}
				</div>
			</div>

			{/* Enrolled Athletes */}
			<div className="rounded-xl border border-border bg-white p-6">
				<h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-4">
					Atletas inscritos ({athletes.length})
				</h2>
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
									<th className="pb-2">Encarregado</th>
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
			</div>

			{/* Edit button */}
			<div className="mt-6 flex justify-end">
				<button
					type="button"
					onClick={() => navigate(`/admin/atividades/${id}/editar`)}
					className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
				>
					Editar atividade
				</button>
			</div>
		</div>
	);
}

function InfoField({ label, value }: { label: string; value: string }) {
	return (
		<div>
			<p className="text-xs text-text-light">{label}</p>
			<p className="text-sm text-gray-800">{value}</p>
		</div>
	);
}
