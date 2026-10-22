import { type ReactNode, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { Coach } from "@/api/coaches";
import { deleteCoach, fetchCoachById } from "@/api/coaches";
import { DataTable } from "@/components/table/DataTable";
import { EmptyState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { BulkDocumentDownloadDialog } from "@/features/admin/shared/BulkDocumentDownloadDialog";
import { DocumentsDropdown } from "@/features/admin/shared/DocumentsDropdown";
import {
	buildDocumentFilename,
	fetchEntityDocumentUrl,
} from "@/features/admin/shared/documentUrlHelpers";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { t } from "@/i18n";
import { CreateCoachForm } from "./CreateCoachForm";
import { type CoachSortField, coachesConfig, renderCoachCell } from "./coaches.config";

const fetchCoachDocumentUrl = (docType: "PHOTO" | "CITIZEN_CARD", id: string) =>
	fetchEntityDocumentUrl(fetchCoachById, docType, id);

export function CoachesPage() {
	const navigate = useNavigate();
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [showFotosDialog, setShowFotosDialog] = useState(false);
	const [showCcDialog, setShowCcDialog] = useState(false);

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
				/>

				{list.hasActiveFilters && (
					<p className="mb-2 text-xs text-text-light">
						{list.filtered.length} de {list.items.length} {t("admin.coaches.countLabel")}
					</p>
				)}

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
					entityLabel={t("admin.coaches.countLabel")}
					onBulkDelete={bulk.onBulkDelete}
				/>
				{bulk.resultDialog}
			</>
		);
	}

	const actions = (
		<DocumentsDropdown
			items={[
				{
					key: "fotos",
					label: t("admin.documentsDropdown.fotos"),
					count: alphabeticalCoaches.length,
					onClick: () => setShowFotosDialog(true),
				},
				{
					key: "cc",
					label: t("admin.documentsDropdown.citizenCard"),
					count: alphabeticalCoaches.length,
					onClick: () => setShowCcDialog(true),
				},
			]}
		/>
	);

	return (
		<AdminListPage
			title={t("admin.coaches.title")}
			subtitle={t("admin.coaches.subtitle")}
			createLabel={t("admin.coaches.createLabel")}
			onCreate={() => setShowCreateForm(true)}
			actions={actions}
		>
			{content}

			{showFotosDialog && (
				<BulkDocumentDownloadDialog
					title={t("admin.documentsDropdown.fotosTitle", { entity: t("admin.coaches.title") })}
					subtitle={t("admin.documentsDropdown.selectSubtitle")}
					entities={alphabeticalCoaches}
					fetchDocumentUrl={(id) => fetchCoachDocumentUrl("PHOTO", id)}
					buildFilename={(entity, doc) =>
						buildDocumentFilename(t("common.downloads.docPrefixFoto"), entity, doc)
					}
					defaultZipName={t("common.downloads.fotosEquipaTecnica")}
					onClose={() => setShowFotosDialog(false)}
				/>
			)}
			{showCcDialog && (
				<BulkDocumentDownloadDialog
					title={t("admin.documentsDropdown.citizenCardTitle", {
						entity: t("admin.coaches.title"),
					})}
					subtitle={t("admin.documentsDropdown.selectSubtitle")}
					entities={alphabeticalCoaches}
					fetchDocumentUrl={(id) => fetchCoachDocumentUrl("CITIZEN_CARD", id)}
					buildFilename={(entity, doc) =>
						buildDocumentFilename(t("common.downloads.docPrefixCc"), entity, doc)
					}
					defaultZipName={t("common.downloads.ccEquipaTecnica")}
					onClose={() => setShowCcDialog(false)}
				/>
			)}
		</AdminListPage>
	);
}
