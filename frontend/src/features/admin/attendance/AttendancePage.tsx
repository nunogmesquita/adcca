import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { fetchSports } from "@/api/activities";
import { fetchTrainingsBetween, fetchUnmarkedTrainings } from "@/api/adminAttendance";
import { SelectField } from "@/components/form/SelectField";
import { Alert, EmptyState, LoadingState } from "@/components/ui";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { addDays, startOfWeek } from "@/features/coach/calendar/calendarDates";
import { weekTitle } from "@/features/coach/calendar/weekTitle";
import { PeriodStepper } from "@/features/coach/components/PeriodStepper";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { TrainingDays } from "./components/TrainingDays";

const VIEWS = ["semana", "por-marcar"] as const;
type View = (typeof VIEWS)[number];

/**
 * Who came to the trainings of every team of the active season: a week at a time, or all those
 * nobody marked. The view, sport and week live in the address, so coming back from a sheet finds
 * the list as it was.
 */
export function AttendancePage() {
	const [params, setParams] = useSearchParams();
	const [sports, setSports] = useState<string[]>([]);
	const today = todayIso();
	const view: View = params.get("vista") === "por-marcar" ? "por-marcar" : "semana";
	const sport = params.get("modalidade") ?? "";
	const week = startOfWeek(params.get("semana") ?? today);

	const unmarked = useAsync(fetchUnmarkedTrainings, []);
	const ofWeek = useAsync(
		() => fetchTrainingsBetween(week, addDays(week, 6)),
		[week],
		view === "semana",
	);

	// Without the sports the page still works, unfiltered.
	useEffect(() => {
		fetchSports().then(setSports, () => setSports([]));
	}, []);

	const set = (key: string, value: string | null) => {
		const next = new URLSearchParams(params);
		if (value) next.set(key, value);
		else next.delete(key);
		setParams(next, { replace: true });
	};
	const goTo = (day: string) => set("semana", day === startOfWeek(today) ? null : day);

	const shown = view === "semana" ? ofWeek : unmarked;
	const ofSport = <T extends { sport: string }>(list: readonly T[] | null) =>
		(list ?? []).filter((x) => !sport || x.sport === sport);
	const trainings = ofSport(shown.data);
	const options = sport && !sports.includes(sport) ? [...sports, sport] : sports;

	return (
		<AdminListPage
			title={t("admin.attendance.title")}
			subtitle={t("admin.attendance.subtitle")}
			readOnly
		>
			<div className="space-y-5">
				<div className="flex flex-wrap items-end gap-4">
					<SegmentedControl<View>
						legend={t("admin.attendance.show")}
						name="attendance-view"
						fill={false}
						options={[
							{ value: "semana", label: t("admin.attendance.week") },
							{
								value: "por-marcar",
								label: unmarked.data
									? t("admin.attendance.unmarkedCount", {
											count: String(ofSport(unmarked.data).length),
										})
									: t("admin.attendance.unmarked"),
							},
						]}
						value={view}
						onChange={(next) => set("vista", next === "semana" ? null : next)}
					/>
					<div className="w-full sm:w-64">
						<SelectField
							label={t("admin.teams.filterSport")}
							value={sport}
							options={options.map((name) => ({ value: name, label: name }))}
							nullable
							nullLabel={t("admin.attendance.allSports")}
							onChange={(next) => set("modalidade", next || null)}
						/>
					</div>
				</div>
				{view === "semana" && (
					<PeriodStepper
						title={weekTitle(week)}
						previousLabel={t("games.admin.week.previous")}
						nextLabel={t("games.admin.week.next")}
						onPrevious={() => goTo(addDays(week, -7))}
						onNext={() => goTo(addDays(week, 7))}
						onToday={week === startOfWeek(today) ? undefined : () => goTo(startOfWeek(today))}
					/>
				)}
				{shown.status === "loading" && <LoadingState />}
				{shown.status === "error" && (
					<Alert>{errorMessage(shown.error, t("coach.attendance.errorLoad"))}</Alert>
				)}
				{shown.status === "ready" && trainings.length === 0 && (
					<EmptyState variant="card" message={t(emptyMessage(view, sport))} />
				)}
				<TrainingDays
					trainings={trainings}
					today={today}
					from={params.size > 0 ? `?${params}` : ""}
				/>
			</div>
		</AdminListPage>
	);
}

function emptyMessage(view: View, sport: string) {
	if (view === "semana") {
		return sport ? "admin.attendance.weekEmptySport" : "admin.attendance.weekEmpty";
	}
	return sport ? "admin.attendance.unmarkedEmptySport" : "admin.attendance.unmarkedEmpty";
}
