import { useAuth } from "@/auth/AuthContext";
import { t } from "@/i18n";

export function CoachDashboard() {
	const { user } = useAuth();

	return (
		<div>
			<h1 className="font-heading text-2xl font-semibold text-on-surface">
				{t("coach.dashboard.welcome")}
				{user?.name ? `, ${user.name}` : ""}
			</h1>
			<p className="mt-1 text-sm text-text-light">{t("coach.dashboard.subtitle")}</p>

			<div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
				<DashboardCard
					title={t("coach.dashboard.athletesTitle")}
					description={t("coach.dashboard.athletesDesc")}
					to="/treinador/atletas"
				/>
				<DashboardCard
					title={t("coach.dashboard.teamsTitle")}
					description={t("coach.dashboard.teamsDesc")}
					to="/treinador/equipas"
				/>
				<DashboardCard
					title={t("coach.dashboard.schedulesTitle")}
					description={t("coach.dashboard.schedulesDesc")}
					to="/treinador/horarios"
				/>
			</div>
		</div>
	);
}

function DashboardCard({
	title,
	description,
	to,
}: Readonly<{ title: string; description: string; to: string }>) {
	return (
		<a
			href={to}
			className="block rounded-xl border border-border bg-surface p-6 shadow-sm transition hover:border-primary/50 hover:shadow-md"
		>
			<h2 className="text-lg font-semibold text-on-surface">{title}</h2>
			<p className="mt-1 text-sm text-text-light">{description}</p>
		</a>
	);
}
