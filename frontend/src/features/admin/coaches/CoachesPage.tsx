import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { Coach } from "@/api/coaches";
import { deleteCoach, fetchCoachById } from "@/api/coaches";
import type { DocumentType } from "@/api/documents";
import { resultCountLabel } from "@/components/table/resultCountLabel";
import { PersonGrid } from "@/components/ui";
import { ListViewToggle } from "@/components/ui/ListViewToggle";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
import { BulkDocumentDownloadDialog } from "@/features/admin/shared/BulkDocumentDownloadDialog";
import { DocumentsDropdown, documentMenuActions } from "@/features/admin/shared/DocumentsDropdown";
import { peopleExportSubsets } from "@/features/admin/shared/peopleExportSubsets";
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

interface CoachDownload {
	docType: DocumentType;
	label: string;
	filePrefix: string;
	zipName: string;
	/** Who can have this document; everyone when left out. */
	eligible?: (coach: Coach) => boolean;
}

const holdsLicences = (coach: Coach) => hasLicences(coach.kind, coach.sports);
const owesCriminalRecord = (coach: Coach) =>
	needsCriminalRecord(coach.kind, coach.sports, coach.securityManager);
const isSecurityManager = (coach: Coach) => coach.securityManager;

/** The documents the admin can bulk-download, one dropdown entry and one ZIP each. */
const COACH_DOWNLOADS: CoachDownload[] = [
	{
		docType: "PHOTO",
		label: t("admin.documentsDropdown.fotos"),
		filePrefix: t("common.downloads.docPrefixFoto"),
		zipName: t("common.downloads.fotosEquipaTecnica"),
	},
	{
		docType: "CITIZEN_CARD",
		label: t("admin.documentsDropdown.citizenCard"),
		filePrefix: t("common.downloads.docPrefixCc"),
		zipName: t("common.downloads.ccEquipaTecnica"),
	},
	{
		docType: "CRIMINAL_RECORD",
		label: t("admin.documentsDropdown.criminalRecord"),
		filePrefix: t("common.downloads.docPrefixCriminalRecord"),
		zipName: t("common.downloads.criminalRecordEquipaTecnica"),
		eligible: owesCriminalRecord,
	},
	{
		docType: "TPTD_CERTIFICATE",
		label: t("admin.documentsDropdown.tptd"),
		filePrefix: t("common.downloads.docPrefixTptd"),
		zipName: t("common.downloads.tptdEquipaTecnica"),
		eligible: holdsLicences,
	},
	{
		docType: "UEFA_LICENSE",
		label: t("admin.documentsDropdown.uefa"),
		filePrefix: t("common.downloads.docPrefixUefa"),
		zipName: t("common.downloads.uefaEquipaTecnica"),
		eligible: holdsLicences,
	},
	{
		docType: "LINK_DECLARATION",
		label: t("admin.documentsDropdown.linkDeclaration"),
		filePrefix: t("common.downloads.docPrefixLinkDeclaration"),
		zipName: t("common.downloads.linkDeclarationEquipaTecnica"),
		eligible: holdsLicences,
	},
	{
		docType: "SBV_DIPLOMA",
		label: t("admin.documentsDropdown.sbvDiploma"),
		filePrefix: t("common.downloads.docPrefixSbvDiploma"),
		zipName: t("common.downloads.sbvDiplomaEquipaTecnica"),
		eligible: isSecurityManager,
	},
	{
		docType: "SECURITY_COURSE",
		label: t("admin.documentsDropdown.securityCourse"),
		filePrefix: t("common.downloads.docPrefixSecurityCourse"),
		zipName: t("common.downloads.securityCourseEquipaTecnica"),
		eligible: isSecurityManager,
	},
];

export function CoachesPage() {
	const navigate = useNavigate();
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [download, setDownload] = useState<CoachDownload | null>(null);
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

	const exportSubsets = useMemo(
		() =>
			peopleExportSubsets(list.items, {
				sportsOf: (c) => c.sports ?? [],
				nameOf: (c) => c.name,
				sportKey: "sports",
			}),
		[list.items],
	);

	const coachesFor = (download: CoachDownload) =>
		download.eligible ? alphabeticalCoaches.filter(download.eligible) : alphabeticalCoaches;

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

	const documentItems = COACH_DOWNLOADS.map((item) => ({
		key: item.docType,
		label: item.label,
		count: coachesFor(item).length,
		onClick: () => setDownload(item),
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
			<AdminListState list={list} emptyMessage={t("admin.coaches.emptyState")}>
				<AdminFilterBar
					list={list}
					trailing={<ListViewToggle name="coaches-view" value={view} onChange={setView} />}
				/>

				{view === "photos" ? (
					<PersonGrid
						people={photoPeople}
						hrefOf={(id) => `/admin/equipa-tecnica/${id}`}
						summary={resultCountLabel(
							photoPeople.length,
							list.items.length,
							t("admin.coaches.countLabel"),
						)}
					/>
				) : (
					<AdminListTable
						list={list}
						renderCell={renderCoachCell}
						rowHref={(c) => `/admin/equipa-tecnica/${c.id}`}
						exportTitle={t("admin.coaches.title")}
						exportSubsets={exportSubsets}
						entityLabel={t("admin.coaches.countLabel")}
						onBulkDelete={bulk.onBulkDelete}
					/>
				)}
				{bulk.resultDialog}
			</AdminListState>

			{download && (
				<BulkDocumentDownloadDialog
					document={download.label}
					entity={t("admin.coaches.title")}
					people={coachesFor(download)}
					docType={download.docType}
					fetchById={fetchCoachById}
					filePrefix={download.filePrefix}
					zipName={download.zipName}
					onClose={() => setDownload(null)}
				/>
			)}
		</AdminListPage>
	);
}
