import { useState } from "react";
import { fetchPortalCalendar } from "@/api/parentPortal";
import { ChipGroup, Icon, PageHeader, Panel } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { toIsoDate } from "@/utils/dateUtils";
import { AgendaDays } from "../components/AgendaDays";
import { usePortalData } from "../hooks/usePortalData";
import { useParentPortal } from "../layout/ParentPortalContext";

const ALL = "all";

function mondayOf(date: Date): Date {
	const monday = new Date(date);
	monday.setDate(date.getDate() - ((date.getDay() + 6) % 7));
	return monday;
}

function addDays(date: Date, days: number): Date {
	const next = new Date(date);
	next.setDate(date.getDate() + days);
	return next;
}

const shortDay = (date: Date) =>
	date.toLocaleDateString("pt-PT", { day: "numeric", month: "short" });

/** Agenda: a week at a time, every child or one. */
export function ParentAgendaPage() {
	const { me } = useParentPortal();
	const [monday, setMonday] = useState(() => mondayOf(new Date()));
	const [who, setWho] = useState<string>(ALL);
	const sunday = addDays(monday, 6);
	const from = toIsoDate(monday);
	const to = toIsoDate(sunday);
	const calendar = usePortalData(() => fetchPortalCalendar(from, to), [from, to]);
	const active = me.children.filter((c) => !c.archived);

	return (
		<div className="max-w-3xl space-y-4">
			<PageHeader title={t("parent.agenda.title")} />
			{active.length > 1 && (
				<ChipGroup
					legend={t("parent.agenda.filter")}
					hideLegend
					name="agenda-child"
					value={who}
					onChange={setWho}
					options={[
						{ value: ALL, label: t("parent.agenda.allChildren") },
						...active.map((c) => ({ value: c.id, label: c.name.split(" ")[0] ?? c.name })),
					]}
				/>
			)}
			<div className="flex items-center justify-between rounded-xl border border-border bg-surface p-1">
				<button
					type="button"
					aria-label={t("parent.agenda.previousWeek")}
					onClick={() => setMonday((m) => addDays(m, -7))}
					className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg hover:bg-surface-dim"
				>
					<Icon name="chevron_left" size={24} />
				</button>
				<span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
					<span className="text-sm font-semibold" aria-live="polite">
						{t("parent.agenda.week", { from: shortDay(monday), to: shortDay(sunday) })}
					</span>
					{/* Back to the week we are in, like the club's other agendas. */}
					{toIsoDate(monday) !== toIsoDate(mondayOf(new Date())) && (
						<Button variant="outline" onClick={() => setMonday(mondayOf(new Date()))}>
							{t("parent.agenda.thisWeek")}
						</Button>
					)}
				</span>
				<button
					type="button"
					aria-label={t("parent.agenda.nextWeek")}
					onClick={() => setMonday((m) => addDays(m, 7))}
					className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg hover:bg-surface-dim"
				>
					<Icon name="chevron_right" size={24} />
				</button>
			</div>
			{calendar.status === "ready" ? (
				<AgendaDays
					calendar={calendar.data}
					athleteId={who === ALL ? undefined : who}
					showEmptyDays
				/>
			) : (
				<Panel
					title={t("parent.agenda.title")}
					status={calendar.status}
					onRetry={calendar.reload}
				/>
			)}
		</div>
	);
}
