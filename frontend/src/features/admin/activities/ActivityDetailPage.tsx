import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
	type ActivityEnrolledAthlete,
	type AdminActivity,
	fetchActivityAthletes,
	fetchAdminActivities,
	fetchSeasons,
} from "@/api/admin.ts";
import { weekdayLabel } from "@/data/constants.ts";
import { AdminDetailPage } from "@/features/admin/shared/AdminDetailPage";
import { DetailField } from "@/features/admin/shared/DetailField";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
import { formatDate, formatSchoolYear } from "@/utils/schoolYear.ts";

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
			.catch((err) =>
				setError(err.message || t("common.errorGeneric", { action: "carregar atividade" })),
			)
			.finally(() => setLoading(false));
	}, [id]);

	if (loading) return <p className="text-sm text-text-light">{t("common.loading")}</p>;

	if (error || !activity) {
		return (
			<div>
				<button
					type="button"
					onClick={() => navigate("/admin/atividades")}
					className="mb-4 text-sm text-primary hover:underline cursor-pointer"
				>
					← {t("admin.activities.backToActivities")}
				</button>
				<p className="text-sm text-red-600">{error ?? t("admin.activities.notFound")}</p>
			</div>
		);
	}

	const subtitle = [
		t("admin.activities.seasonPrefix", { season: activity.season }),
		activity.schedule
			.map((s) => `${weekdayLabel(s.weekday)} ${s.startTime}-${s.endTime}`)
			.join(", "),
		activity.coach,
	]
		.filter(Boolean)
		.join(" · ");

	return (
		<AdminDetailPage
			backLabel={t("admin.activities.backToActivities")}
			onBack={() => navigate("/admin/atividades")}
			title={`${activity.sport} — ${activity.level}`}
			subtitle={subtitle}
			onEdit={() => navigate(`/admin/atividades/${id}/editar`)}
		>
			<DetailSection title={t("admin.activities.detail.title")}>
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<DetailField label={t("admin.activities.detail.sport")} value={activity.sport} />
					<DetailField label={t("admin.activities.detail.level")} value={activity.level} />
					<DetailField
						label={t("admin.activities.detail.price")}
						value={t("admin.activities.priceEurMonth", { price: String(activity.price) })}
					/>
					<DetailField label={t("admin.activities.detail.location")} value={activity.location} />
					<DetailField label={t("admin.activities.detail.program")} value={activity.program} />
					<DetailField
						label={t("admin.activities.detail.coach")}
						value={activity.coach ?? t("admin.activities.coachTbd")}
					/>
					{activity.insuranceFee != null && (
						<DetailField
							label={t("admin.activities.detail.insurance")}
							value={t("admin.activities.priceEur", { price: String(activity.insuranceFee) })}
						/>
					)}
					{activity.annualEnrollmentFee != null && (
						<DetailField
							label={t("admin.activities.detail.annualFee")}
							value={t("admin.activities.priceEur", {
								price: String(activity.annualEnrollmentFee),
							})}
						/>
					)}
				</div>
			</DetailSection>

			<DetailSection title={t("admin.activities.detail.enrolledAthletes")} count={athletes.length}>
				{athletes.length === 0 ? (
					<p className="text-sm text-text-light">
						{t("admin.activities.detail.noEnrolledAthletes")}
					</p>
				) : (
					<div className="overflow-x-auto">
						<table className="w-full text-sm">
							<thead>
								<tr className="border-b border-border text-left text-xs text-text-light uppercase tracking-wide">
									<th className="pb-2 pr-4">{t("admin.activities.detail.colName")}</th>
									<th className="pb-2 pr-4">{t("admin.activities.detail.colBirth")}</th>
									<th className="pb-2 pr-4">{t("admin.activities.detail.colGender")}</th>
									<th className="pb-2 pr-4">{t("admin.activities.detail.colSchoolYear")}</th>
									<th className="pb-2">{t("admin.activities.detail.colParent")}</th>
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
