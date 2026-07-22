import { useState } from "react";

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
}

export function TablePaginationFooter({
	visibleCount,
	total,
	pageSize,
	onLoadMore,
	onPageSizeChange,
}: Readonly<TablePaginationFooterProps>) {
	const hasMore = visibleCount < total;

	return (
		<div className="mt-3 flex items-center justify-between">
			<div>
				{hasMore && (
					<button
						type="button"
						onClick={onLoadMore}
						className="rounded-lg border border-border px-4 py-1.5 text-sm font-medium text-text hover:bg-white cursor-pointer"
					>
						Carregar mais ({Math.min(pageSize, total - visibleCount)})
					</button>
				)}
			</div>
			<div className="flex items-center gap-2 text-xs text-text-light">
				<span>
					{Math.min(visibleCount, total)} de {total}
				</span>
				<select
					value={pageSize}
					onChange={(e) => onPageSizeChange(Number(e.target.value) as PageSize)}
					className="rounded border border-border bg-white px-2 py-1 text-xs"
					aria-label="Entradas por página"
				>
					{PAGE_SIZE_OPTIONS.map((s) => (
						<option key={s} value={s}>
							{s} por página
						</option>
					))}
				</select>
			</div>
		</div>
	);
}
