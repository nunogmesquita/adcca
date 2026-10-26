import { useState } from "react";
import { Button } from "@/components/ui";
import { t } from "@/i18n";

const PAGE_SIZE_OPTIONS = [20, 50, 100] as const;
export type PageSize = (typeof PAGE_SIZE_OPTIONS)[number];

export function useTablePagination(total: number) {
	const [pageSize, setPageSize] = useState<PageSize>(20);
	const [visibleCount, setVisibleCount] = useState<number>(20);

	function onPageSizeChange(size: PageSize) {
		setPageSize(size);
		setVisibleCount(size);
	}

	function loadMore() {
		setVisibleCount((prev) => Math.min(prev + pageSize, total));
	}

	return { visibleCount, pageSize, onPageSizeChange, loadMore };
}

interface TablePaginationFooterProps {
	visibleCount: number;
	total: number;
	pageSize: PageSize;
	onLoadMore: () => void;
	onPageSizeChange: (size: PageSize) => void;
	/** Phones: only a full-width "load more" button, and nothing once every row is shown. */
	compact?: boolean;
}

export function TablePaginationFooter({
	visibleCount,
	total,
	pageSize,
	onLoadMore,
	onPageSizeChange,
	compact = false,
}: Readonly<TablePaginationFooterProps>) {
	const hasMore = visibleCount < total;

	if (compact) {
		return hasMore ? (
			<Button variant="outline" onClick={onLoadMore} className="mt-3 w-full">
				{t("table.loadMore", { count: String(Math.min(pageSize, total - visibleCount)) })}
			</Button>
		) : null;
	}

	return (
		<div className="mt-3 flex flex-wrap items-center justify-between gap-2">
			<div>
				{hasMore && (
					<Button variant="outline" size="sm" onClick={onLoadMore}>
						{t("table.loadMore", { count: String(Math.min(pageSize, total - visibleCount)) })}
					</Button>
				)}
			</div>
			<div className="flex items-center gap-2 text-xs text-text-light">
				<span>
					{t("table.ofTotal", {
						visible: String(Math.min(visibleCount, total)),
						total: String(total),
					})}
				</span>
				<select
					value={pageSize}
					onChange={(e) => onPageSizeChange(Number(e.target.value) as PageSize)}
					className="min-h-9 rounded border border-border bg-surface px-2 py-1 text-xs"
					aria-label={t("table.entriesPerPage")}
				>
					{PAGE_SIZE_OPTIONS.map((s) => (
						<option key={s} value={s}>
							{t("table.perPage", { size: String(s) })}
						</option>
					))}
				</select>
			</div>
		</div>
	);
}
