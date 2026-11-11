import { type ReactNode, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { Coach } from "@/api/coaches";
import { deleteCoach, fetchCoachById } from "@/api/coaches";
import type { DocumentType } from "@/api/documents";
import { DataTable } from "@/components/table/DataTable";
import type { ExportSubset } from "@/components/table/ExportDialog";
import { resultCountLabel } from "@/components/table/resultCountLabel";
import { EmptyState, PersonGrid } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { BulkDocumentDownloadDialog } from "@/features/admin/shared/BulkDocumentDownloadDialog";
import { DocumentsDropdown, documentMenuActions } from "@/features/admin/shared/DocumentsDropdown";
import {
	buildDocumentFilename,
	fetchEntityDocumentUrl,
} from "@/features/admin/shared/documentUrlHelpers";
import { ListViewToggle } from "@/features/admin/shared/ListViewToggle";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useListView } from "@/hooks/useListView";
import { t } from "@/i18n";
import { hasLicences, needsCriminalRecord } from "@/utils/sportRules";
import { CreateCoachForm } from "./CreateCoachForm";
import {
	type CoachSortField,
	coachesConfig,
	coachPhotoSubtitle,
	renderCoachCell,
} from "./coaches.config";

const fetchCoachDocumentUrl = (docType: DocumentType, id: string) =>
	fetchEntityDocumentUrl(fetchCoachById, docType, id);

interface CoachDownload {
	key: string;
	docType: DocumentType;
	label: () => string;
	title: () => string;
	filenamePrefix: () => string;
	zipName: () => string;
	/** Who can have this document; everyone when left out. */
	eligible?: (coach: Coach) => boolean;
}

const holdsLicences = (coach: Coach) => hasLicences(coach.kind, coach.sports);
const owesCriminalRecord = (coach: Coach) =>
	needsCriminalRecord(coach.kind, coach.sports, coach.securityManager);
const isSecurityManager = (coach: Coach) => coach.securityManager;

const titleOf = (document: () => string) => () =>
	t("admin.documentsDropdown.documentTitle", {
		document: document(),
		entity: t("admin.coaches.title"),
	});

/** The documents the admin can bulk-download, one dropdown entry and one ZIP each. */
const COACH_DOWNLOADS: CoachDownload[] = [
	{
		key: "fotos",
		docType: "PHOTO",
		label: () => t("admin.documentsDropdown.fotos"),
		title: () => t("admin.documentsDropdown.fotosTitle", { entity: t("admin.coaches.title") }),
		filenamePrefix: () => t("common.downloads.docPrefixFoto"),
		zipName: () => t("common.downloads.fotosEquipaTecnica"),
	},
	{
		key: "cc",
		docType: "CITIZEN_CARD",
		label: () => t("admin.documentsDropdown.citizenCard"),
		title: () =>
			t("admin.documentsDropdown.citizenCardTitle", { entity: t("admin.coaches.title") }),
		filenamePrefix: () => t("common.downloads.docPrefixCc"),
		zipName: () => t("common.downloads.ccEquipaTecnica"),
	},
	{
		key: "criminalRecord",
		docType: "CRIMINAL_RECORD",
		label: () => t("admin.documentsDropdown.criminalRecord"),
		title: titleOf(() => t("admin.documentsDropdown.criminalRecord")),
		filenamePrefix: () => t("common.downloads.docPrefixCriminalRecord"),
		zipName: () => t("common.downloads.criminalRecordEquipaTecnica"),
		eligible: owesCriminalRecord,
	},
	{
		key: "tptd",
		docType: "TPTD_CERTIFICATE",
		label: () => t("admin.documentsDropdown.tptd"),
		title: titleOf(() => t("admin.documentsDropdown.tptd")),
		filenamePrefix: () => t("common.downloads.docPrefixTptd"),
		zipName: () => t("common.downloads.tptdEquipaTecnica"),
		eligible: holdsLicences,
	},
	{
		key: "uefa",
		docType: "UEFA_LICENSE",
		label: () => t("admin.documentsDropdown.uefa"),
		title: titleOf(() => t("admin.documentsDropdown.uefa")),
		filenamePrefix: () => t("common.downloads.docPrefixUefa"),
		zipName: () => t("common.downloads.uefaEquipaTecnica"),
		eligible: holdsLicences,
	},
	{
		key: "linkDeclaration",
		docType: "LINK_DECLARATION",
		label: () => t("admin.documentsDropdown.linkDeclaration"),
		title: titleOf(() => t("admin.documentsDropdown.linkDeclaration")),
		filenamePrefix: () => t("common.downloads.docPrefixLinkDeclaration"),
		zipName: () => t("common.downloads.linkDeclarationEquipaTecnica"),
		eligible: holdsLicences,
	},
	{
		key: "sbvDiploma",
		docType: "SBV_DIPLOMA",
		label: () => t("admin.documentsDropdown.sbvDiploma"),
		title: titleOf(() => t("admin.documentsDropdown.sbvDiploma")),
		filenamePrefix: () => t("common.downloads.docPrefixSbvDiploma"),
		zipName: () => t("common.downloads.sbvDiplomaEquipaTecnica"),
		eligible: isSecurityManager,
	},
	{
		key: "securityCourse",
		docType: "SECURITY_COURSE",
		label: () => t("admin.documentsDropdown.securityCourse"),
		title: titleOf(() => t("admin.documentsDropdown.securityCourse")),
		filenamePrefix: () => t("common.downloads.docPrefixSecurityCourse"),
		zipName: () => t("common.downloads.securityCourseEquipaTecnica"),
		eligible: isSecurityManager,
	},
];

export function CoachesPage() {
	const navigate = useNavigate();
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [downloadKey, setDownloadKey] = useState<string | null>(null);
	const [view, setView] = useListView("coaches");

	const list = useAdminList<Coach, CoachSortField>(coachesConfig);

	const bulk = useBulkDelete({
		remove: deleteCoach,
		labelOf: (id) => {
			const item = list.items.find((i) => i.id === id);
			return item ? item.name : id;
		},
		refresh: list.refresh,
	});

	const alphabeticalCoaches = useMemo(
		() => [...list.filtered].sort((a, b) => a.name.localeCompare(b.name, "pt")),
		[list.filtered],
	);

	// The photo view has no column to sort by: always by name.
	const photoPeople = useMemo(
		() =>
			alphabeticalCoaches.map((c) => ({
				id: c.id,
				name: c.name,
				photoUrl: c.photoUrl,
				subtitle: coachPhotoSubtitle(c),
			})),
		[alphabeticalCoaches],
	);

	const exportSubsets = useMemo<ExportSubset[]>(() => {
		const sports = [...new Set(list.items.flatMap((c) => c.sports ?? []))].sort((a, b) =>
			a.localeCompare(b, "pt"),
		);
		const names = [...new Set(list.items.map((c) => c.name))].sort((a, b) =>
			a.localeCompare(b, "pt"),
		);
		return [
			{
				key: "sport",
				label: t("table.exportRowsBySport"),
				options: sports.map((value) => ({ value, label: value })),
				matches: (row, sport) =>
					(row.sports ?? "")
						.split(", ")
						.map((s) => s.trim())
						.includes(sport),
			},
			{
				key: "person",
				label: t("table.exportRowsByPerson"),
				options: names.map((value) => ({ value, label: value })),
				matches: (row, name) => row.name === name,
			},
		];
	}, [list.items]);

	const coachesFor = (download: CoachDownload) =>
		download.eligible ? alphabeticalCoaches.filter(download.eligible) : alphabeticalCoaches;
	const activeDownload = COACH_DOWNLOADS.find((d) => d.key === downloadKey);

	if (showCreateForm) {
		return (
			<CreateCoachForm
				onCreated={() => {
					setShowCreateForm(false);
					list.refresh();
					navigate("/admin/equipa-tecnica");
				}}
				onOpenCoach={(id) => {
					setShowCreateForm(false);
					navigate(`/admin/equipa-tecnica/${id}`);
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	let content: ReactNode;
	if (list.loading) {
		content = <EmptyState message={t("common.loading")} />;
	} else if (list.error) {
		content = <EmptyState message={list.error} variant="card" />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.coaches.emptyState")} />;
	} else {
		content = (
			<>
				<AdminFilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={coachesConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
					filters={coachesConfig.filters ?? []}
					filterValues={list.filterValues}
					onFilterChange={list.setFilterValue}
					filterOptions={list.filterOptions}
					resultCount={list.filtered.length}
					trailing={<ListViewToggle name="coaches-view" value={view} onChange={setView} />}
				/>

				{view === "photos" ? (
					<PersonGrid
						people={photoPeople}
						onSelect={(id) => navigate(`/admin/equipa-tecnica/${id}`)}
						summary={resultCountLabel(
							photoPeople.length,
							list.items.length,
							t("admin.coaches.countLabel"),
						)}
						emptyMessage={t("table.noResults")}
					/>
				) : (
					<DataTable
						columns={coachesConfig.columns}
						rows={list.sorted}
						renderCell={renderCoachCell}
						sortField={list.sortField}
						sortDir={list.sortDir}
						onSort={list.handleSort}
						onRowClick={(c) => navigate(`/admin/equipa-tecnica/${c.id}`)}
						exportTitle={t("admin.coaches.title")}
						exportColumns={list.exportColumns}
						exportData={list.exportData}
						exportSubsets={exportSubsets}
						entityLabel={t("admin.coaches.countLabel")}
						totalCount={list.items.length}
						onBulkDelete={bulk.onBulkDelete}
					/>
				)}
				{bulk.resultDialog}
			</>
		);
	}

	const documentItems = COACH_DOWNLOADS.map((download) => ({
		key: download.key,
		label: download.label(),
		count: coachesFor(download).length,
		onClick: () => setDownloadKey(download.key),
	}));
	const actions = <DocumentsDropdown items={documentItems} />;

	return (
		<AdminListPage
			title={t("admin.coaches.title")}
			subtitle={t("admin.coaches.subtitle")}
			createLabel={t("admin.coaches.createLabel")}
			onCreate={() => setShowCreateForm(true)}
			actions={actions}
			menuActions={documentMenuActions(documentItems)}
		>
			{content}

			{activeDownload && (
				<BulkDocumentDownloadDialog
					title={activeDownload.title()}
					subtitle={t("admin.documentsDropdown.selectSubtitle")}
					entities={coachesFor(activeDownload)}
					fetchDocumentUrl={(id) => fetchCoachDocumentUrl(activeDownload.docType, id)}
					buildFilename={(entity, doc) =>
						buildDocumentFilename(activeDownload.filenamePrefix(), entity, doc)
					}
					defaultZipName={activeDownload.zipName()}
					onClose={() => setDownloadKey(null)}
				/>
			)}
		</AdminListPage>
	);
}
