import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { archiveAthlete, cancelSeason } from "@/api/athleteLifecycle";
import { type AthleteListItem, fetchAthleteById, fetchAthletes } from "@/api/athletes";
import { resultCountLabel } from "@/components/table/resultCountLabel";
import { Alert, Button, type MenuAction, PersonGrid } from "@/components/ui";
import { ListViewToggle } from "@/components/ui/ListViewToggle";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
import { BulkDocumentDownloadDialog } from "@/features/admin/shared/BulkDocumentDownloadDialog";
import { BulkPdfDialog } from "@/features/admin/shared/BulkPdfDialog";
import type { SelectionGroup } from "@/features/admin/shared/BulkSelectionList";
import { DocumentsDropdown, documentMenuActions } from "@/features/admin/shared/DocumentsDropdown";
import { peopleExportSubsets } from "@/features/admin/shared/peopleExportSubsets";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useSeasonalAdminList } from "@/features/admin/shared/useSeasonalAdminList";
import { useListView } from "@/hooks/useListView";
import { t } from "@/i18n";
import { exameMedicoFields, modelo2Fields } from "@/utils/athleteForms";
import { exameMedicoForm, isEligibleForExameMedico } from "@/utils/fillExameMedico";
import { modelo2Form } from "@/utils/fillModelo2";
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

function byLevel(a: AthleteListItem, b: AthleteListItem) {
	return (
		LEVEL_ORDER.indexOf(a.futsalLevel ?? "") - LEVEL_ORDER.indexOf(b.futsalLevel ?? "") ||
		a.name.localeCompare(b.name, "pt")
	);
}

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

	const list = useSeasonalAdminList<AthleteListItem, AthleteSortField>(
		showArchived ? archivedConfig : athletesConfig,
		"atletas",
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

	const { seasons, selectedSeason } = list.season;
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

	const modelo2Groups = useMemo(() => {
		const byName = new Map<string, AthleteListItem[]>();
		for (const a of [...futsalAthletes].sort(byLevel)) {
			const level = a.futsalLevel ?? "";
			byName.set(level, [...(byName.get(level) ?? []), a]);
		}
		return [...byName].map(
			([level, items]): SelectionGroup<AthleteListItem> => ({
				key: level,
				label: `${level || t("admin.athletes.noEscalao")} (${items.length})`,
				items,
				zipName: `modelo2_${(level || t("common.downloads.escalaoFallback")).toLowerCase()}.zip`,
			}),
		);
	}, [futsalAthletes]);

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

	return (
		<AdminListPage
			title={t("admin.athletes.title")}
			subtitle={t("admin.athletes.subtitle")}
			createLabel={t("admin.athletes.createLabel")}
			onCreate={() => setShowCreateForm(true)}
			actions={actions}
			menuActions={menuActions}
			readOnly={readOnly}
			seasonSelector={<SeasonSelector season={list.season} />}
		>
			{archivedNotice && (
				<Alert tone="success" className="mb-4">
					{archivedNotice}
				</Alert>
			)}
			<AdminListState
				list={list}
				emptyMessage={t("admin.athletes.emptyState")}
				above={
					<AdminFilterBar
						list={list}
						filters={filters}
						trailing={<ListViewToggle name="athletes-view" value={view} onChange={setView} />}
					/>
				}
			>
				{view === "photos" ? (
					<PersonGrid
						people={photoPeople}
						hrefOf={athleteHref}
						summary={resultCountLabel(
							photoPeople.length,
							list.items.length,
							t("admin.athletes.countLabel"),
						)}
					/>
				) : (
					<AdminListTable
						list={list}
						// Coaches are not shown what families pay.
						columns={
							readOnly
								? athletesConfig.columns.filter((c) => c.key !== "totalMonthlyFee")
								: athletesConfig.columns
						}
						renderCell={renderAthleteCell}
						rowHref={(a) => athleteHref(a.id)}
						exportTitle={t("admin.athletes.title")}
						exportSubsets={exportSubsets}
						entityLabel={t("admin.athletes.countLabel")}
						readOnly={readOnly}
						onBulkDelete={showArchived ? undefined : bulk.onBulkDelete}
						bulkRemoveKind={otherSeason ? "cancelSeason" : "archive"}
					/>
				)}
				{bulk.resultDialog}
			</AdminListState>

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
				<BulkPdfDialog
					title={t("admin.athletes.modelo2FutsalTitle")}
					subtitle={t("admin.athletes.modelo2FutsalSubtitle")}
					athletes={futsalAthletes}
					form={modelo2Form}
					dataOf={(row, athlete) => ({ ...modelo2Fields(athlete), level: row.futsalLevel })}
					zipName={t("common.downloads.modelo2Futsal")}
					groups={modelo2Groups}
					onClose={() => setShowModelo2Dialog(false)}
				/>
			)}
			{showExameMedicoDialog && (
				<BulkPdfDialog
					title={t("admin.athletes.exameMedicoTitle")}
					subtitle={t("admin.athletes.exameMedicoSubtitle")}
					athletes={athletesForExameMedico}
					form={exameMedicoForm}
					dataOf={(row, athlete) => ({
						...exameMedicoFields(athlete),
						sport: row.activeSports.join(" / "),
						level: row.activeSports.includes("Futsal") ? row.futsalLevel : null,
					})}
					zipName={t("common.downloads.exameMedico")}
					groups={groupAthletesBySport(athletesForExameMedico, "exame_medico")}
					onClose={() => setShowExameMedicoDialog(false)}
				/>
			)}
			{showFotosDialog && (
				<BulkDocumentDownloadDialog
					document={t("admin.documentsDropdown.fotos")}
					entity={t("admin.athletes.title")}
					people={list.filtered}
					docType="PHOTO"
					fetchById={fetchAthleteById}
					filePrefix={t("common.downloads.docPrefixFoto")}
					zipName={t("common.downloads.fotosAtletas")}
					groups={groupAthletesBySport(list.filtered, "fotos")}
					onClose={() => setShowFotosDialog(false)}
				/>
			)}
			{showCcDialog && (
				<BulkDocumentDownloadDialog
					document={t("admin.documentsDropdown.identityDocument")}
					entity={t("admin.athletes.title")}
					people={list.filtered}
					docType="CITIZEN_CARD"
					fetchById={fetchAthleteById}
					filePrefix={t("common.downloads.docPrefixCc")}
					zipName={t("common.downloads.ccAtletas")}
					groups={groupAthletesBySport(list.filtered, "cc")}
					onClose={() => setShowCcDialog(false)}
				/>
			)}
		</AdminListPage>
	);
}
