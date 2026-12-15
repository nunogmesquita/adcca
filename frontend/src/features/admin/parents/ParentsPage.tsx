import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { fetchGuardianCoaches } from "@/api/coachFamily";
import type { ParentListItem } from "@/api/parents";
import { deleteParent, fetchParentById, fetchParents } from "@/api/parents";
import { DataTable } from "@/components/table/DataTable";
import { Button, EmptyState, LoadingState, type MenuAction } from "@/components/ui";
import { SeasonSelector } from "@/components/ui/SeasonSelector";
import { usePanelBase, useReadOnly } from "@/contexts/ReadOnlyContext";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import {
	BulkDocumentDownloadDialog,
	type DocumentUrlResult,
} from "@/features/admin/shared/BulkDocumentDownloadDialog";
import { DocumentsDropdown, documentMenuActions } from "@/features/admin/shared/DocumentsDropdown";
import { NoActiveSeasonState } from "@/features/admin/shared/NoActiveSeason";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useBulkDelete } from "@/features/admin/shared/useBulkDelete";
import { useAsync } from "@/hooks/useAsync";
import { useRememberedSeasonSelection } from "@/hooks/useRememberedSeasonSelection";
import { t } from "@/i18n";
import { safeName } from "@/utils/pdfUtils";
import { CreateParentForm } from "./CreateParentForm";
import {
	COACH_HIDDEN_PARENT_FIELDS,
	type ParentSortField,
	parentsConfig,
	renderParentCell,
} from "./parents.config";

async function fetchParentCcUrl(id: string): Promise<DocumentUrlResult> {
	const detail = await fetchParentById(id);
	const doc = detail.documents?.find((d) => d.docType === "CITIZEN_CARD");
	return { url: doc?.downloadUrl ?? null, fileName: doc?.fileName ?? null };
}

function buildCcFilename(entity: { name: string }, doc: DocumentUrlResult): string {
	const extension = doc.fileName?.includes(".") ? doc.fileName.split(".").pop() : "pdf";
	return `cc_${safeName(entity.name)}.${extension}`;
}

export function ParentsPage() {
	const navigate = useNavigate();
	const panelBase = usePanelBase();
	const readOnly = useReadOnly();
	const guardianCoaches = useAsync(fetchGuardianCoaches, [], !readOnly);
	const coachParentGenders = useMemo(
		() => new Map(guardianCoaches.data?.map((g) => [g.parentId, g.coaches[0]?.gender ?? null])),
		[guardianCoaches.data],
	);
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [showCcDialog, setShowCcDialog] = useState(false);
	const [showArchived, setShowArchived] = useState(false);
	// EEs known only from Férias or Colónias bookings are listed on their own.
	const [showCampOnly, setShowCampOnly] = useState(false);

	const archivedConfig = useMemo(
		() => ({
			...parentsConfig,
			fetchFn: (season?: string) =>
				fetchParents(true, season).then((items) => items.filter((p) => p.deletedAt != null)),
		}),
		[],
	);

	const campOnlyConfig = useMemo(
		() => ({
			...parentsConfig,
			fetchFn: (season?: string) => fetchParents(false, season, true),
		}),
		[],
	);

	let listConfig = parentsConfig;
	if (showArchived) listConfig = archivedConfig;
	else if (showCampOnly) listConfig = campOnlyConfig;
	const list = useAdminList<ParentListItem, ParentSortField>(listConfig);

	function toggleArchived() {
		setShowCampOnly(false);
		setShowArchived(!showArchived);
	}

	function toggleCampOnly() {
		setShowArchived(false);
		setShowCampOnly(!showCampOnly);
	}

	const bulk = useBulkDelete({
		remove: deleteParent,
		labelOf: (id) => {
			const item = list.items.find((i) => i.id === id);
			return item ? item.name : id;
		},
		refresh: list.refresh,
	});
	const { seasons, selectedSeason, setSelectedSeason } =
		useRememberedSeasonSelection("encarregados");

	// Drive the list's season (and its re-fetch) from the shared selector.
	useEffect(() => {
		if (selectedSeason) list.setSelectedSeason(selectedSeason);
	}, [selectedSeason, list.setSelectedSeason]);

	const alphabeticalParents = useMemo(
		() => [...list.filtered].sort((a, b) => a.name.localeCompare(b.name, "pt")),
		[list.filtered],
	);

	if (showCreateForm) {
		return (
			<CreateParentForm
				onSave={(created) => {
					setShowCreateForm(false);
					navigate(`${panelBase}/encarregados-educacao/${created.id}`);
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	// Shown while the list loads too, so the page does not jump when the rows arrive.
	const filterBar = (
		<AdminFilterBar
			search={list.search}
			onSearchChange={list.setSearch}
			searchPlaceholder={parentsConfig.searchPlaceholder}
			hasActiveFilters={list.hasActiveFilters}
			onClearFilters={list.clearFilters}
			filters={parentsConfig.filters ?? []}
			filterValues={list.filterValues}
			onFilterChange={list.setFilterValue}
			filterOptions={list.filterOptions}
			resultCount={list.loading ? undefined : list.filtered.length}
		/>
	);

	let content: ReactNode;
	if (list.noActiveSeason) {
		content = <NoActiveSeasonState />;
	} else if (list.loading) {
		content = (
			<>
				{filterBar}
				<LoadingState />
			</>
		);
	} else if (list.error) {
		content = <EmptyState message={list.error} variant="card" />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.parents.emptyState")} />;
	} else {
		content = (
			<>
				{filterBar}

				<DataTable
					columns={
						readOnly
							? parentsConfig.columns.filter((c) => !COACH_HIDDEN_PARENT_FIELDS.has(c.key))
							: parentsConfig.columns
					}
					rows={list.sorted}
					renderCell={(row, key) => renderParentCell(row, key, coachParentGenders)}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					rowHref={(row) => `${panelBase}/encarregados-educacao/${row.id}`}
					exportTitle={t("admin.parents.title")}
					exportColumns={
						readOnly
							? list.exportColumns.filter((c) => !COACH_HIDDEN_PARENT_FIELDS.has(c.key))
							: list.exportColumns
					}
					exportData={list.exportData}
					entityLabel={t("admin.parents.countLabel")}
					totalCount={list.items.length}
					readOnly={readOnly}
					onBulkDelete={showArchived ? undefined : bulk.onBulkDelete}
					bulkRemoveKind="archive"
				/>
				{bulk.resultDialog}
			</>
		);
	}

	const documentItems = [
		{
			key: "cc",
			label: t("admin.documentsDropdown.identityDocument"),
			count: alphabeticalParents.length,
			onClick: () => setShowCcDialog(true),
		},
	];
	const menuActions: MenuAction[] = [
		{
			key: "archived",
			label: showArchived ? t("admin.parents.showActive") : t("admin.parents.showArchived"),
			icon: showArchived ? "group" : "inventory_2",
			onSelect: toggleArchived,
		},
		{
			key: "campOnly",
			label: showCampOnly ? t("admin.parents.showClub") : t("admin.parents.showCampOnly"),
			icon: showCampOnly ? "group" : "beach_access",
			onSelect: toggleCampOnly,
		},
		...documentMenuActions(documentItems),
	];
	const actions = (
		<>
			<Button variant={showArchived ? "primary" : "outline"} onClick={toggleArchived}>
				{showArchived ? t("admin.parents.showActive") : t("admin.parents.showArchived")}
			</Button>
			<Button variant={showCampOnly ? "primary" : "outline"} onClick={toggleCampOnly}>
				{showCampOnly ? t("admin.parents.showClub") : t("admin.parents.showCampOnly")}
			</Button>
			<DocumentsDropdown items={documentItems} />
		</>
	);

	return (
		<AdminListPage
			title={t("admin.parents.title")}
			subtitle={t("admin.parents.subtitle")}
			createLabel={t("admin.parents.createLabel")}
			onCreate={() => setShowCreateForm(true)}
			actions={actions}
			menuActions={menuActions}
			readOnly={readOnly}
			seasonSelector={
				<SeasonSelector seasons={seasons} selected={selectedSeason} onSelect={setSelectedSeason} />
			}
		>
			{content}

			{showCcDialog && (
				<BulkDocumentDownloadDialog
					title={t("admin.documentsDropdown.identityDocumentTitle", {
						entity: t("admin.parents.title"),
					})}
					subtitle={t("admin.documentsDropdown.selectSubtitle")}
					entities={alphabeticalParents}
					fetchDocumentUrl={fetchParentCcUrl}
					buildFilename={buildCcFilename}
					defaultZipName={t("common.downloads.ccEncarregados")}
					onClose={() => setShowCcDialog(false)}
				/>
			)}
		</AdminListPage>
	);
}
