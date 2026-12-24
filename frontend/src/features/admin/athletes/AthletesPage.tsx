import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { archiveAthlete, cancelSeason } from "@/api/athleteLifecycle";
import type { AthleteDetail, AthleteListItem } from "@/api/athletes";
import { fetchAthleteById, fetchAthletes } from "@/api/athletes";
import { DataTable } from "@/components/table/DataTable";
import { resultCountLabel } from "@/components/table/resultCountLabel";
import {
	Alert,
	Button,
	EmptyState,
	LoadingState,
	type MenuAction,
	PersonGrid,
} from "@/components/ui";
import { ListViewToggle } from "@/components/ui/ListViewToggle";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { BulkDocumentDownloadDialog } from "@/features/admin/shared/BulkDocumentDownloadDialog";
import {
	BulkPdfDialog,
	type BulkPdfEntry,
	type BulkPdfGroup,
} from "@/features/admin/shared/BulkPdfDialog";
import { DocumentsDropdown, documentMenuActions } from "@/features/admin/shared/DocumentsDropdown";
import {
	buildDocumentFilename,
	fetchEntityDocumentUrl,
} from "@/features/admin/shared/documentUrlHelpers";
import { NoActiveSeasonState } from "@/features/admin/shared/NoActiveSeason";
import { peopleExportSubsets } from "@/features/admin/shared/peopleExportSubsets";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useListView } from "@/hooks/useListView";
import { useRememberedSeasonSelection } from "@/hooks/useRememberedSeasonSelection";
import { t } from "@/i18n";
import type { ExameMedicoData } from "@/utils/fillExameMedico";
import {
	downloadExameMedicoZip,
	isEligibleForExameMedico,
	printExameMedicoBulk,
} from "@/utils/fillExameMedico";
import type { Modelo2Data } from "@/utils/fillModelo2";
import { downloadModelo2Zip, printModelo2Bulk } from "@/utils/fillModelo2";
import { shortName } from "@/utils/shortName";
import { needsEmd } from "@/utils/sportRules";
import { groupAthletesBySport } from "./athleteGrouping";
import {
	type AthleteSortField,
	athletePhotoSubtitle,
	athletesConfig,
	CC_ALERT_FILTER,
	renderAthleteCell,
} from "./athletes.config";
import { CreateAthleteForm } from "./components/CreateAthleteForm";
import { InactiveAthletesDialog } from "./components/InactiveAthletesDialog";

// --- Futsal level helpers ---
const LEVEL_ORDER = [
	"Petizes",
	"Traquinas",
	"Benjamins",
	"Infantis",
	"Iniciados",
	"Juvenis",
	"Juniores",
];

function formatLevel(key: string | null | undefined) {
	return key ?? "";
}

function byLevel(a: AthleteListItem, b: AthleteListItem) {
	return (
		LEVEL_ORDER.indexOf(a.futsalLevel ?? "") - LEVEL_ORDER.indexOf(b.futsalLevel ?? "") ||
		a.name.localeCompare(b.name, "pt")
	);
}

const fetchAthleteDocumentUrl = (docType: "PHOTO" | "CITIZEN_CARD", id: string) =>
	fetchEntityDocumentUrl(fetchAthleteById, docType, id);

export function AthletesPage() {
	const navigate = useNavigate();
	const panelBase = usePanelBase();
	const readOnly = useReadOnly();
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [showModelo2Dialog, setShowModelo2Dialog] = useState(false);
	const [showExameMedicoDialog, setShowExameMedicoDialog] = useState(false);
	const [showFotosDialog, setShowFotosDialog] = useState(false);
	const [showCcDialog, setShowCcDialog] = useState(false);
	const [showArchived, setShowArchived] = useState(false);
	const [showInactiveDialog, setShowInactiveDialog] = useState(false);
	const [archivedNotice, setArchivedNotice] = useState<string | null>(null);
	const [view, setView] = useListView("athletes");

	const archivedConfig = useMemo(
		() => ({
			...athletesConfig,
			fetchFn: (season?: string) =>
				fetchAthletes(season, true).then((items) => items.filter((a) => a.deletedAt != null)),
		}),
		[],
	);

	const list = useAdminList<AthleteListItem, AthleteSortField>(
		showArchived ? archivedConfig : athletesConfig,
	);
	// The same "by sport" and "by athlete" choices as the staff export.
	const exportSubsets = useMemo(
		() =>
			peopleExportSubsets(list.items, {
				sportsOf: (a) => a.activeSports,
				nameOf: (a) => a.name,
				sportKey: "activeSports",
			}),
		[list.items],
	);

	const { seasons, selectedSeason, setSelectedSeason } = useRememberedSeasonSelection("atletas");
	const activeSeasonName = seasons.find((s) => s.active)?.name;
	// Another season than the active one: removing leaves only that season (its enrollments are
	// cancelled, the athlete stays). Before the active season, it is history: nothing to archive.
	const otherSeason =
		selectedSeason !== "" && activeSeasonName !== undefined && selectedSeason !== activeSeasonName;
	const pastSeason = otherSeason && selectedSeason < (activeSeasonName ?? "");

	// Archiving from the list keeps every issued invoice; the athlete page offers the per-invoice choice.
	const bulk = useBulkDelete({
		remove: (id) => (otherSeason ? cancelSeason(id, selectedSeason) : archiveAthlete(id)),
		labelOf: (id) => {
			const item = list.items.find((i) => i.id === id);
			return item ? item.name : id;
		},
		refresh: list.refresh,
	});

	// The bell's "Ver todos" link opens the list with ?cc=alert: pre-select the CC filter.
	const [searchParams] = useSearchParams();
	const ccParam = searchParams.get("cc");
	useEffect(() => {
		if (ccParam === CC_ALERT_FILTER) list.setFilterValue("cc", CC_ALERT_FILTER);
	}, [ccParam, list.setFilterValue]);

	// Drive the list's season (and its re-fetch) from the shared selector.
	useEffect(() => {
		if (selectedSeason) list.setSelectedSeason(selectedSeason);
	}, [selectedSeason, list.setSelectedSeason]);

	// --- Domain-specific computed data for bulk PDFs ---
	const futsalAthletes = useMemo(
		() => list.filtered.filter((a) => a.activeSports.includes("Futsal")),
		[list.filtered],
	);

	const athletesForExameMedico = useMemo(
		() =>
			list.filtered.filter(
				(a) => isEligibleForExameMedico(a.birthDate) && a.activeSports.some(needsEmd),
			),
		[list.filtered],
	);

	// The photo view has no column to sort by: always by name.
	const photoPeople = useMemo(
		() =>
			[...list.filtered]
				.sort((a, b) => a.name.localeCompare(b.name, "pt"))
				.map((a) => ({
					id: a.id,
					name: shortName(a.name),
					photoUrl: a.photoUrl,
					subtitle: athletePhotoSubtitle(a),
					dimmed: a.deletedAt != null,
				})),
		[list.filtered],
	);

	const modelo2Groups: BulkPdfGroup[] = useMemo(() => {
		const sortedForGroups = [...futsalAthletes].sort(byLevel);
		const map = new Map<string, string[]>();
		for (const a of sortedForGroups) {
			const key = a.futsalLevel ?? "";
			if (!map.has(key)) map.set(key, []);
			map.get(key)?.push(a.id);
		}
		return [...map.entries()].map(([key, ids]) => ({
			key,
			label: `${formatLevel(key) || t("admin.athletes.noEscalao")} (${ids.length})`,
			athleteIds: ids,
			zipName: `modelo2_${(formatLevel(key) || t("common.downloads.escalaoFallback")).toLowerCase()}.zip`,
		}));
	}, [futsalAthletes]);

	const exameMedicoGroups = useMemo(() => {
		const groups = groupAthletesBySport(athletesForExameMedico, "exame_medico");
		return groups.length > 0 ? groups : undefined;
	}, [athletesForExameMedico]);

	const fotosGroups = useMemo(() => {
		const groups = groupAthletesBySport(list.filtered, "fotos");
		return groups.length > 0 ? groups : undefined;
	}, [list.filtered]);

	const ccGroups = useMemo(() => {
		const groups = groupAthletesBySport(list.filtered, "cc");
		return groups.length > 0 ? groups : undefined;
	}, [list.filtered]);

	// --- Entry builders ---
	const buildModelo2Entry = (
		listItem: AthleteListItem,
		full: AthleteDetail,
	): BulkPdfEntry<Modelo2Data> => ({
		filename: `modelo2_${full.name.replace(/\s+/g, "_")}.pdf`,
		data: {
			athleteName: full.name,
			birthDate: full.birthDate,
			gender: full.gender,
			nif: full.nif,
			cc: full.cc,
			idDocumentType: full.idDocumentType,
			address: full.address,
			zipCode: full.zipCode,
			city: full.city,
			phone: full.phone,
			parentName: full.parent.name,
			parentPhone: full.parent.phone,
			parentEmail: full.parent.email,
			parentRelation: full.parent.relation,
			parentCc: full.parent.cc,
			parentCcValidity: full.parent.ccValidity,
			level: formatLevel(listItem.futsalLevel),
		},
	});

	const buildExameMedicoEntry = (
		listItem: AthleteListItem,
		full: AthleteDetail,
	): BulkPdfEntry<ExameMedicoData> => ({
		filename: `exame_medico_${full.name.replace(/\s+/g, "_")}.pdf`,
		data: {
			athleteName: full.name,
			birthDate: full.birthDate,
			cc: full.cc,
			address: full.address,
			zipCode: full.zipCode,
			city: full.city,
			phone: full.phone,
			parentPhone: full.parent.phone,
			sport: listItem.activeSports.join(" / "),
			level: listItem.activeSports.includes("Futsal") ? formatLevel(listItem.futsalLevel) : null,
		},
	});

	// --- Render ---
	const athleteHref = (id: string) =>
		`${panelBase}/atletas/${id}?${new URLSearchParams({ epoca: selectedSeason })}`;

	if (showCreateForm) {
		return (
			<CreateAthleteForm
				onSave={(id) => {
					setShowCreateForm(false);
					navigate(`${panelBase}/atletas/${id}?${new URLSearchParams({ epoca: selectedSeason })}`);
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	const documentItems = [
		{
			key: "modelo2",
			label: t("admin.athletes.modelo2Futsal"),
			count: futsalAthletes.length,
			onClick: () => setShowModelo2Dialog(true),
		},
		{
			key: "exameMedico",
			label: t("admin.athletes.exameMedico"),
			count: athletesForExameMedico.length,
			onClick: () => setShowExameMedicoDialog(true),
		},
		{
			key: "fotos",
			label: t("admin.documentsDropdown.fotos"),
			count: list.filtered.length,
			onClick: () => setShowFotosDialog(true),
		},
		{
			key: "cc",
			label: t("admin.documentsDropdown.identityDocument"),
			count: list.filtered.length,
			onClick: () => setShowCcDialog(true),
		},
	];
	const menuActions: MenuAction[] = [
		{
			key: "archived",
			label: showArchived ? t("admin.athletes.showActive") : t("admin.athletes.showArchived"),
			icon: showArchived ? "group" : "inventory_2",
			onSelect: () => setShowArchived(!showArchived),
		},
		...(!readOnly && !showArchived && !pastSeason
			? [
					{
						key: "inactive",
						label: t("admin.athletes.inactive.open"),
						icon: "archive",
						onSelect: () => setShowInactiveDialog(true),
					},
				]
			: []),
		...documentMenuActions(documentItems),
	];
	const actions = (
		<>
			<Button
				variant={showArchived ? "primary" : "outline"}
				onClick={() => setShowArchived(!showArchived)}
			>
				{showArchived ? t("admin.athletes.showActive") : t("admin.athletes.showArchived")}
			</Button>
			{!readOnly && !showArchived && !pastSeason && (
				<Button variant="outline" onClick={() => setShowInactiveDialog(true)}>
					{t("admin.athletes.inactive.open")}
				</Button>
			)}
			<DocumentsDropdown items={documentItems} />
		</>
	);

	// An educator's child gets a discount, which coaches are not shown.
	const filters = (athletesConfig.filters ?? []).filter((f) => !readOnly || f.key !== "educator");

	// Shown while the list loads too, so the page does not jump when the rows arrive.
	const filterBar = (
		<AdminFilterBar
			search={list.search}
			onSearchChange={list.setSearch}
			searchPlaceholder={athletesConfig.searchPlaceholder}
			hasActiveFilters={list.hasActiveFilters}
			onClearFilters={list.clearFilters}
			filters={filters}
			filterValues={list.filterValues}
			onFilterChange={list.setFilterValue}
			filterOptions={list.filterOptions}
			resultCount={list.loading ? undefined : list.filtered.length}
			trailing={<ListViewToggle name="athletes-view" value={view} onChange={setView} />}
		/>
	);

	let tableContent: ReactNode;
	if (list.noActiveSeason) {
		tableContent = <NoActiveSeasonState />;
	} else if (list.loading) {
		tableContent = (
			<>
				{filterBar}
				<LoadingState />
			</>
		);
	} else if (list.error) {
		tableContent = <EmptyState message={list.error} variant="card" />;
	} else if (list.items.length === 0) {
		tableContent = <EmptyState message={t("admin.athletes.emptyState")} />;
	} else {
		tableContent = (
			<>
				{filterBar}

				{view === "photos" ? (
					<PersonGrid
						people={photoPeople}
						hrefOf={athleteHref}
						summary={resultCountLabel(
							photoPeople.length,
							list.items.length,
							t("admin.athletes.countLabel"),
						)}
						emptyMessage={t("table.noResults")}
					/>
				) : (
					<DataTable
						// Coaches are not shown what families pay.
						columns={
							readOnly
								? athletesConfig.columns.filter((c) => c.key !== "totalMonthlyFee")
								: athletesConfig.columns
						}
						rows={list.sorted}
						renderCell={renderAthleteCell}
						sortField={list.sortField}
						sortDir={list.sortDir}
						onSort={list.handleSort}
						rowHref={(a) => athleteHref(a.id)}
						exportTitle={t("admin.athletes.title")}
						exportColumns={list.exportColumns}
						exportData={list.exportData}
						exportSubsets={exportSubsets}
						entityLabel={t("admin.athletes.countLabel")}
						totalCount={list.items.length}
						readOnly={readOnly}
						onBulkDelete={showArchived ? undefined : bulk.onBulkDelete}
						bulkRemoveKind={otherSeason ? "cancelSeason" : "archive"}
					/>
				)}
				{bulk.resultDialog}
			</>
		);
	}

	return (
		<AdminListPage
			title={t("admin.athletes.title")}
			subtitle={t("admin.athletes.subtitle")}
			createLabel={t("admin.athletes.createLabel")}
			onCreate={() => setShowCreateForm(true)}
			actions={actions}
			menuActions={menuActions}
			readOnly={readOnly}
			seasonSelector={
				<SeasonSelector seasons={seasons} selected={selectedSeason} onSelect={setSelectedSeason} />
			}
		>
			{archivedNotice && (
				<Alert tone="success" className="mb-4">
					{archivedNotice}
				</Alert>
			)}
			{tableContent}

			{showInactiveDialog && (
				<InactiveAthletesDialog
					season={selectedSeason}
					onClose={() => setShowInactiveDialog(false)}
					onArchived={(count) => {
						setShowInactiveDialog(false);
						setArchivedNotice(t("admin.athletes.inactive.done", { count: String(count) }));
						list.refresh();
					}}
				/>
			)}

			{showModelo2Dialog && (
				<BulkPdfDialog<Modelo2Data>
					title={t("admin.athletes.modelo2FutsalTitle")}
					subtitle={t("admin.athletes.modelo2FutsalSubtitle")}
					athletes={futsalAthletes}
					onBuildEntry={buildModelo2Entry}
					onPrint={(entries) => printModelo2Bulk(entries.map((e) => e.data))}
					onDownload={(entries, zipName) => downloadModelo2Zip(entries, zipName)}
					defaultZipName={t("common.downloads.modelo2Futsal")}
					groups={modelo2Groups}
					onClose={() => setShowModelo2Dialog(false)}
				/>
			)}
			{showExameMedicoDialog && (
				<BulkPdfDialog<ExameMedicoData>
					title={t("admin.athletes.exameMedicoTitle")}
					subtitle={t("admin.athletes.exameMedicoSubtitle")}
					athletes={athletesForExameMedico}
					onBuildEntry={buildExameMedicoEntry}
					onPrint={(entries) => printExameMedicoBulk(entries.map((e) => e.data))}
					onDownload={(entries, zipName) => downloadExameMedicoZip(entries, zipName)}
					defaultZipName={t("common.downloads.exameMedico")}
					groups={exameMedicoGroups}
					onClose={() => setShowExameMedicoDialog(false)}
				/>
			)}
			{showFotosDialog && (
				<BulkDocumentDownloadDialog
					title={t("admin.documentsDropdown.fotosTitle", { entity: t("admin.athletes.title") })}
					subtitle={t("admin.documentsDropdown.selectSubtitle")}
					entities={list.filtered}
					fetchDocumentUrl={(id) => fetchAthleteDocumentUrl("PHOTO", id)}
					buildFilename={(entity, doc) =>
						buildDocumentFilename(t("common.downloads.docPrefixFoto"), entity, doc)
					}
					defaultZipName={t("common.downloads.fotosAtletas")}
					groups={fotosGroups}
					onClose={() => setShowFotosDialog(false)}
				/>
			)}
			{showCcDialog && (
				<BulkDocumentDownloadDialog
					title={t("admin.documentsDropdown.identityDocumentTitle", {
						entity: t("admin.athletes.title"),
					})}
					subtitle={t("admin.documentsDropdown.selectSubtitle")}
					entities={list.filtered}
					fetchDocumentUrl={(id) => fetchAthleteDocumentUrl("CITIZEN_CARD", id)}
					buildFilename={(entity, doc) =>
						buildDocumentFilename(t("common.downloads.docPrefixCc"), entity, doc)
					}
					defaultZipName={t("common.downloads.ccAtletas")}
					groups={ccGroups}
					onClose={() => setShowCcDialog(false)}
				/>
			)}
		</AdminListPage>
	);
}
