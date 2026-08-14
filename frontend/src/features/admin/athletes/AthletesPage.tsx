import { type ReactNode, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { AthleteDetail, AthleteListItem } from "@/api/athletes";
import { fetchAthleteById } from "@/api/athletes";
import { DataTable } from "@/components/table/DataTable";
import { EmptyState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import {
	BulkDocumentDownloadDialog,
	type DocumentUrlResult,
} from "@/features/admin/shared/BulkDocumentDownloadDialog";
import {
	BulkPdfDialog,
	type BulkPdfEntry,
	type BulkPdfGroup,
} from "@/features/admin/shared/BulkPdfDialog";
import { DocumentsDropdown } from "@/features/admin/shared/DocumentsDropdown";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import type { ExameMedicoData } from "@/utils/fillExameMedico";
import {
	downloadExameMedicoZip,
	isEligibleForExameMedico,
	printExameMedicoBulk,
} from "@/utils/fillExameMedico";
import type { Modelo2Data } from "@/utils/fillModelo2";
import { downloadModelo2Zip, printModelo2Bulk } from "@/utils/fillModelo2";
import { safeName } from "@/utils/pdfUtils";
import { groupAthletesBySport } from "./athleteGrouping";
import { type AthleteSortField, athletesConfig, renderAthleteCell } from "./athletes.config";
import { CreateAthleteForm } from "./components/CreateAthleteForm";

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

async function fetchAthleteDocumentUrl(
	docType: "PHOTO" | "CITIZEN_CARD",
	id: string,
): Promise<DocumentUrlResult> {
	const detail = await fetchAthleteById(id);
	if (docType === "PHOTO") {
		const doc = detail.documents.find((d) => d.docType === "PHOTO");
		return { url: detail.photoUrl ?? doc?.downloadUrl ?? null, fileName: doc?.fileName ?? null };
	}
	const doc = detail.documents.find((d) => d.docType === "CITIZEN_CARD");
	return { url: doc?.downloadUrl ?? null, fileName: doc?.fileName ?? null };
}

function buildDocumentFilename(
	prefix: string,
	entity: { name: string },
	doc: DocumentUrlResult,
): string {
	const extension = doc.fileName?.includes(".") ? doc.fileName.split(".").pop() : "pdf";
	return `${prefix}_${safeName(entity.name)}.${extension}`;
}

export function AthletesPage() {
	const navigate = useNavigate();
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [showModelo2Dialog, setShowModelo2Dialog] = useState(false);
	const [showExameMedicoDialog, setShowExameMedicoDialog] = useState(false);
	const [showFotosDialog, setShowFotosDialog] = useState(false);
	const [showCcDialog, setShowCcDialog] = useState(false);

	const list = useAdminList<AthleteListItem, AthleteSortField>(athletesConfig);

	// --- Domain-specific computed data for bulk PDFs ---
	const futsalAthletes = useMemo(
		() => list.filtered.filter((a) => a.activeSports.includes("Futsal")),
		[list.filtered],
	);

	const athletesForExameMedico = useMemo(
		() => list.filtered.filter((a) => isEligibleForExameMedico(a.birthDate)),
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
			zipName: `modelo2_${(formatLevel(key) || "escalao").toLowerCase()}.zip`,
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
			niss: full.niss,
			healthNumber: full.healthNumber,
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
		_listItem: AthleteListItem,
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
		},
	});

	// --- Render ---
	if (showCreateForm) {
		return (
			<CreateAthleteForm
				onSave={(id) => {
					setShowCreateForm(false);
					navigate(`/admin/atletas/${id}`);
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	const actions = (
		<DocumentsDropdown
			items={[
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
					label: t("admin.documentsDropdown.citizenCard"),
					count: list.filtered.length,
					onClick: () => setShowCcDialog(true),
				},
			]}
		/>
	);

	const filters = athletesConfig.filters ?? [];

	let tableContent: ReactNode;
	if (list.loading) {
		tableContent = <EmptyState message={t("common.loading")} />;
	} else if (list.items.length === 0) {
		tableContent = <EmptyState message={t("admin.athletes.emptyState")} />;
	} else {
		tableContent = (
			<>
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
				/>

				{list.hasActiveFilters && (
					<p className="mb-2 text-xs text-text-light">
						{list.filtered.length} de {list.items.length} atletas
					</p>
				)}

				<DataTable
					columns={athletesConfig.columns}
					rows={list.sorted}
					renderCell={renderAthleteCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(a) => navigate(`/admin/atletas/${a.id}`)}
					exportTitle={t("admin.athletes.title")}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.athletes.countLabel")}
					onBulkDelete={list.handleBulkDelete}
				/>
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
		>
			{tableContent}

			{showModelo2Dialog && (
				<BulkPdfDialog<Modelo2Data>
					title={t("admin.athletes.modelo2FutsalTitle")}
					subtitle={t("admin.athletes.modelo2FutsalSubtitle")}
					athletes={futsalAthletes}
					onBuildEntry={buildModelo2Entry}
					onPrint={(entries) => printModelo2Bulk(entries.map((e) => e.data))}
					onDownload={(entries, zipName) => downloadModelo2Zip(entries, zipName)}
					defaultZipName="modelo2_futsal.zip"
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
					defaultZipName="exame_medico.zip"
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
					buildFilename={(entity, doc) => buildDocumentFilename("foto", entity, doc)}
					defaultZipName="fotos_atletas.zip"
					groups={fotosGroups}
					onClose={() => setShowFotosDialog(false)}
				/>
			)}
			{showCcDialog && (
				<BulkDocumentDownloadDialog
					title={t("admin.documentsDropdown.citizenCardTitle", {
						entity: t("admin.athletes.title"),
					})}
					subtitle={t("admin.documentsDropdown.selectSubtitle")}
					entities={list.filtered}
					fetchDocumentUrl={(id) => fetchAthleteDocumentUrl("CITIZEN_CARD", id)}
					buildFilename={(entity, doc) => buildDocumentFilename("cc", entity, doc)}
					defaultZipName="cc_atletas.zip"
					groups={ccGroups}
					onClose={() => setShowCcDialog(false)}
				/>
			)}
		</AdminListPage>
	);
}
