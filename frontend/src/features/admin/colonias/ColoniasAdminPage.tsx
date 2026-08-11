import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
	closeColoniaEdition,
	deleteColoniaEnrollment,
	fetchAdminColoniaEditions,
	openColoniaEdition,
} from "@/api/adminColonias";
import type { ColoniaEdition, ColoniaEnrollmentResponse } from "@/api/colonias";
import { fetchSeasons, type Season } from "@/api/seasons";
import { DataTable } from "@/components/table/DataTable";
import { Button, EmptyState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { EditionInfoBar } from "@/features/admin/shared/EditionInfoBar";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import {
	type ColoniaEnrollmentSortField,
	createColoniasEnrollmentsConfig,
	renderColoniaEnrollmentCell,
} from "./coloniasEnrollments.config";

export function ColoniasAdminPage() {
	const navigate = useNavigate();
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [selectedSeason, setSelectedSeason] = useState("");
	const [editions, setEditions] = useState<ColoniaEdition[]>([]);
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
		fetchAdminColoniaEditions(selectedSeason)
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

	const list = useAdminList<ColoniaEnrollmentResponse, ColoniaEnrollmentSortField>(config);

	// Refresh enrollments when edition changes
	// biome-ignore lint/correctness/useExhaustiveDependencies: intentional refresh on edition change
	useEffect(() => {
		list.refresh();
	}, [currentEdition?.id]);

	const handleToggleOpen = useCallback(async () => {
		if (!currentEdition) return;
		try {
			const updated = currentEdition.isOpen
				? await closeColoniaEdition(currentEdition.id)
				: await openColoniaEdition(currentEdition.id);
			setEditions((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
		} catch {
			// Error handled by authFetch
		}
	}, [currentEdition]);

	const handleBulkDelete = useCallback(
		async (ids: Set<string>) => {
			await Promise.all([...ids].map((id) => deleteColoniaEnrollment(id)));
			list.setItems((prev) => prev.filter((item) => !ids.has(item.id)));
		},
		[list],
	);

	const filters = config.filters ?? [];

	let content: ReactNode;
	if (loadingEditions || list.loading) {
		content = <EmptyState message={t("common.loading")} className="mt-6" />;
	} else if (!currentEdition) {
		content = (
			<div className="mt-6 rounded-xl border border-border bg-white p-8 text-center">
				<p className="text-sm text-text-light">
					Não existe nenhuma edição de Colónias para esta época.
				</p>
				<Button
					className="mt-4"
					onClick={() => navigate(`/admin/colonias/editions/new?season=${selectedSeason}`)}
				>
					+ Criar Edição
				</Button>
			</div>
		);
	} else if (list.items.length === 0 && !list.hasActiveFilters) {
		content = <EmptyState message="Ainda não existem inscrições nesta edição." className="mt-6" />;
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
				/>

				{list.hasActiveFilters && (
					<p className="mb-2 text-xs text-text-light">
						{list.filtered.length} de {list.items.length} inscrições
					</p>
				)}

				<DataTable
					columns={config.columns}
					rows={list.sorted}
					renderCell={renderColoniaEnrollmentCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(e) => navigate(`/admin/colonias/${e.id}`)}
					exportTitle={`Colónias - ${currentEdition.name} - ${selectedSeason}`}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel="inscrições"
					onBulkDelete={handleBulkDelete}
				/>
			</div>
		);
	}

	return (
		<AdminListPage
			title="Colónias"
			subtitle="Gestão de inscrições nas colónias de férias"
			createLabel={currentEdition ? "Nova Inscrição" : undefined}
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
							? `${currentEdition.enrollmentCount}/${currentEdition.maxCapacity} vagas`
							: `${currentEdition.enrollmentCount} inscrições`
					}
					isOpen={currentEdition.isOpen}
					openLabel="Inscrições abertas"
					closedLabel="Inscrições fechadas"
					toggleLabel={currentEdition.isOpen ? "Fechar inscrições" : "Abrir inscrições"}
					editLabel="Editar edição"
					onToggleOpen={handleToggleOpen}
					onEdit={() => navigate(`/admin/colonias/editions/${currentEdition.id}/edit`)}
				/>
			)}

			{content}
		</AdminListPage>
	);
}
