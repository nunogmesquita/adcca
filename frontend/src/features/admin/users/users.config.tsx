import type { AppUser, UserGroup, UserStatus } from "@/api/users";
import { fetchUsers } from "@/api/users";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";
import type { AdminListConfig } from "../shared/useAdminList";

export type UserSortField = "email" | "name" | "type" | "status" | "createdAt";

const GROUPS: UserGroup[] = ["ADMIN", "COACH"];
const STATUSES: UserStatus[] = ["ACTIVE", "PENDING", "DISABLED"];

const groupBadgeVariant: Record<UserGroup, "purple" | "blue"> = { ADMIN: "purple", COACH: "blue" };
const statusBadgeVariant: Record<UserStatus, "green" | "amber" | "gray"> = {
	ACTIVE: "green",
	PENDING: "amber",
	DISABLED: "gray",
};

export function typeLabel(u: AppUser): string {
	if (u.groups.length === 0) return t("admin.users.type.none");
	return u.groups.map((g) => t(`admin.users.type.${g}`)).join(" + ");
}

export function UserTypeBadges({ user }: Readonly<{ user: AppUser }>) {
	if (user.groups.length === 0) return <Badge variant="gray">{t("admin.users.type.none")}</Badge>;
	return (
		<div className="flex flex-wrap gap-1">
			{user.groups.map((g) => (
				<Badge key={g} variant={groupBadgeVariant[g]}>
					{t(`admin.users.type.${g}`)}
				</Badge>
			))}
		</div>
	);
}

export function UserStatusBadge({ status }: Readonly<{ status: UserStatus }>) {
	return <Badge variant={statusBadgeVariant[status]}>{t(`admin.users.status.${status}`)}</Badge>;
}

export const usersConfig: AdminListConfig<AppUser, UserSortField> = {
	fetchFn: () => fetchUsers(),
	columns: [
		{ key: "email", card: "subtitle", label: t("admin.users.columns.email"), toggleable: false },
		{ key: "name", card: "title", label: t("admin.users.columns.name") },
		{ key: "type", card: "hidden", label: t("admin.users.columns.type") },
		{ key: "status", card: "badge", label: t("admin.users.columns.status") },
		{ key: "createdAt", card: "hidden", label: t("admin.users.columns.createdAt") },
	],
	grouping: {
		of: (user) => user.status,
		column: "status",
		groups: [
			{ key: "PENDING", label: t("admin.users.status.PENDING"), tone: "warning" },
			{ key: "ACTIVE", label: t("admin.users.status.ACTIVE"), tone: "success" },
			{
				key: "DISABLED",
				label: t("admin.users.status.DISABLED"),
				tone: "neutral",
				collapsed: true,
			},
		],
	},
	defaultSortField: "email",
	searchPlaceholder: t("admin.users.searchPlaceholder"),
	filters: [
		{
			key: "type",
			label: t("admin.users.filterType"),
			placeholder: t("admin.users.filterTypeAll"),
			id: "filter-user-type",
			options: GROUPS.map((g) => ({ value: g, label: t(`admin.users.type.${g}`) })),
		},
		{
			key: "status",
			label: t("admin.users.filterStatus"),
			placeholder: t("admin.users.filterStatusAll"),
			id: "filter-user-status",
			options: STATUSES.map((s) => ({ value: s, label: t(`admin.users.status.${s}`) })),
			defaultValue: "ACTIVE",
		},
	],
	matchesSearch: (u, q) => u.email.includes(q) || (u.name ?? "").toLowerCase().includes(q),
	matchesFilter: (u, key, value) => {
		if (key === "type") return u.groups.includes(value as UserGroup);
		if (key === "status") return u.status === value;
		return true;
	},
	getSortValue: (u, field) => {
		switch (field) {
			case "email":
				return u.email;
			case "name":
				return u.name ?? "";
			case "type":
				return typeLabel(u);
			case "status":
				return t(`admin.users.status.${u.status}`);
			case "createdAt":
				return u.createdAt ?? "";
		}
	},
	exportMapper: (u) => ({
		email: u.email,
		name: u.name ?? "",
		type: typeLabel(u),
		status: t(`admin.users.status.${u.status}`),
		createdAt: formatDate(u.createdAt),
	}),
};

export function renderUserCell(u: AppUser, field: UserSortField) {
	switch (field) {
		case "email":
			return <span className="font-medium text-on-surface">{u.email}</span>;
		case "name":
			return u.name ?? <span className="text-text-light">—</span>;
		case "type":
			return <UserTypeBadges user={u} />;
		case "status":
			return <UserStatusBadge status={u.status} />;
		case "createdAt":
			return <span className="text-text-light">{formatDate(u.createdAt) || "—"}</span>;
	}
}
