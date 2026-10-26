import type { NewsArticle } from "@/api/news";
import { fetchAdminNews } from "@/api/news";
import { Badge } from "@/components/ui";
import { t } from "@/i18n";
import type { AdminListConfig } from "../shared/useAdminList";

export type NewsSortField = "title" | "publishedAt" | "visible";

export const NEWS_COLUMNS: AdminListConfig<NewsArticle, NewsSortField>["columns"] = [
	{ key: "title", label: t("admin.news.config.colTitle"), toggleable: false },
	{ key: "publishedAt", card: "meta", label: t("admin.news.config.colPublishedAt") },
	{ key: "visible", card: "badge", label: t("admin.news.config.colVisible") },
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

export function createNewsCellRenderer(onToggleVisibility?: (article: NewsArticle) => void) {
	return function renderNewsCell(article: NewsArticle, field: NewsSortField) {
		switch (field) {
			case "title":
				return (
					<div className="min-w-0">
						<p className="truncate font-medium text-on-surface">{article.title}</p>
						<p className="truncate text-xs text-text-light">{article.summary}</p>
					</div>
				);
			case "publishedAt":
				return formatNewsDate(article.publishedAt);
			case "visible":
				return (
					<VisibilityToggle
						visible={article.visible}
						onToggle={onToggleVisibility ? () => onToggleVisibility(article) : undefined}
					/>
				);
		}
	};
}

export function VisibilityBadge({ visible }: Readonly<{ visible: boolean }>) {
	return (
		<Badge variant={visible ? "primary" : "gray"}>
			{visible ? t("admin.news.visible") : t("admin.news.hidden")}
		</Badge>
	);
}

export function VisibilityToggle({
	visible,
	onToggle,
}: Readonly<{ visible: boolean; onToggle?: () => void }>) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={visible}
			aria-label={visible ? t("admin.news.visible") : t("admin.news.hidden")}
			onClick={(e) => {
				e.stopPropagation();
				onToggle?.();
			}}
			onKeyDown={(e) => {
				if (e.key === "Enter" || e.key === " ") e.stopPropagation();
			}}
			className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
				visible ? "bg-primary" : "bg-surface-container-highest"
			}`}
		>
			<span
				className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface shadow-sm ring-0 transition-transform ${
					visible ? "translate-x-5" : "translate-x-0.5"
				}`}
			/>
		</button>
	);
}
