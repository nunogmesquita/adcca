import { type ReactNode, useState } from "react";
import { useNavigate } from "react-router";
import type { Coach } from "@/api/coaches";
import { DataTable } from "@/components/table/DataTable";
import { EmptyState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import { CreateCoachForm } from "./CreateCoachForm";
import { type CoachSortField, coachesConfig, renderCoachCell } from "./coaches.config";

export function CoachesPage() {
	const navigate = useNavigate();
	const [showCreateForm, setShowCreateForm] = useState(false);

	const list = useAdminList<Coach, CoachSortField>(coachesConfig);

	if (showCreateForm) {
		return (
			<CreateCoachForm
				onSave={(id) => {
					setShowCreateForm(false);
					navigate(`/admin/equipa-tecnica/${id}`);
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	let content: ReactNode;
	if (list.loading) {
		content = <EmptyState message={t("common.loading")} />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.coaches.emptyState")} />;
	} else {
		content = (
			<>
				<AdminFilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={coachesConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
					filters={coachesConfig.filters ?? []}
					filterValues={list.filterValues}
					onFilterChange={list.setFilterValue}
					filterOptions={list.filterOptions}
				/>

				{list.hasActiveFilters && (
					<p className="mb-2 text-xs text-text-light">
						{list.filtered.length} de {list.items.length} {t("admin.coaches.countLabel")}
					</p>
				)}

				<DataTable
					columns={coachesConfig.columns}
					rows={list.sorted}
					renderCell={renderCoachCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(c) => navigate(`/admin/equipa-tecnica/${c.id}`)}
					exportTitle={t("admin.coaches.title")}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.coaches.countLabel")}
					onBulkDelete={list.handleBulkDelete}
				/>
			</>
		);
	}

	return (
		<AdminListPage
			title={t("admin.coaches.title")}
			subtitle={t("admin.coaches.subtitle")}
			createLabel={t("admin.coaches.createLabel")}
			onCreate={() => setShowCreateForm(true)}
		>
			{content}
		</AdminListPage>
	);
}
