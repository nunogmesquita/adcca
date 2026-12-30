import { useState } from "react";
import type { AppUser } from "@/api/users";
import { useAuth } from "@/auth/AuthContext";
import { Dialog } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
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

	return (
		<AdminListPage
			title={t("admin.users.title")}
			subtitle={t("admin.users.subtitle")}
			createLabel={t("admin.users.inviteLabel")}
			onCreate={() => setShowInvite(true)}
		>
			<AdminListState list={list} emptyMessage={t("admin.users.emptyState")}>
				<AdminFilterBar list={list} />

				<AdminListTable
					list={list}
					renderCell={renderUserCell}
					onRowClick={(u) => setSelectedEmail(u.email)}
					exportTitle={t("admin.users.title")}
					entityLabel={t("admin.users.countLabel")}
				/>
			</AdminListState>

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
