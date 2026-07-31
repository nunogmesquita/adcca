import type { AdminActivity } from "@/api/activities";
import { fetchAdminActivities } from "@/api/activities";
import { weekdayLabel } from "@/data/constants";
import { t } from "@/i18n";
import type { AdminListConfig } from "../shared/useAdminList";

export type ActivitySortField =
	| "sport"
	| "level"
	| "coach"
	| "price"
	| "program"
	| "location"
	| "schedule"
	| "enrolledAthleteCount";

export const ACTIVITIES_COLUMNS: AdminListConfig<AdminActivity, ActivitySortField>["columns"] = [
	{ key: "sport", label: "Modalidade", toggleable: false },
	{ key: "level", label: "Escalão" },
	{ key: "schedule", label: "Horário" },
	{ key: "coach", label: "Treinador" },
	{ key: "price", label: "Preço" },
	{ key: "program", label: "Programa" },
	{ key: "location", label: "Local" },
	{ key: "enrolledAthleteCount", label: "Atletas" },
];

export const activitiesConfig: AdminListConfig<AdminActivity, ActivitySortField> = {
	fetchFn: fetchAdminActivities,
	columns: ACTIVITIES_COLUMNS,
	defaultSortField: "sport",
	searchPlaceholder: "Modalidade ou escalão...",
	useSeasons: true,
	filters: [
		{
			key: "sport",
			label: "Modalidade",
			placeholder: "Todas",
			getOptions: (items) =>
				[...new Set((items as AdminActivity[]).map((a) => a.sport))]
					.sort((a, b) => a.localeCompare(b, "pt"))
					.map((v) => ({ value: v, label: v })),
		},
		{
			key: "coach",
			label: "Treinador",
			placeholder: "Todos",
			getOptions: (items) => {
				const coaches = new Set<string>();
				for (const a of items as AdminActivity[]) if (a.coach) coaches.add(a.coach);
				return [
					{ value: "__none__", label: t("common.noCoach") },
					...[...coaches]
						.sort((a, b) => a.localeCompare(b, "pt"))
						.map((c) => ({ value: c, label: c })),
				];
			},
		},
		{
			key: "program",
			label: "Programa",
			placeholder: "Todos",
			getOptions: (items) =>
				[...new Set((items as AdminActivity[]).map((a) => a.program))]
					.sort((a, b) => a.localeCompare(b))
					.map((v) => ({ value: v, label: v })),
		},
		{
			key: "location",
			label: "Local",
			placeholder: "Todos",
			getOptions: (items) =>
				[...new Set((items as AdminActivity[]).map((a) => a.location))]
					.sort((a, b) => a.localeCompare(b, "pt"))
					.map((v) => ({ value: v, label: v })),
		},
	],
	matchesSearch: (a, q) => a.sport.toLowerCase().includes(q) || a.level.toLowerCase().includes(q),
	matchesFilter: (a, key, value) => {
		switch (key) {
			case "sport":
				return a.sport === value;
			case "coach":
				if (value === "__none__") return a.coach === null;
				return a.coach === value;
			case "program":
				return a.program === value;
			case "location":
				return a.location === value;
			default:
				return true;
		}
	},
	getSortValue: (a, field) => {
		switch (field) {
			case "sport":
				return a.sport;
			case "level":
				return a.level;
			case "coach":
				return a.coach ?? "";
			case "price":
				return String(a.price);
			case "program":
				return a.program;
			case "location":
				return a.location;
			case "schedule":
				return a.schedule.map((s) => `${s.weekday} ${s.startTime}`).join(", ");
			case "enrolledAthleteCount":
				return String(a.enrolledAthleteCount).padStart(5, "0");
		}
	},
	exportMapper: (a) => ({
		sport: a.sport,
		level: a.level,
		schedule: a.schedule
			.map((s) => `${weekdayLabel(s.weekday)} ${s.startTime}-${s.endTime}`)
			.join(", "),
		coach: a.coach ?? "A definir",
		price: `${a.price} EUR`,
		program: a.program,
		location: a.location,
		enrolledAthleteCount: String(a.enrolledAthleteCount),
	}),
};

export function renderActivityCell(a: AdminActivity, field: ActivitySortField) {
	switch (field) {
		case "sport":
			return <span className="font-medium text-gray-800">{a.sport}</span>;
		case "level":
			return a.level;
		case "coach":
			return <span className="text-text-light">{a.coach ?? "A definir"}</span>;
		case "price":
			return `${a.price} EUR`;
		case "program":
			return (
				<span
					className={`rounded px-1.5 py-0.5 text-xs font-medium ${a.program === "Hoopi" ? "bg-secondary/10 text-secondary" : "bg-primary/10 text-primary"}`}
				>
					{a.program}
				</span>
			);
		case "location":
			return <span className="text-text-light">{a.location}</span>;
		case "schedule":
			return (
				<div className="space-y-0.5">
					{a.schedule.map((s) => (
						<div key={`${s.weekday}-${s.startTime}`} className="text-xs text-text-light">
							<span className="font-medium text-gray-800">{weekdayLabel(s.weekday)}</span>{" "}
							{s.startTime}-{s.endTime}
						</div>
					))}
				</div>
			);
		case "enrolledAthleteCount":
			return a.enrolledAthleteCount > 0 ? (
				<span className="inline-block rounded bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
					{a.enrolledAthleteCount}
				</span>
			) : (
				<span className="text-text-light">0</span>
			);
	}
}
