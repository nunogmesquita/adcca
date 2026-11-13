import { type ReactNode, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { apiErrorMessage } from "@/api/http";
import {
	createLetterTemplate,
	deleteLetter,
	fetchLetterTemplates,
	type LetterSummary,
	type LetterTemplate,
} from "@/api/letters";
import { DataTable } from "@/components/table/DataTable";
import { Alert, EmptyState, LoadError, LoadingState, Tabs } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { LetterTemplateCards } from "./LetterTemplateCards";
import { EMPTY_CONTENT } from "./letterContent";
import { type LetterSortField, lettersConfig, renderLetterCell } from "./letters.config";
import { NewLetterDialog } from "./NewLetterDialog";

type LettersTab = "documentos" | "modelos";

/** Ofícios: the documents on the letterhead, and the templates for the ones that recur. */
export function LettersPage() {
	const navigate = useNavigate();
	const [params, setParams] = useSearchParams();
	const tab: LettersTab = params.get("tab") === "modelos" ? "modelos" : "documentos";
	const list = useAdminList<LetterSummary, LetterSortField>(lettersConfig);
	const templates = useAsync(fetchLetterTemplates, []);
	const [dialog, setDialog] = useState<{ templateId: string | null } | null>(null);
	const [error, setError] = useState<string | null>(null);

	function setTab(next: LettersTab) {
		setParams(next === "modelos" ? { tab: next } : {}, { replace: true });
	}

	async function createTemplate() {
		setError(null);
		try {
			const template = await createLetterTemplate({
				name: t("admin.letters.templates.untitled"),
				description: null,
				content: EMPTY_CONTENT,
			});
			navigate(`/admin/oficios/modelos/${template.id}`);
		} catch (err) {
			setError(apiErrorMessage(err, t("admin.letters.templateEditor.errorSave")));
		}
	}

	let documents: ReactNode;
	if (list.loading) {
		documents = <LoadingState className="mt-6" />;
	} else if (list.error) {
		documents = <EmptyState message={list.error} variant="card" className="mt-6" />;
	} else if (list.items.length === 0) {
		documents = <EmptyState message={t("admin.letters.emptyState")} className="mt-6" />;
	} else {
		documents = (
			<div className="mt-6">
				<AdminFilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={lettersConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
					filters={lettersConfig.filters ?? []}
					filterValues={list.filterValues}
					onFilterChange={list.setFilterValue}
					filterOptions={list.filterOptions}
					resultCount={list.filtered.length}
				/>
				<DataTable
					columns={lettersConfig.columns}
					rows={list.sorted}
					renderCell={renderLetterCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					grouping={lettersConfig.grouping}
					onRowClick={(letter) => navigate(`/admin/oficios/${letter.id}`)}
					exportTitle={t("admin.letters.title")}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.letters.countLabel")}
					totalCount={list.items.length}
					onBulkDelete={(ids) => {
						setError(null);
						void Promise.all([...ids].map(deleteLetter))
							.catch(() => setError(t("admin.letters.errorDeleting")))
							.finally(list.refresh);
					}}
				/>
			</div>
		);
	}

	let templatesContent: ReactNode;
	if (templates.status === "loading") templatesContent = <LoadingState className="mt-6" />;
	else if (templates.status === "error")
		templatesContent = <LoadError className="mt-6" onRetry={templates.reload} />;
	else
		templatesContent = (
			<LetterTemplateCards
				templates={templates.data}
				onUse={(template: LetterTemplate) => setDialog({ templateId: template.id })}
			/>
		);

	return (
		<AdminListPage
			title={t("admin.letters.title")}
			subtitle={t("admin.letters.subtitle")}
			createLabel={
				tab === "modelos" ? t("admin.letters.createTemplate") : t("admin.letters.createLetter")
			}
			onCreate={tab === "modelos" ? createTemplate : () => setDialog({ templateId: null })}
		>
			{error && <Alert className="mt-4">{error}</Alert>}
			<div className="mt-4">
				<Tabs
					tabs={[
						{
							id: "documentos",
							label: t("admin.letters.tabs.documents"),
							count: list.items.length,
						},
						{
							id: "modelos",
							label: t("admin.letters.tabs.templates"),
							count: templates.data?.length,
						},
					]}
					value={tab}
					onChange={setTab}
					label={t("admin.letters.tabsLabel")}
					idPrefix="letters"
				>
					{tab === "modelos" ? templatesContent : documents}
				</Tabs>
			</div>
			{dialog && (
				<NewLetterDialog
					open
					templates={templates.data ?? []}
					initialTemplateId={dialog.templateId}
					onClose={() => setDialog(null)}
					onCreated={(letter) => navigate(`/admin/oficios/${letter.id}`)}
				/>
			)}
		</AdminListPage>
	);
}
