import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
	closeFeriasEdition,
	deleteFeriasEdition,
	deleteFeriasEnrollment,
	fetchAdminFeriasEditions,
	openFeriasEdition,
} from "@/api/adminFeriasDesportivas";
import {
	FERIAS_TYPE_LABELS,
	FERIAS_TYPES,
	type FeriasDesportivasEdition,
	type FeriasDesportivasEnrollmentResponse,
	type FeriasDesportivasType,
} from "@/api/feriasDesportivas";
import { DataTable } from "@/components/table/DataTable";
import {
	Button,
	ConfirmDialog,
	EmptyState,
	ICONS,
	Icon,
	LoadingState,
	type MenuAction,
} from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { CampRefundsPanel } from "@/features/admin/shared/CampRefundsPanel";
import { EditionInfoBar } from "@/features/admin/shared/EditionInfoBar";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useRememberedSeasonSelection } from "@/hooks/useRememberedSeasonSelection";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { AttendanceExportDialog } from "./AttendanceExportDialog";
import { FeriasWaitlistPanel } from "./FeriasWaitlistPanel";
import {
	createFeriasEnrollmentsConfig,
	type FeriasEnrollmentSortField,
	renderFeriasEnrollmentCell,
} from "./feriasEnrollments.config";

/**
 * The tab to open on: the open edition (the earliest, if several), else the next one to start,
 * else the first that exists.
 */
export function defaultTab(
	editions: FeriasDesportivasEdition[],
	today: string = todayIso(),
): FeriasDesportivasType {
	const byStart = [...editions].sort((a, b) => a.startDate.localeCompare(b.startDate));
	const pick =
		byStart.find((e) => e.isOpen) ??
		byStart.find((e) => e.startDate >= today) ??
		FERIAS_TYPES.map((type) => editions.find((e) => e.type === type)).find(Boolean);
	return (pick?.type as FeriasDesportivasType | undefined) ?? "SEPTEMBER";
}

export function FeriasDesportivasAdminPage() {
	const navigate = useNavigate();
	const { seasons, selectedSeason, setSelectedSeason } = useRememberedSeasonSelection("ferias");
	const [activeTab, setActiveTab] = useState<FeriasDesportivasType>("SEPTEMBER");
	const [editions, setEditions] = useState<FeriasDesportivasEdition[]>([]);
	const [loadingEditions, setLoadingEditions] = useState(false);
	const [showAttendanceExport, setShowAttendanceExport] = useState(false);
	const [deletingEdition, setDeletingEdition] = useState(false);

	// Load all editions for the selected season
	useEffect(() => {
		if (!selectedSeason) return;
		setLoadingEditions(true);
		fetchAdminFeriasEditions(selectedSeason)
			.then((loaded) => {
				setEditions(loaded);
				setActiveTab(defaultTab(loaded));
			})
			.catch(reportRequestFailure)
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
		} catch (err) {
			reportRequestFailure(err);
		}
	}, [currentEdition]);

	const bulk = useBulkDelete({
		remove: deleteFeriasEnrollment,
		labelOf: (id) => list.items.find((item) => item.id === id)?.childName ?? id,
		refresh: list.refresh,
	});

	const filters = config.filters ?? [];

	let content: ReactNode;
	if (loadingEditions || list.loading) {
		content = <LoadingState className="mt-6" />;
	} else if (list.error) {
		content = <EmptyState message={list.error} variant="card" className="mt-6" />;
	} else if (!currentEdition) {
		content = (
			<div className="mt-6 rounded-xl border border-border bg-surface p-8 text-center">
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
					<Icon name="add" size={20} />
					{t("admin.feriasDesportivas.createEdition")}
				</Button>
			</div>
		);
	} else if (list.items.length === 0 && !list.hasActiveFilters) {
		content = <EmptyState message={t("admin.feriasDesportivas.emptyState")} className="mt-6" />;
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

				<DataTable
					columns={config.columns}
					grouping={config.grouping}
					rows={list.sorted}
					renderCell={renderFeriasEnrollmentCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					rowHref={(e) => `/admin/ferias-desportivas/${e.id}`}
					exportTitle={`${t("admin.feriasDesportivas.title")} - ${FERIAS_TYPE_LABELS[activeTab]} - ${selectedSeason}`}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.feriasDesportivas.entityLabel")}
					totalCount={list.items.length}
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
			</div>
		);
	}

	const hasBookings = list.items.length > 0;

	function emailGuardians() {
		const emails = [
			...new Set(list.items.filter((e) => e.status !== "CANCELLED").map((e) => e.parentEmail)),
		];
		if (emails.length === 0) return;
		window.open(`mailto:?bcc=${emails.join(",")}`, "_blank");
	}

	const pageMenuActions: MenuAction[] = hasBookings
		? [
				{
					key: "email",
					label: t("admin.feriasDesportivas.emailGuardians"),
					icon: ICONS.email,
					onSelect: emailGuardians,
				},
				{
					key: "attendance",
					label: t("admin.feriasDesportivas.exportAttendance"),
					icon: ICONS.download,
					onSelect: () => setShowAttendanceExport(true),
				},
			]
		: [];

	return (
		<AdminListPage
			actions={
				hasBookings && (
					<>
						<Button
							variant="outline"
							onClick={emailGuardians}
							title={t("admin.feriasDesportivas.emailGuardiansTitle")}
						>
							<Icon name={ICONS.email} size={18} />
							{t("admin.feriasDesportivas.emailGuardians")}
						</Button>
						<Button variant="outline" onClick={() => setShowAttendanceExport(true)}>
							<Icon name={ICONS.download} size={18} />
							{t("admin.feriasDesportivas.exportAttendance")}
						</Button>
					</>
				)
			}
			// On phones the page's chrome lives in the header menu.
			menuActions={pageMenuActions}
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
			{/* Tab bar: one line that scrolls sideways on narrow phones rather than breaking words. */}
			<div className="-mx-4 flex items-center gap-1 overflow-x-auto border-b border-border px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
				{FERIAS_TYPES.map((type) => {
					const edition = editions.find((e) => e.type === type);
					const isActive = activeTab === type;
					return (
						<button
							key={type}
							type="button"
							onClick={() => setActiveTab(type)}
							aria-pressed={isActive}
							className={`relative flex min-h-11 shrink-0 cursor-pointer items-center whitespace-nowrap px-3 text-sm font-medium transition sm:px-4 ${
								isActive ? "font-semibold text-navy-ink" : "text-text-muted hover:text-navy-ink"
							}`}
						>
							{FERIAS_TYPE_LABELS[type]}
							{edition && (
								<span
									className={`ml-1.5 inline-block h-2 w-2 rounded-full ${
										edition.isOpen ? "bg-status-success-text" : "bg-status-danger-text"
									}`}
									title={
										edition.isOpen
											? t("admin.feriasDesportivas.editionOpen")
											: t("admin.feriasDesportivas.editionClosed")
									}
								/>
							)}
							{isActive && <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-primary" />}
						</button>
					);
				})}
			</div>

			{/* Edition info bar */}
			{currentEdition && (
				<EditionInfoBar
					className="mt-4"
					name={currentEdition.name}
					startDate={currentEdition.startDate}
					endDate={currentEdition.endDate}
					capacityLabel={
						currentEdition.maxCapacity
							? t("admin.feriasDesportivas.spots", { max: String(currentEdition.maxCapacity) })
							: undefined
					}
					isOpen={currentEdition.isOpen}
					openLabel={t("admin.feriasDesportivas.editionOpen")}
					closedLabel={t("admin.feriasDesportivas.editionClosed")}
					toggleLabel={
						currentEdition.isOpen
							? t("admin.feriasDesportivas.closeEdition")
							: t("admin.feriasDesportivas.openEdition")
					}
					editLabel={t("admin.feriasDesportivas.editEdition")}
					onToggleOpen={handleToggleOpen}
					onEdit={() => navigate(`/admin/ferias-desportivas/editions/${currentEdition.id}/edit`)}
					deleteLabel={t("common.delete")}
					onDelete={() => setDeletingEdition(true)}
				/>
			)}

			{currentEdition && <CampRefundsPanel kind="FERIAS" editionId={currentEdition.id} />}
			{currentEdition && (
				<FeriasWaitlistPanel editionId={currentEdition.id} onChanged={list.refresh} />
			)}

			{content}

			{deletingEdition && currentEdition && (
				<ConfirmDialog
					open
					title={t("admin.feriasDesportivas.editionForm.deleteTitle")}
					message={t("admin.feriasDesportivas.editionForm.deleteMessage")}
					confirmLabel={t("admin.feriasDesportivas.editionForm.deleteConfirm")}
					variant="danger"
					onConfirm={async () => {
						try {
							await deleteFeriasEdition(currentEdition.id);
							setEditions((prev) => prev.filter((e) => e.id !== currentEdition.id));
						} catch (err) {
							reportRequestFailure(err);
						} finally {
							setDeletingEdition(false);
						}
					}}
					onCancel={() => setDeletingEdition(false)}
				/>
			)}

			{showAttendanceExport && currentEdition && (
				<AttendanceExportDialog
					edition={currentEdition}
					enrollments={list.items}
					onClose={() => setShowAttendanceExport(false)}
				/>
			)}
		</AdminListPage>
	);
}
