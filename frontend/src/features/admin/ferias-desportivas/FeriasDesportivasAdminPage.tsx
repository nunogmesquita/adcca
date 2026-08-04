import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
	closeFeriasEdition,
	deleteFeriasEnrollment,
	fetchAdminFeriasEditions,
	openFeriasEdition,
} from "@/api/adminFeriasDesportivas";
import type {
	FeriasDesportivasEdition,
	FeriasDesportivasEnrollmentResponse,
} from "@/api/feriasDesportivas";
import {
	FERIAS_TYPE_LABELS,
	FERIAS_TYPES,
	type FeriasDesportivasType,
} from "@/api/feriasDesportivas";
import { fetchSeasons, type Season } from "@/api/seasons";
import { DataTable } from "@/components/table/DataTable";
import { FilterBar, FilterSelect } from "@/components/table/FilterBar";
import { Button, EmptyState } from "@/components/ui";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { SeasonSelector } from "@/features/admin/shared/SeasonSelector";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import {
	createFeriasEnrollmentsConfig,
	type FeriasEnrollmentSortField,
	renderFeriasEnrollmentCell,
} from "./feriasEnrollments.config";

export function FeriasDesportivasAdminPage() {
	const navigate = useNavigate();
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [selectedSeason, setSelectedSeason] = useState("");
	const [activeTab, setActiveTab] = useState<FeriasDesportivasType>("SEPTEMBER");
	const [editions, setEditions] = useState<FeriasDesportivasEdition[]>([]);
	const [loadingEditions, setLoadingEditions] = useState(false);

	// Load seasons
	useEffect(() => {
		fetchSeasons().then((data) => {
			setSeasons(data);
			const active = data.find((s) => s.active);
			if (active) setSelectedSeason(active.name);
		});
	}, []);

	// Load all editions for the selected season
	useEffect(() => {
		if (!selectedSeason) return;
		setLoadingEditions(true);
		fetchAdminFeriasEditions(selectedSeason)
			.then(setEditions)
			.catch(() => setEditions([]))
			.finally(() => setLoadingEditions(false));
	}, [selectedSeason]);

	// Find edition for the active tab
	const currentEdition = useMemo(
		() => editions.find((e) => e.type === activeTab) ?? null,
		[editions, activeTab],
	);

	// Create config for the enrollment list based on current edition
	const config = useMemo(
		() => createFeriasEnrollmentsConfig(currentEdition?.id ?? null),
		[currentEdition?.id],
	);

	const list = useAdminList<FeriasDesportivasEnrollmentResponse, FeriasEnrollmentSortField>(config);

	// Refresh enrollments when edition changes
	// biome-ignore lint/correctness/useExhaustiveDependencies: intentionally trigger refresh only on edition change
	useEffect(() => {
		list.refresh();
	}, [currentEdition?.id]);

	const handleToggleOpen = useCallback(async () => {
		if (!currentEdition) return;
		try {
			const updated = currentEdition.isOpen
				? await closeFeriasEdition(currentEdition.id)
				: await openFeriasEdition(currentEdition.id);
			setEditions((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
		} catch {
			// Error handled by authFetch
		}
	}, [currentEdition]);

	const handleBulkDelete = useCallback(
		async (ids: Set<string>) => {
			await Promise.all([...ids].map((id) => deleteFeriasEnrollment(id)));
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
					{t("admin.feriasDesportivas.noEdition", { type: FERIAS_TYPE_LABELS[activeTab] })}
				</p>
				<Button
					className="mt-4"
					onClick={() =>
						navigate(
							`/admin/ferias-desportivas/editions/new?type=${activeTab}&season=${selectedSeason}`,
						)
					}
				>
					+ {t("admin.feriasDesportivas.createEdition")}
				</Button>
			</div>
		);
	} else if (list.items.length === 0 && !list.hasActiveFilters) {
		content = <EmptyState message={t("admin.feriasDesportivas.emptyState")} className="mt-6" />;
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
						{t("admin.feriasDesportivas.countFiltered", {
							filtered: String(list.filtered.length),
							total: String(list.items.length),
						})}
					</p>
				)}

				<DataTable
					columns={config.columns}
					rows={list.sorted}
					renderCell={renderFeriasEnrollmentCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(e) => navigate(`/admin/ferias-desportivas/${e.id}`)}
					exportTitle={`${t("admin.feriasDesportivas.title")} - ${FERIAS_TYPE_LABELS[activeTab]} - ${selectedSeason}`}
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
			title={t("admin.feriasDesportivas.title")}
			subtitle={t("admin.feriasDesportivas.subtitle")}
			createLabel={currentEdition ? t("admin.feriasDesportivas.createLabel") : undefined}
			onCreate={
				currentEdition
					? () => navigate(`/admin/ferias-desportivas/new?edition=${currentEdition.id}`)
					: undefined
			}
			seasonSelector={
				<SeasonSelector seasons={seasons} selected={selectedSeason} onSelect={setSelectedSeason} />
			}
		>
			{/* Tab bar */}
			<div className="flex items-center gap-1 border-b border-border">
				{FERIAS_TYPES.map((type) => {
					const edition = editions.find((e) => e.type === type);
					const isActive = activeTab === type;
					return (
						<button
							key={type}
							type="button"
							onClick={() => setActiveTab(type)}
							className={`relative cursor-pointer px-4 py-2.5 text-sm font-medium transition ${
								isActive ? "text-primary" : "text-text-light hover:text-gray-800"
							}`}
						>
							{FERIAS_TYPE_LABELS[type]}
							{edition && (
								<span
									className={`ml-1.5 inline-block h-2 w-2 rounded-full ${
										edition.isOpen ? "bg-green-500" : "bg-red-400"
									}`}
									title={
										edition.isOpen
											? t("admin.feriasDesportivas.editionOpen")
											: t("admin.feriasDesportivas.editionClosed")
									}
								/>
							)}
							{isActive && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
						</button>
					);
				})}
			</div>

			{/* Edition info bar */}
			{currentEdition && (
				<div className="mt-4 flex items-center justify-between rounded-lg border border-border bg-white px-4 py-3">
					<div className="flex items-center gap-4 text-sm">
						<span className="font-medium text-gray-800">{currentEdition.name}</span>
						<span className="text-text-light">
							{currentEdition.startDate} — {currentEdition.endDate}
						</span>
						{currentEdition.maxCapacity && (
							<span className="text-text-light">
								{t("admin.feriasDesportivas.spots", {
									count: String(currentEdition.enrollmentCount),
									max: String(currentEdition.maxCapacity),
								})}
							</span>
						)}
					</div>
					<div className="flex items-center gap-2">
						<span
							className={`rounded-full px-2 py-0.5 text-xs font-medium ${
								currentEdition.isOpen ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
							}`}
						>
							{currentEdition.isOpen
								? t("admin.feriasDesportivas.editionOpen")
								: t("admin.feriasDesportivas.editionClosed")}
						</span>
						<Button variant="outline" size="sm" onClick={handleToggleOpen}>
							{currentEdition.isOpen
								? t("admin.feriasDesportivas.closeEdition")
								: t("admin.feriasDesportivas.openEdition")}
						</Button>
						<Button
							variant="outline"
							size="sm"
							onClick={() =>
								navigate(`/admin/ferias-desportivas/editions/${currentEdition.id}/edit`)
							}
						>
							{t("admin.feriasDesportivas.editEdition")}
						</Button>
					</div>
				</div>
			)}

			{content}
		</AdminListPage>
	);
}
