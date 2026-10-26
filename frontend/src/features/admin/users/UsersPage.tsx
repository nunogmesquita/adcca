import { type ReactNode, useState } from "react";
import type { AppUser } from "@/api/users";
import { useAuth } from "@/auth/AuthContext";
import { DataTable } from "@/components/table/DataTable";
import { Dialog, EmptyState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import { AdminInviteForm } from "./AdminInviteForm";
import { UserDialog } from "./UserDialog";
import { renderUserCell, type UserSortField, usersConfig } from "./users.config";

export function UsersPage() {
	const { user: currentUser } = useAuth();
	const [selectedEmail, setSelectedEmail] = useState<string | null>(null);
	const [showInvite, setShowInvite] = useState(false);

	const list = useAdminList<AppUser, UserSortField>(usersConfig);
	const selected = list.items.find((u) => u.email === selectedEmail) ?? null;
	const activeAdmins = list.items.filter(
		(u) => u.groups.includes("ADMIN") && u.status !== "DISABLED",
	);

	function replaceUser(updated: AppUser) {
		list.setItems((items) => {
			const exists = items.some((u) => u.id === updated.id);
			return exists ? items.map((u) => (u.id === updated.id ? updated : u)) : [...items, updated];
		});
	}

	let content: ReactNode;
	if (list.loading) {
		content = <EmptyState message={t("common.loading")} />;
	} else if (list.error) {
		content = <EmptyState message={list.error} variant="card" />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.users.emptyState")} />;
	} else {
		content = (
			<>
				<AdminFilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={usersConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
					filters={usersConfig.filters ?? []}
					filterValues={list.filterValues}
					onFilterChange={list.setFilterValue}
					filterOptions={list.filterOptions}
					resultCount={list.filtered.length}
				/>

				<p className="mb-2 text-xs text-text-light">
					{list.filtered.length} de {list.items.length} {t("admin.users.countLabel")}
				</p>

				<DataTable
					columns={usersConfig.columns}
					rows={list.sorted}
					renderCell={renderUserCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(u) => setSelectedEmail(u.email)}
					exportTitle={t("admin.users.title")}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.users.countLabel")}
				/>
			</>
		);
	}

	return (
		<AdminListPage
			title={t("admin.users.title")}
			subtitle={t("admin.users.subtitle")}
			createLabel={t("admin.users.inviteLabel")}
			onCreate={() => setShowInvite(true)}
		>
			{content}

			{showInvite && (
				<Dialog
					open
					onClose={() => setShowInvite(false)}
					title={t("admin.users.invite.title")}
					description={t("admin.users.invite.subtitle")}
				>
					<AdminInviteForm onInvited={replaceUser} />
				</Dialog>
			)}

			{selected && (
				<UserDialog
					user={selected}
					currentEmail={currentUser?.email}
					isLastActiveAdmin={activeAdmins.length === 1 && activeAdmins[0]?.id === selected.id}
					onClose={() => setSelectedEmail(null)}
					onUpdated={replaceUser}
				/>
			)}
		</AdminListPage>
	);
}
