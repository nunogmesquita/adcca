import type { NewsArticle } from "@/api/news";
import { fetchAdminNews } from "@/api/news";
import { t } from "@/i18n";
import type { AdminListConfig } from "../shared/useAdminList";

export type NewsSortField = "title" | "publishedAt" | "visible";

export const NEWS_COLUMNS: AdminListConfig<NewsArticle, NewsSortField>["columns"] = [
	{ key: "title", label: t("admin.news.config.colTitle"), toggleable: false },
	{ key: "publishedAt", label: t("admin.news.config.colPublishedAt") },
	{ key: "visible", label: t("admin.news.config.colVisible") },
];

export const newsConfig: AdminListConfig<NewsArticle, NewsSortField> = {
	fetchFn: fetchAdminNews,
	columns: NEWS_COLUMNS,
	defaultSortField: "publishedAt",
	defaultSortDir: "desc",
	searchPlaceholder: t("admin.news.config.searchPlaceholder"),
	filters: [
		{
			key: "visible",
			label: t("admin.news.config.filterVisibility"),
			placeholder: t("admin.news.config.filterVisibilityAll"),
			options: [
				{ value: "visible", label: t("admin.news.visible") },
				{ value: "hidden", label: t("admin.news.hidden") },
			],
		},
	],
	matchesSearch: (article, query) =>
		article.title.toLowerCase().includes(query) || article.summary.toLowerCase().includes(query),
	matchesFilter: (article, key, value) => {
		if (key !== "visible") return true;
		return value === "visible" ? article.visible : !article.visible;
	},
	getSortValue: (article, field) => {
		switch (field) {
			case "title":
				return article.title;
			case "publishedAt":
				return article.publishedAt;
			case "visible":
				return article.visible ? "1" : "0";
		}
	},
	exportMapper: (article) => ({
		title: article.title,
		summary: article.summary,
		publishedAt: formatNewsDate(article.publishedAt),
		visible: article.visible ? t("admin.news.visible") : t("admin.news.hidden"),
	}),
};

export function formatNewsDate(date: string) {
	return new Intl.DateTimeFormat("pt-PT", { dateStyle: "long" }).format(
		new Date(`${date}T12:00:00`),
	);
}

export function renderNewsCell(article: NewsArticle, field: NewsSortField) {
	switch (field) {
		case "title":
			return (
				<div className="min-w-0">
					<p className="truncate font-medium text-gray-800">{article.title}</p>
					<p className="truncate text-xs text-text-light">{article.summary}</p>
				</div>
			);
		case "publishedAt":
			return formatNewsDate(article.publishedAt);
		case "visible":
			return <VisibilityBadge visible={article.visible} />;
	}
}

export function VisibilityBadge({ visible }: Readonly<{ visible: boolean }>) {
	return (
		<span
			className={`rounded px-1.5 py-0.5 text-xs font-medium ${
				visible ? "bg-primary/10 text-primary" : "bg-gray-100 text-text-light"
			}`}
		>
			{visible ? t("admin.news.visible") : t("admin.news.hidden")}
		</span>
	);
}
