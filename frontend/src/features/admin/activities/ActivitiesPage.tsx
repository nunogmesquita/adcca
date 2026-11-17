import { type ReactNode, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { type AdminActivity, deleteActivity } from "@/api/activities";
import { DataTable } from "@/components/table/DataTable";
import { EmptyState, LoadingState } from "@/components/ui";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { NoActiveSeasonState } from "@/features/admin/shared/NoActiveSeason";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useRememberedSeasonSelection } from "@/features/admin/shared/useRememberedSeasonSelection";
import { t } from "@/i18n";
import { type ActivitySortField, activitiesConfig, renderActivityCell } from "./activities.config";
import { activitiesUrl } from "./activitiesUrl";
import { CreateActivityForm } from "./CreateActivityForm";

export function ActivitiesPage() {
	const navigate = useNavigate();
	const panelBase = usePanelBase();
	const readOnly = useReadOnly();
	const [showCreateForm, setShowCreateForm] = useState(false);

	const list = useAdminList<AdminActivity, ActivitySortField>(activitiesConfig);
	// Kept in the address and for this tab, so coming back from an activity finds it.
	const season = useRememberedSeasonSelection("atividades");
	const seasons = season.seasons;
	useEffect(() => {
		if (season.selectedSeason) list.setSelectedSeason(season.selectedSeason);
	}, [season.selectedSeason, list.setSelectedSeason]);

	const bulk = useBulkDelete({
		remove: async (id) => {
			const result = await deleteActivity(id);
			if (!result.deleted) throw new Error(result.message);
		},
		labelOf: (id) => {
			const item = list.items.find((i) => i.id === id);
			return item ? `${item.sport} — ${item.level}` : id;
		},
		refresh: list.refresh,
	});

	if (showCreateForm) {
		return (
			<CreateActivityForm
				season={list.selectedSeason}
				onSave={() => {
					setShowCreateForm(false);
					list.refresh();
					navigate(activitiesUrl(panelBase, list.selectedSeason));
				}}
				onCancel={() => {
					setShowCreateForm(false);
					navigate(activitiesUrl(panelBase, list.selectedSeason));
				}}
			/>
		);
	}

	const filters = activitiesConfig.filters ?? [];

	let content: ReactNode;
	if (season.loadFailed) {
		content = <EmptyState message={t("common.loadError")} variant="card" className="mt-6" />;
	} else if (list.noActiveSeason) {
		content = <NoActiveSeasonState className="mt-6" />;
	} else if (list.loading) {
		content = <LoadingState className="mt-6" />;
	} else if (list.error) {
		content = <EmptyState message={list.error} variant="card" className="mt-6" />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.activities.emptyState")} className="mt-6" />;
	} else {
		content = (
			<div className="mt-6">
				<AdminFilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={activitiesConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
					filters={filters}
					filterValues={list.filterValues}
					onFilterChange={list.setFilterValue}
					filterOptions={list.filterOptions}
					resultCount={list.filtered.length}
				/>

				<DataTable
					columns={activitiesConfig.columns}
					rows={list.sorted}
					renderCell={renderActivityCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(a) => navigate(`${panelBase}/atividades/${a.id}`)}
					exportTitle={`Atividades - ${list.selectedSeason}`}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.activities.entityLabel")}
					totalCount={list.items.length}
					readOnly={readOnly}
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
			</div>
		);
	}

	return (
		<AdminListPage
			title={t("admin.activities.title")}
			subtitle={t("admin.activities.subtitle")}
			createLabel={t("admin.activities.createLabel")}
			onCreate={() => setShowCreateForm(true)}
			seasonSelector={
				<SeasonSelector
					seasons={seasons}
					selected={list.selectedSeason}
					onSelect={season.setSelectedSeason}
				/>
			}
			readOnly={readOnly}
		>
			{content}
		</AdminListPage>
	);
}
