import type { Coach } from "@/api/coaches";
import { fetchCoaches } from "@/api/coaches";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";
import { foldText } from "@/utils/foldText";
import { formatDate } from "@/utils/schoolYear";
import type { AdminListConfig } from "../shared/useAdminList";
import {
	CoachAccountStatusBadge,
	coachAccountStatusLabel,
} from "./components/CoachAccountStatusBadge";

export type CoachSortField = "name" | "birthDate" | "phone" | "email" | "sports" | "hasAccount";

export const COACHES_COLUMNS: AdminListConfig<Coach, CoachSortField>["columns"] = [
	{ key: "name", label: t("admin.coaches.columns.name"), toggleable: false },
	{ key: "sports", card: "subtitle", label: t("admin.coaches.columns.sports") },
	{ key: "birthDate", priority: "low", label: t("admin.coaches.columns.birthDate") },
	{ key: "phone", card: "hidden", label: t("admin.coaches.columns.phone") },
	{ key: "email", priority: "low", label: t("admin.coaches.columns.email") },
	{ key: "hasAccount", card: "badge", label: t("admin.coaches.columns.hasAccount") },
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
		{
			key: "securityManager",
			label: t("admin.coaches.securityManager.label"),
			placeholder: t("admin.coaches.filterSportAll"),
			id: "filter-security-manager",
			options: [
				{ value: "yes", label: t("common.yes") },
				{ value: "no", label: t("common.no") },
			],
		},
	],
	// The short name too: "Carlos Fernandes" is not part of "Carlos Duarte Fernandes".
	matchesSearch: (c, q) =>
		[c.name, c.fullName, c.email].some((text) => text && foldText(text).includes(foldText(q))),
	matchesFilter: (c, key, value) => {
		if (key === "sport") return (c.sports ?? []).includes(value);
		if (key === "securityManager") return c.securityManager === (value === "yes");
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
				return String(
					["NO_ACCOUNT", "INVITED", "PROFILE_PENDING", "ACTIVE", "INACTIVE"].indexOf(
						c.accountStatus,
					),
				);
		}
	},
	exportMapper: (c) => ({
		name: c.name,
		sports: (c.sports ?? []).join(", "),
		birthDate: formatDate(c.birthDate),
		phone: c.phone ?? "",
		email: c.email ?? "",
		hasAccount: coachAccountStatusLabel(c.accountStatus),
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
			return c.kind === "STAFF" ? (
				<span className="text-xs text-text-light">{t("admin.coaches.account.staff")}</span>
			) : (
				<CoachAccountStatusBadge status={c.accountStatus} />
			);
	}
}
