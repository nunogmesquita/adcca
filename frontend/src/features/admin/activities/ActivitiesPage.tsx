import { type ReactNode, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { type AdminActivity, deleteActivity } from "@/api/activities";
import { fetchSeasons, type Season } from "@/api/seasons";
import { DataTable } from "@/components/table/DataTable";
import { EmptyState } from "@/components/ui";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { NoActiveSeasonState } from "@/features/admin/shared/NoActiveSeason";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { t } from "@/i18n";
import { type ActivitySortField, activitiesConfig, renderActivityCell } from "./activities.config";
import { CreateActivityForm } from "./CreateActivityForm";

export function ActivitiesPage() {
	const navigate = useNavigate();
	const panelBase = usePanelBase();
	const readOnly = useReadOnly();
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [seasonError, setSeasonError] = useState<string | null>(null);
	const [showCreateForm, setShowCreateForm] = useState(false);

	const list = useAdminList<AdminActivity, ActivitySortField>(activitiesConfig);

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

	// Load seasons
	useEffect(() => {
		fetchSeasons()
			.then((data) => {
				setSeasons(data);
				const active = data.find((s) => s.active);
				if (active) list.setSelectedSeason(active.name);
			})
			.catch(() => setSeasonError(t("common.loadError")));
	}, [list.setSelectedSeason]);

	if (showCreateForm) {
		return (
			<CreateActivityForm
				season={list.selectedSeason}
				onSave={() => {
					setShowCreateForm(false);
					list.refresh();
					navigate(`${panelBase}/atividades`);
				}}
				onCancel={() => {
					setShowCreateForm(false);
					navigate(`${panelBase}/atividades`);
				}}
			/>
		);
	}

	const filters = activitiesConfig.filters ?? [];

	let content: ReactNode;
	if (seasonError) {
		content = <EmptyState message={seasonError} variant="card" className="mt-6" />;
	} else if (list.noActiveSeason) {
		content = <NoActiveSeasonState className="mt-6" />;
	} else if (list.loading) {
		content = <EmptyState message={t("common.loading")} className="mt-6" />;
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

				{list.hasActiveFilters && (
					<p className="mb-2 text-xs text-text-light">
						{t("admin.activities.countFiltered", {
							filtered: String(list.filtered.length),
							total: String(list.items.length),
						})}
					</p>
				)}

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
					onSelect={list.setSelectedSeason}
				/>
			}
			readOnly={readOnly}
		>
			{content}
		</AdminListPage>
	);
}
