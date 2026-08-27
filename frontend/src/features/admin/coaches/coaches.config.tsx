import type { Coach } from "@/api/coaches";
import { fetchCoaches } from "@/api/coaches";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";
import type { AdminListConfig } from "../shared/useAdminList";

export type CoachSortField = "name" | "birthDate" | "phone" | "email" | "sports" | "hasAccount";

export const COACHES_COLUMNS: AdminListConfig<Coach, CoachSortField>["columns"] = [
	{ key: "name", label: t("admin.coaches.columns.name"), toggleable: false },
	{ key: "sports", label: t("admin.coaches.columns.sports") },
	{ key: "birthDate", label: t("admin.coaches.columns.birthDate") },
	{ key: "phone", label: t("admin.coaches.columns.phone") },
	{ key: "email", label: t("admin.coaches.columns.email") },
	{ key: "hasAccount", label: t("admin.coaches.columns.hasAccount") },
];

export const coachesConfig: AdminListConfig<Coach, CoachSortField> = {
	fetchFn: () => fetchCoaches(),
	columns: COACHES_COLUMNS,
	defaultSortField: "name",
	searchPlaceholder: t("admin.coaches.searchPlaceholder"),
	filters: [
		{
			key: "sport",
			label: t("admin.coaches.filterSport"),
			placeholder: t("admin.coaches.filterSportAll"),
			id: "filter-sport",
			getOptions: (items) => {
				const s = new Set<string>();
				for (const c of items as Coach[]) for (const sp of c.sports ?? []) s.add(sp);
				return [...s].sort((a, b) => a.localeCompare(b, "pt")).map((v) => ({ value: v, label: v }));
			},
		},
	],
	matchesSearch: (c, q) =>
		c.name.toLowerCase().includes(q) || (c.email ?? "").toLowerCase().includes(q),
	matchesFilter: (c, key, value) => {
		if (key === "sport") return (c.sports ?? []).includes(value);
		return true;
	},
	getSortValue: (c, field) => {
		switch (field) {
			case "name":
				return c.name;
			case "birthDate":
				return c.birthDate ?? "";
			case "phone":
				return c.phone ?? "";
			case "email":
				return c.email ?? "";
			case "sports":
				return (c.sports ?? []).join(", ");
			case "hasAccount":
				return c.hasAccount ? "1" : "0";
		}
	},
	exportMapper: (c) => ({
		name: c.name,
		sports: (c.sports ?? []).join(", "),
		birthDate: formatDate(c.birthDate),
		phone: c.phone ?? "",
		email: c.email ?? "",
		hasAccount: c.hasAccount ? t("common.yes") : t("common.no"),
	}),
};

export function renderCoachCell(c: Coach, field: CoachSortField) {
	switch (field) {
		case "name":
			return <span className="font-medium text-on-surface">{c.name}</span>;
		case "birthDate":
			return c.birthDate ? (
				<span className="text-text-light">{formatDate(c.birthDate)}</span>
			) : (
				<span className="text-text-light">—</span>
			);
		case "phone":
			return c.phone ?? <span className="text-text-light">—</span>;
		case "email":
			return c.email ? (
				<span className="text-text-light">{c.email}</span>
			) : (
				<span className="text-text-light">—</span>
			);
		case "sports":
			return (c.sports ?? []).length > 0 ? (
				<div className="flex flex-wrap gap-1">
					{(c.sports ?? []).map((s) => (
						<Badge key={s}>{s}</Badge>
					))}
				</div>
			) : (
				<span className="text-text-light">—</span>
			);
		case "hasAccount":
			return c.hasAccount ? (
				<span className="inline-flex items-center gap-1 rounded-full bg-status-success-bg px-2 py-0.5 text-xs font-medium text-status-success-text">
					<span className="h-1.5 w-1.5 rounded-full bg-status-success-bg0" />{" "}
					{t("admin.coaches.sections.accountActive")}
				</span>
			) : (
				<span className="text-xs text-text-light">—</span>
			);
	}
}
