import { type ReactNode, useState } from "react";
import { useNavigate } from "react-router";
import type { ParentListItem } from "@/api/parents";
import { DataTable } from "@/components/table/DataTable";
import { EmptyState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import { CreateParentForm } from "./CreateParentForm";
import { type ParentSortField, parentsConfig, renderParentCell } from "./parents.config";

export function ParentsPage() {
	const navigate = useNavigate();
	const [showCreateForm, setShowCreateForm] = useState(false);

	const list = useAdminList<ParentListItem, ParentSortField>(parentsConfig);

	if (showCreateForm) {
		return (
			<CreateParentForm
				onSave={(created) => {
					setShowCreateForm(false);
					navigate(`/admin/encarregados-educacao/${created.id}`);
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	let content: ReactNode;
	if (list.loading) {
		content = <EmptyState message={t("common.loading")} />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.parents.emptyState")} />;
	} else {
		content = (
			<>
				<AdminFilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={parentsConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
					filters={parentsConfig.filters ?? []}
					filterValues={list.filterValues}
					onFilterChange={list.setFilterValue}
					filterOptions={list.filterOptions}
				/>

				<DataTable
					columns={parentsConfig.columns}
					rows={list.sorted}
					renderCell={renderParentCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(row) => navigate(`/admin/encarregados-educacao/${row.id}`)}
					exportTitle={t("admin.parents.title")}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.parents.countLabel")}
					onBulkDelete={list.handleBulkDelete}
				/>
			</>
		);
	}

	return (
		<AdminListPage
			title={t("admin.parents.title")}
			subtitle={t("admin.parents.subtitle")}
			createLabel={t("admin.parents.createLabel")}
			onCreate={() => setShowCreateForm(true)}
		>
			{content}
		</AdminListPage>
	);
}
