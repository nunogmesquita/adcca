import { useMemo } from "react";
import { fetchAdminActivities } from "@/api/activities";
import { fetchAdminNotifications } from "@/api/adminNotifications";
import { type AthleteListItem, fetchAthletes } from "@/api/athletes";
import { fetchCoaches } from "@/api/coaches";
import { fetchFinancialDashboard } from "@/api/dashboard";
import { fetchAdminEnrollments } from "@/api/enrollments";
import { useAuth } from "@/auth/AuthContext";
import { FestiveGreeting } from "@/components/festive";
import { PageHeader, type PanelStatus } from "@/components/ui";
import { useActiveSeasonStatus } from "@/contexts/ActiveSeasonContext";
import { AttentionPanel } from "@/features/admin/dashboard/AttentionPanel";
import { BirthdaysPanel } from "@/features/admin/dashboard/BirthdaysPanel";
import { BySportPanel } from "@/features/admin/dashboard/BySportPanel";
import { CapacityPanel } from "@/features/admin/dashboard/CapacityPanel";
import { DebtorsPanel } from "@/features/admin/dashboard/DebtorsPanel";
import {
	athleteCounts,
	attentionGroups,
	capacityRanking,
	enrollmentsBySport,
	enrollmentTrend,
	type Person,
	seasonNumbers,
	sessionsOn,
	upcomingBirthdays,
} from "@/features/admin/dashboard/dashboardData";
import { EnrollmentTrendPanel } from "@/features/admin/dashboard/EnrollmentTrendPanel";
import { KeyNumbers } from "@/features/admin/dashboard/KeyNumbers";
import { TodayPanel } from "@/features/admin/dashboard/TodayPanel";
import { NoActiveSeasonState } from "@/features/admin/shared/NoActiveSeason";
import { useAsync } from "@/hooks/useAsync";
import { useFestivity } from "@/hooks/useFestivity";
import { t } from "@/i18n";
import { dayHeading, toIsoDate } from "@/utils/dateUtils";
import { shortName } from "@/utils/shortName";

interface Roster {
	athletes: AthleteListItem[];
	people: Person[];
}

async function fetchRoster(): Promise<Roster> {
	const [athletes, coaches] = await Promise.all([fetchAthletes(), fetchCoaches()]);
	const people: Person[] = [
		...athletes.map((a) => ({
			id: a.id,
			name: shortName(a.name),
			birthDate: a.birthDate,
			to: `/admin/atletas/${a.id}`,
			isCoach: false,
		})),
		...coaches
			.filter((c) => c.active)
			.map((c) => ({
				id: c.id,
				name: shortName(c.fullName || c.name),
				birthDate: c.birthDate,
				to: `/admin/equipa-tecnica/${c.id}`,
				isCoach: true,
				gender: c.gender,
			})),
	];
	return { athletes, people };
}

/**
 * The admin's start page: what needs doing, what happens today, and how the season is going.
 * Each data source loads on its own, so one failing request only blanks the panels that need it.
 */
export function AdminDashboard() {
	const { status: seasonStatus, activeSeason } = useActiveSeasonStatus();
	// Enrollments and activities default to the active season and 404 without one.
	const seasonReady = seasonStatus !== "loading" && seasonStatus !== "none";
	const today = useMemo(() => new Date(), []);
	const { user } = useAuth();
	const festivity = useFestivity();

	const enrollments = useAsync(() => fetchAdminEnrollments(), [], seasonReady);
	const activities = useAsync(() => fetchAdminActivities(), [], seasonReady);
	const notifications = useAsync(fetchAdminNotifications, []);
	const financial = useAsync(() => fetchFinancialDashboard(), []);
	const roster = useAsync(fetchRoster, []);

	const view = useMemo(
		() => ({
			numbers: enrollments.data ? seasonNumbers(enrollments.data, today) : null,
			athletes: roster.data ? athleteCounts(roster.data.athletes) : null,
			trend: enrollments.data ? enrollmentTrend(enrollments.data, today) : [],
			bySport: enrollments.data ? enrollmentsBySport(enrollments.data) : [],
			sessions: activities.data ? sessionsOn(activities.data, today) : [],
			capacity: activities.data ? capacityRanking(activities.data) : [],
			attention: attentionGroups(notifications.data, activities.data),
			birthdays: roster.data ? upcomingBirthdays(roster.data.people, today) : [],
		}),
		[enrollments.data, activities.data, notifications.data, roster.data, today],
	);

	if (seasonStatus === "none") {
		return (
			<div>
				<PageHeader title={t("admin.dashboard.title")} />
				<NoActiveSeasonState className="mt-6" />
			</div>
		);
	}

	// The attention list mixes two sources: it shows once either has answered.
	const attentionStatus: PanelStatus =
		activities.status === "loading" || notifications.status === "loading"
			? "loading"
			: activities.status === "error" && notifications.status === "error"
				? "error"
				: "ready";

	return (
		<div>
			<PageHeader
				title={
					activeSeason
						? t("admin.dashboard.titleWithSeason", { season: activeSeason })
						: t("admin.dashboard.title")
				}
				subtitle={dayHeading(toIsoDate(today))}
			/>
			<FestiveGreeting festivity={festivity} name={user?.name} className="mt-3" />

			<div className="mt-6 space-y-4">
				<KeyNumbers numbers={view.numbers} athletes={view.athletes} financial={financial.data} />

				{/* Lists of different lengths: each card keeps its own height instead of padding out. */}
				<div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
					<AttentionPanel
						groups={view.attention}
						notifications={notifications.data}
						onResolved={notifications.reload}
						status={attentionStatus}
						onRetry={() => {
							activities.reload();
							notifications.reload();
						}}
					/>
					<TodayPanel
						sessions={view.sessions}
						status={activities.status}
						onRetry={activities.reload}
					/>
				</div>

				<div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
					<EnrollmentTrendPanel
						trend={view.trend}
						status={enrollments.status}
						onRetry={enrollments.reload}
						className="lg:col-span-2"
					/>
					<BySportPanel
						sports={view.bySport}
						status={enrollments.status}
						onRetry={enrollments.reload}
					/>
				</div>

				<div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
					<CapacityPanel
						rows={view.capacity}
						status={activities.status}
						onRetry={activities.reload}
					/>
					<BirthdaysPanel
						birthdays={view.birthdays}
						status={roster.status}
						onRetry={roster.reload}
					/>
					<DebtorsPanel
						debtors={financial.data?.topDebtors.slice(0, 5) ?? []}
						status={financial.status}
						onRetry={financial.reload}
					/>
				</div>
			</div>
		</div>
	);
}
