import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
	type AdminActivity,
	type EnrollmentSubmissionAdmin,
	fetchAdminActivities,
	fetchAdminEnrollments,
} from "@/api/admin.ts";
import { useActiveSeasonStatus } from "@/contexts/ActiveSeasonContext";
import { NoActiveSeasonState } from "@/features/admin/shared/NoActiveSeason";
import { t } from "@/i18n";

interface DashboardStats {
	totalEnrollments: number;
	totalAthletes: number;
	totalActivities: number;
	activitiesWithoutCoach: number;
	suspendedAthleteCount: number;
	sportBreakdown: { sport: string; count: number }[];
	genderBreakdown: { male: number; female: number };
	recentEnrollments: number;
}

function computeStats(
	enrollments: EnrollmentSubmissionAdmin[],
	activities: AdminActivity[],
): DashboardStats {
	// Total individual enrollments (one per sport selection)
	let totalEnrollments = 0;
	for (const enrollment of enrollments) {
		totalEnrollments += enrollment.selections.length;
	}

	const uniqueAthletes = new Set(enrollments.map((e) => e.athlete.id));

	// Sport breakdown from selections
	const sportCounts: Record<string, number> = {};
	for (const enrollment of enrollments) {
		for (const sel of enrollment.selections) {
			sportCounts[sel.sport] = (sportCounts[sel.sport] ?? 0) + 1;
		}
	}
	const sportBreakdown = Object.entries(sportCounts)
		.map(([sport, count]) => ({ sport, count }))
		.sort((a, b) => b.count - a.count);

	// Gender breakdown
	const male = enrollments.filter((e) => e.athlete.gender === "M").length;
	const female = enrollments.filter((e) => e.athlete.gender === "F").length;

	// Recent enrollments (last 7 days) — count individual selections
	const sevenDaysAgo = new Date();
	sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
	let recentEnrollments = 0;
	for (const e of enrollments) {
		if (new Date(e.createdAt) >= sevenDaysAgo) {
			recentEnrollments += e.selections.length;
		}
	}

	// Activities without coach
	const activitiesWithoutCoach = activities.filter((a) => !a.coach).length;

	// Suspended athlete count (sum of suspended across all activities)
	const suspendedAthleteCount = activities.reduce((sum, a) => sum + a.suspendedAthleteCount, 0);

	return {
		totalEnrollments,
		totalAthletes: uniqueAthletes.size,
		totalActivities: activities.length,
		activitiesWithoutCoach,
		suspendedAthleteCount,
		sportBreakdown,
		genderBreakdown: { male, female },
		recentEnrollments,
	};
}

export function AdminDashboard() {
	const [stats, setStats] = useState<DashboardStats | null>(null);
	const [loading, setLoading] = useState(true);
	const { status: seasonStatus } = useActiveSeasonStatus();
	// Both endpoints default to the active season and 404 without one.
	const noActiveSeason = seasonStatus === "none";

	useEffect(() => {
		if (seasonStatus === "loading" || seasonStatus === "none") return;
		setLoading(true);
		Promise.all([fetchAdminEnrollments(), fetchAdminActivities()])
			.then(([enrollments, activities]) => {
				setStats(computeStats(enrollments, activities));
			})
			.catch(() => setStats(null))
			.finally(() => setLoading(false));
	}, [seasonStatus]);

	if (noActiveSeason) {
		return (
			<div>
				<h1 className="font-heading text-2xl font-semibold text-on-surface">
					{t("admin.dashboard.title")}
				</h1>
				<NoActiveSeasonState className="mt-6" />
			</div>
		);
	}

	if (loading) {
		return (
			<div>
				<h1 className="font-heading text-2xl font-semibold text-on-surface">
					{t("admin.dashboard.title")}
				</h1>
				<p className="mt-4 text-sm text-text-light">{t("common.loading")}</p>
			</div>
		);
	}

	if (!stats) {
		return (
			<div>
				<h1 className="font-heading text-2xl font-semibold text-on-surface">
					{t("admin.dashboard.title")}
				</h1>
				<p className="mt-4 text-sm text-text-light">{t("admin.dashboard.errorLoading")}</p>
			</div>
		);
	}

	return (
		<div>
			<h1 className="font-heading text-2xl font-semibold text-on-surface">
				{t("admin.dashboard.title")}
			</h1>
			<p className="mt-1 text-sm text-text-light">{t("admin.dashboard.subtitle")}</p>

			{/* Primary stats */}
			<div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<StatCard
					label={t("admin.dashboard.enrollments")}
					value={String(stats.totalEnrollments)}
					to="/admin/inscricoes"
				/>
				<StatCard
					label={t("admin.dashboard.athletes")}
					value={String(stats.totalAthletes)}
					to="/admin/atletas"
				/>
				<StatCard
					label={t("admin.dashboard.activities")}
					value={String(stats.totalActivities)}
					to="/admin/atividades"
				/>
				<StatCard
					label={t("admin.dashboard.last7Days")}
					value={String(stats.recentEnrollments)}
					subtitle={t("admin.dashboard.newEnrollments")}
					to="/admin/inscricoes"
				/>
			</div>

			{/* Secondary stats */}
			<div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<StatCard
					label={t("admin.dashboard.noCoach")}
					value={String(stats.activitiesWithoutCoach)}
					subtitle={t("admin.dashboard.activitiesLabel")}
					to="/admin/atividades"
					variant={stats.activitiesWithoutCoach > 0 ? "warning" : "default"}
				/>
				<StatCard
					label={t("admin.dashboard.suspendedAthletes")}
					value={String(stats.suspendedAthleteCount)}
					to="/admin/atletas"
					variant={stats.suspendedAthleteCount > 0 ? "warning" : "default"}
				/>
				<StatCard
					label={t("admin.dashboard.boys")}
					value={String(stats.genderBreakdown.male)}
					to="/admin/atletas"
				/>
				<StatCard
					label={t("admin.dashboard.girls")}
					value={String(stats.genderBreakdown.female)}
					to="/admin/atletas"
				/>
			</div>

			{/* Sport breakdown */}
			{stats.sportBreakdown.length > 0 && (
				<div className="mt-6">
					<h2 className="text-sm font-semibold uppercase tracking-wider text-text-light">
						{t("admin.dashboard.enrollmentsBySport")}
					</h2>
					<div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{stats.sportBreakdown.map(({ sport, count }) => (
							<Link
								key={sport}
								to="/admin/inscricoes"
								className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3 transition hover:border-primary/50 hover:shadow-sm"
							>
								<span className="text-sm font-medium text-on-surface">{sport}</span>
								<span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-sm font-bold text-primary">
									{count}
								</span>
							</Link>
						))}
					</div>
				</div>
			)}
		</div>
	);
}

function StatCard({
	label,
	value,
	subtitle,
	to,
	variant = "default",
}: Readonly<{
	label: string;
	value: string;
	subtitle?: string;
	to: string;
	variant?: "default" | "warning";
}>) {
	const borderClass =
		variant === "warning"
			? "border-status-warning-text/30 bg-status-warning-bg"
			: "border-border bg-surface";

	return (
		<Link
			to={to}
			className={`block rounded-xl border p-5 transition hover:shadow-sm hover:border-primary/50 ${borderClass}`}
		>
			<p className="text-xs font-medium uppercase tracking-wider text-text-light">{label}</p>
			<p className="mt-1 text-3xl font-bold text-on-surface">{value}</p>
			{subtitle && <p className="mt-0.5 text-xs text-text-light">{subtitle}</p>}
		</Link>
	);
}
