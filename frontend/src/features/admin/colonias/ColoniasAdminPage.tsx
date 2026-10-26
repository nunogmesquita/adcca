import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
	closeColoniasEdition,
	deleteColoniasEnrollment,
	fetchAdminColoniasEditions,
	openColoniasEdition,
} from "@/api/adminColonias";
import type { ColoniasEdition, ColoniasEnrollmentResponse } from "@/api/colonias";
import { fetchSeasons, type Season } from "@/api/seasons";
import { DataTable } from "@/components/table/DataTable";
import { Button, EmptyState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { EditionInfoBar } from "@/features/admin/shared/EditionInfoBar";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { t } from "@/i18n";
import {
	type ColoniasEnrollmentSortField,
	createColoniasEnrollmentsConfig,
	renderColoniasEnrollmentCell,
} from "./coloniasEnrollments.config";

export function ColoniasAdminPage() {
	const navigate = useNavigate();
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [selectedSeason, setSelectedSeason] = useState("");
	const [editions, setEditions] = useState<ColoniasEdition[]>([]);
	const [loadingEditions, setLoadingEditions] = useState(false);

	// Load seasons
	useEffect(() => {
		fetchSeasons().then((data) => {
			setSeasons(data);
			const active = data.find((s) => s.active);
			if (active) setSelectedSeason(active.name);
		});
	}, []);

	// Load editions for selected season
	useEffect(() => {
		if (!selectedSeason) return;
		setLoadingEditions(true);
		fetchAdminColoniasEditions(selectedSeason)
			.then(setEditions)
			.catch(() => setEditions([]))
			.finally(() => setLoadingEditions(false));
	}, [selectedSeason]);

	// Use first edition for the selected season (single edition per season)
	const currentEdition = useMemo(() => editions[0] ?? null, [editions]);

	// Config for enrollment list
	const config = useMemo(
		() => createColoniasEnrollmentsConfig(currentEdition?.id ?? null),
		[currentEdition?.id],
	);

	const list = useAdminList<ColoniasEnrollmentResponse, ColoniasEnrollmentSortField>(config);

	// Refresh enrollments when edition changes
	// biome-ignore lint/correctness/useExhaustiveDependencies: intentional refresh on edition change
	useEffect(() => {
		list.refresh();
	}, [currentEdition?.id]);

	const handleToggleOpen = useCallback(async () => {
		if (!currentEdition) return;
		try {
			const updated = currentEdition.isOpen
				? await closeColoniasEdition(currentEdition.id)
				: await openColoniasEdition(currentEdition.id);
			setEditions((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
		} catch {
			// Error handled by authFetch
		}
	}, [currentEdition]);

	const bulk = useBulkDelete({
		remove: deleteColoniasEnrollment,
		labelOf: (id) => list.items.find((item) => item.id === id)?.childName ?? id,
		refresh: list.refresh,
	});

	const filters = config.filters ?? [];

	let content: ReactNode;
	if (loadingEditions || list.loading) {
		content = <EmptyState message={t("common.loading")} className="mt-6" />;
	} else if (list.error) {
		content = <EmptyState message={list.error} variant="card" className="mt-6" />;
	} else if (!currentEdition) {
		content = (
			<div className="mt-6 rounded-xl border border-border bg-surface p-8 text-center">
				<p className="text-sm text-text-light">{t("admin.colonias.noEdition")}</p>
				<Button
					className="mt-4"
					onClick={() => navigate(`/admin/colonias/editions/new?season=${selectedSeason}`)}
				>
					+ {t("admin.colonias.createEdition")}
				</Button>
			</div>
		);
	} else if (list.items.length === 0 && !list.hasActiveFilters) {
		content = <EmptyState message={t("admin.colonias.emptyState")} className="mt-6" />;
	} else {
		content = (
			<div className="mt-4">
				<AdminFilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={config.searchPlaceholder}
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
						{t("admin.colonias.countFiltered", {
							filtered: String(list.filtered.length),
							total: String(list.items.length),
						})}
					</p>
				)}

				<DataTable
					columns={config.columns}
					rows={list.sorted}
					renderCell={renderColoniasEnrollmentCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(e) => navigate(`/admin/colonias/${e.id}`)}
					exportTitle={`${t("admin.colonias.title")} - ${currentEdition.name} - ${selectedSeason}`}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.colonias.entityLabel")}
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
			</div>
		);
	}

	return (
		<AdminListPage
			title={t("admin.colonias.title")}
			subtitle={t("admin.colonias.subtitle")}
			createLabel={currentEdition ? t("admin.colonias.createLabel") : undefined}
			onCreate={
				currentEdition
					? () => navigate(`/admin/colonias/new?edition=${currentEdition.id}`)
					: undefined
			}
			seasonSelector={
				<SeasonSelector seasons={seasons} selected={selectedSeason} onSelect={setSelectedSeason} />
			}
		>
			{/* Edition info bar */}
			{currentEdition && (
				<EditionInfoBar
					name={currentEdition.name}
					startDate={currentEdition.startDate}
					endDate={currentEdition.endDate}
					capacityLabel={
						currentEdition.maxCapacity
							? t("admin.colonias.spotsLabel", {
									count: String(currentEdition.enrollmentCount),
									max: String(currentEdition.maxCapacity),
								})
							: t("admin.colonias.enrollmentsLabel", {
									count: String(currentEdition.enrollmentCount),
								})
					}
					isOpen={currentEdition.isOpen}
					openLabel={t("admin.colonias.openLabel")}
					closedLabel={t("admin.colonias.closedLabel")}
					toggleLabel={
						currentEdition.isOpen ? t("admin.colonias.closeAction") : t("admin.colonias.openAction")
					}
					editLabel={t("admin.colonias.editEdition")}
					onToggleOpen={handleToggleOpen}
					onEdit={() => navigate(`/admin/colonias/editions/${currentEdition.id}/edit`)}
				/>
			)}

			{content}
		</AdminListPage>
	);
}
