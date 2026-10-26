import { type ReactNode, useCallback, useState } from "react";
import { useNavigate } from "react-router";
import { deleteNewsArticle, type NewsArticle, updateNewsArticleVisibility } from "@/api/news";
import { DataTable } from "@/components/table/DataTable";
import { EmptyState } from "@/components/ui";
import { AdminFilterBar } from "@/features/admin/shared/AdminFilterBar";
import { AdminListPage } from "@/features/admin/shared/AdminListPage";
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

	const filters = newsConfig.filters ?? [];
	let content: ReactNode;
	if (list.loading) {
		content = <EmptyState message={t("common.loading")} className="mt-6" />;
	} else if (list.error) {
		content = <EmptyState message={list.error} variant="card" className="mt-6" />;
	} else if (list.items.length === 0) {
		content = <EmptyState message={t("admin.news.emptyState")} className="mt-6" />;
	} else {
		content = (
			<div className="mt-6">
				<AdminFilterBar
					search={list.search}
					onSearchChange={list.setSearch}
					searchPlaceholder={newsConfig.searchPlaceholder}
					hasActiveFilters={list.hasActiveFilters}
					onClearFilters={list.clearFilters}
					filters={filters}
					filterValues={list.filterValues}
					onFilterChange={list.setFilterValue}
					filterOptions={list.filterOptions}
					resultCount={list.filtered.length}
				/>

				{deleteError && <p className="mb-3 text-sm text-primary">{deleteError}</p>}
				{list.hasActiveFilters && (
					<p className="mb-2 text-xs text-text-light">
						{t("admin.news.countFiltered", {
							filtered: String(list.filtered.length),
							total: String(list.items.length),
						})}
					</p>
				)}

				<DataTable
					columns={newsConfig.columns}
					rows={list.sorted}
					renderCell={renderCell}
					sortField={list.sortField}
					sortDir={list.sortDir}
					onSort={list.handleSort}
					onRowClick={(article) => navigate(`/admin/noticias/${article.id}`)}
					exportTitle={t("admin.news.title")}
					exportColumns={list.exportColumns}
					exportData={list.exportData}
					entityLabel={t("admin.news.countLabel")}
					onBulkDelete={(ids) => {
						setDeleteError(null);
						void Promise.all([...ids].map(deleteNewsArticle))
							.catch(() => setDeleteError(t("admin.news.errorDeleting")))
							.finally(list.refresh);
					}}
				/>
			</div>
		);
	}

	return (
		<AdminListPage
			title={t("admin.news.title")}
			subtitle={t("admin.news.subtitle")}
			createLabel={t("admin.news.createLabel")}
			onCreate={() => setShowCreateForm(true)}
		>
			{content}
		</AdminListPage>
	);
}
