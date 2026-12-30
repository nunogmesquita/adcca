import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import { deleteNewsArticle, type NewsArticle, updateNewsArticleVisibility } from "@/api/news";
import { Alert } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
import { AdminListState } from "@/features/admin/shared/AdminListState";
import { AdminListTable } from "@/features/admin/shared/AdminListTable";
import { useAdminList } from "@/features/admin/shared/useAdminList";
import { t } from "@/i18n";
import { NewsForm } from "./NewsForm";
import { createNewsCellRenderer, type NewsSortField, newsConfig } from "./news.config";

export function NewsPage() {
	const navigate = useNavigate();
	const [showCreateForm, setShowCreateForm] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);
	const list = useAdminList<NewsArticle, NewsSortField>(newsConfig);

	const revertVisibility = useCallback(
		(article: NewsArticle) => {
			list.setItems((prev) =>
				prev.map((item) => (item.id === article.id ? { ...item, visible: article.visible } : item)),
			);
		},
		[list],
	);

	const handleToggleVisibility = useCallback(
		(article: NewsArticle) => {
			// Optimistic update: flip visibility locally without re-fetching
			list.setItems((prev) =>
				prev.map((item) => (item.id === article.id ? { ...item, visible: !item.visible } : item)),
			);
			// Persist the change; revert on failure
			updateNewsArticleVisibility(article.id, !article.visible).catch(() =>
				revertVisibility(article),
			);
		},
		[list, revertVisibility],
	);

	const renderCell = createNewsCellRenderer(handleToggleVisibility);

	if (showCreateForm) {
		return (
			<NewsForm
				onSaved={() => {
					setShowCreateForm(false);
					list.refresh();
					navigate("/admin/noticias");
				}}
				onCancel={() => setShowCreateForm(false)}
			/>
		);
	}

	return (
		<AdminListPage
			title={t("admin.news.title")}
			subtitle={t("admin.news.subtitle")}
			createLabel={t("admin.news.createLabel")}
			onCreate={() => setShowCreateForm(true)}
		>
			<AdminListState list={list} emptyMessage={t("admin.news.emptyState")} className="mt-6">
				<AdminFilterBar list={list} />

				{deleteError && <Alert className="mb-3">{deleteError}</Alert>}

				<AdminListTable
					list={list}
					renderCell={renderCell}
					rowHref={(article) => `/admin/noticias/${article.id}`}
					exportTitle={t("admin.news.title")}
					entityLabel={t("admin.news.countLabel")}
					onBulkDelete={(ids) => {
						setDeleteError(null);
						void Promise.all([...ids].map(deleteNewsArticle))
							.catch(() => setDeleteError(t("admin.news.errorDeleting")))
							.finally(list.refresh);
					}}
				/>
			</AdminListState>
		</AdminListPage>
	);
}
