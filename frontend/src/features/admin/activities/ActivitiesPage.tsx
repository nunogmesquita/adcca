import { type ReactNode, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { AdminActivity } from "@/api/activities";
import { fetchSeasons, type Season } from "@/api/seasons";
import { DataTable } from "@/components/table/DataTable";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";
import { EmptyState } from "@/components/ui";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import { ActivityForm } from "./ActivityForm";
import { type ActivitySortField, activitiesConfig, renderActivityCell } from "./activities.config";

export function ActivitiesPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [editingActivity, setEditingActivity] = useState<AdminActivity | null>(null);
	const [showCreateForm, setShowCreateForm] = useState(false);

	const list = useAdminList<AdminActivity, ActivitySortField>(activitiesConfig);

	// Load seasons
	useEffect(() => {
		fetchSeasons().then((data) => {
			setSeasons(data);
			const active = data.find((s) => s.active);
			if (active) list.setSelectedSeason(active.name);
		});
	}, [list.setSelectedSeason]);

	// Handle URL id param for editing
	useEffect(() => {
		if (id && list.items.length > 0) {
			const match = list.items.find((a) => a.id === id);
			if (match) setEditingActivity(match);
		}
	}, [id, list.items]);

	if (showCreateForm || editingActivity) {
		return (
			<ActivityForm
				season={list.selectedSeason}
				activity={editingActivity}
				startEditing={!!editingActivity}
				onSave={() => {
					setShowCreateForm(false);
					const editId = editingActivity?.id;
					setEditingActivity(null);
					list.refresh();
					navigate(editId ? `/admin/atividades/${editId}` : "/admin/atividades");
				}}
				onCancel={() => {
					setShowCreateForm(false);
					const editId = editingActivity?.id;
					setEditingActivity(null);
					navigate(editId ? `/admin/atividades/${editId}` : "/admin/atividades");
				}}
				onDelete={() => {
					setEditingActivity(null);
					list.refresh();
					navigate("/admin/atividades");
				}}
			/>
		);
	}

	const filters = activitiesConfig.filters ?? [];

	let content: ReactNode;
	if (list.loading) {
		content = <EmptyState message={t("common.loading")} className="mt-6" />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.activities.emptyState")} className="mt-6" />;
	} else {
		content = (
			<div className="mt-6">
				<FilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={activitiesConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
				>
					{filters.map((f) => (
						<FilterSelect
							key={f.key}
							label={f.label}
							value={list.filterValues[f.key] ?? ""}
							onChange={(v) => list.setFilterValue(f.key, v)}
							options={list.filterOptions[f.key] ?? f.options ?? []}
							placeholder={f.placeholder}
						/>
					))}
				</FilterBar>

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
					onRowClick={(a) => navigate(`/admin/atividades/${a.id}`)}
					exportTitle={`Atividades - ${list.selectedSeason}`}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel="atividades"
					onBulkDelete={() => {}}
				/>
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
		>
			{content}
		</AdminListPage>
	);
}
