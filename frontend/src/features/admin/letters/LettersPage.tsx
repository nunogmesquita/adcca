import { type ReactNode, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
	createLetterTemplate,
	deleteLetter,
	fetchLetterTemplates,
	type LetterSummary,
	type LetterTemplate,
} from "@/api/letters";
import { Alert, LoadError, LoadingState, Tabs } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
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
			setError(errorMessage(err, t("admin.letters.templateEditor.errorSave")));
		}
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
					{tab === "modelos" ? (
						templatesContent
					) : (
						<AdminListState
							list={list}
							emptyMessage={t("admin.letters.emptyState")}
							className="mt-6"
						>
							<AdminFilterBar list={list} />
							<AdminListTable
								list={list}
								renderCell={renderLetterCell}
								rowHref={(letter) => `/admin/oficios/${letter.id}`}
								exportTitle={t("admin.letters.title")}
								entityLabel={t("admin.letters.countLabel")}
								onBulkDelete={(ids) => {
									setError(null);
									void Promise.all([...ids].map(deleteLetter))
										.catch(() => setError(t("admin.letters.errorDeleting")))
										.finally(list.refresh);
								}}
							/>
						</AdminListState>
					)}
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
