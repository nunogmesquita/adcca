import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
	closeColoniaEdition,
	deleteColoniaEnrollment,
	fetchAdminColoniaEditions,
	openColoniaEdition,
} from "@/api/adminColonias";
import type { ColoniaEdition, ColoniaEnrollmentResponse } from "@/api/colonias";
import { fetchSeasons, type Season } from "@/api/seasons";
import { DataTable } from "@/components/table/DataTable";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";
import { Button, EmptyState } from "@/components/ui";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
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
					onClick={() =>
						navigate(`/admin/colonias/editions/new?season=${selectedSeason}`)
					}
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
				<FilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={config.searchPlaceholder}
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
				<div className="flex items-center justify-between rounded-lg border border-border bg-white px-4 py-3">
					<div className="flex items-center gap-4 text-sm">
						<span className="font-medium text-gray-800">{currentEdition.name}</span>
						<span className="text-text-light">
							{currentEdition.startDate} — {currentEdition.endDate}
						</span>
						<span className="text-text-light">
							{currentEdition.enrollmentCount}/{currentEdition.maxCapacity} vagas
						</span>
						<span
							className={`inline-block h-2 w-2 rounded-full ${currentEdition.isOpen ? "bg-green-500" : "bg-red-400"}`}
							title={currentEdition.isOpen ? "Inscrições abertas" : "Inscrições fechadas"}
						/>
					</div>
					<div className="flex items-center gap-2">
						<button
							type="button"
							onClick={handleToggleOpen}
							className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
								currentEdition.isOpen
									? "border-red-200 text-red-600 hover:bg-red-50"
									: "border-green-200 text-green-600 hover:bg-green-50"
							}`}
						>
							{currentEdition.isOpen ? "Fechar inscrições" : "Abrir inscrições"}
						</button>
						<Button
							variant="outline"
							onClick={() => navigate(`/admin/colonias/editions/${currentEdition.id}/edit`)}
						>
							Editar edição
						</Button>
					</div>
				</div>
			)}

			{content}
		</AdminListPage>
	);
}
