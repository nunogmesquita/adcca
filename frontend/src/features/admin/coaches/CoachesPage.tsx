import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { Coach } from "@/api/coaches";
import { deleteCoach, fetchCoachById } from "@/api/coaches";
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
import { type CoachDocument, coachDocumentLabel, coachDocumentsOf } from "@/utils/coachDocuments";
import { byName } from "@/utils/portugueseOrder";
import { CreateCoachForm } from "./CreateCoachForm";
import {
	type CoachSortField,
	coachesConfig,
	coachPhotoSubtitle,
	renderCoachCell,
} from "./coaches.config";

interface CoachDownload {
	docType: CoachDocument;
	label: string;
	filePrefix: string;
	zipName: string;
}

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
		label: coachDocumentLabel("CITIZEN_CARD"),
		filePrefix: t("common.downloads.docPrefixCc"),
		zipName: t("common.downloads.ccEquipaTecnica"),
	},
	{
		docType: "CRIMINAL_RECORD",
		label: coachDocumentLabel("CRIMINAL_RECORD"),
		filePrefix: t("common.downloads.docPrefixCriminalRecord"),
		zipName: t("common.downloads.criminalRecordEquipaTecnica"),
	},
	{
		docType: "TPTD_CERTIFICATE",
		label: coachDocumentLabel("TPTD_CERTIFICATE"),
		filePrefix: t("common.downloads.docPrefixTptd"),
		zipName: t("common.downloads.tptdEquipaTecnica"),
	},
	{
		docType: "UEFA_LICENSE",
		label: coachDocumentLabel("UEFA_LICENSE"),
		filePrefix: t("common.downloads.docPrefixUefa"),
		zipName: t("common.downloads.uefaEquipaTecnica"),
	},
	{
		docType: "LINK_DECLARATION",
		label: coachDocumentLabel("LINK_DECLARATION"),
		filePrefix: t("common.downloads.docPrefixLinkDeclaration"),
		zipName: t("common.downloads.linkDeclarationEquipaTecnica"),
	},
	{
		docType: "SBV_DIPLOMA",
		label: coachDocumentLabel("SBV_DIPLOMA"),
		filePrefix: t("common.downloads.docPrefixSbvDiploma"),
		zipName: t("common.downloads.sbvDiplomaEquipaTecnica"),
	},
	{
		docType: "SECURITY_COURSE",
		label: coachDocumentLabel("SECURITY_COURSE"),
		filePrefix: t("common.downloads.docPrefixSecurityCourse"),
		zipName: t("common.downloads.securityCourseEquipaTecnica"),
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

	const alphabeticalCoaches = useMemo(() => [...list.filtered].sort(byName), [list.filtered]);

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

	/** The people who can have the document. */
	const coachesFor = ({ docType }: CoachDownload) =>
		alphabeticalCoaches.filter((coach) => coachDocumentsOf(coach).includes(docType));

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
