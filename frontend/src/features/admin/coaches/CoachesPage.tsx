import { type ReactNode, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Coach } from "@/api/coaches";
import { DataTable } from "@/components/table/DataTable";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";
import { EmptyState } from "@/components/ui";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { useAdminList } from "@/features/admin/shared/useAdminList";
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
		content = <EmptyState message="A carregar..." />;
	} else if (list.items.length === 0) {
		content = <EmptyState message="Nenhum treinador registado." />;
	} else {
		content = (
			<>
				<FilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={coachesConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
				>
					<FilterSelect
						label="Modalidade"
						value={list.filterValues.speciality ?? ""}
						onChange={(v) => list.setFilterValue("speciality", v)}
						options={list.filterOptions.speciality ?? []}
						placeholder="Todas"
						id="filter-speciality"
					/>
				</FilterBar>

				{list.hasActiveFilters && (
					<p className="mb-2 text-xs text-text-light">
						{list.filtered.length} de {list.items.length} treinadores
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
					exportTitle="Equipa Técnica"
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel="treinadores"
					onBulkDelete={list.handleBulkDelete}
				/>
			</>
		);
	}

	return (
		<AdminListPage
			title="Equipa Técnica"
			subtitle="Lista de todos os treinadores registados"
			createLabel="Novo treinador"
			onCreate={() => setShowCreateForm(true)}
		>
			{content}
		</AdminListPage>
	);
}
