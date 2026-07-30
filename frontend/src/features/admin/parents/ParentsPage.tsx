import { type ReactNode, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ParentListItem } from "@/api/parents";
import { DataTable } from "@/components/table/DataTable";
import { FilterBar } from "@/components/table/FilterBar";
import { EmptyState } from "@/components/ui";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { useAdminList } from "@/features/admin/shared/useAdminList";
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
		content = <EmptyState message="A carregar..." />;
	} else if (list.items.length === 0) {
		content = <EmptyState message="Nenhum encarregado de educação registado." />;
	} else {
		content = (
			<>
				<FilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={parentsConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
				/>

				<DataTable
					columns={parentsConfig.columns}
					rows={list.sorted}
					renderCell={renderParentCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(row) => navigate(`/admin/encarregados-educacao/${row.id}`)}
					exportTitle="Encarregados de Educação"
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel="encarregado"
					onBulkDelete={list.handleBulkDelete}
				/>
			</>
		);
	}

	return (
		<AdminListPage
			title="Encarregados de Educação"
			subtitle="Lista de todos os encarregados de educação"
			createLabel="Novo Encarregado de Educação"
			onCreate={() => setShowCreateForm(true)}
		>
			{content}
		</AdminListPage>
	);
}
