import type { ReactNode } from "react";
import { EmptyState, LoadingState } from "@/components/ui";
import { NoActiveSeasonState } from "./NoActiveSeason";
import type { AdminListResult } from "./useAdminList";

interface AdminListStateProps {
	list: Pick<AdminListResult<unknown, string>, "noActiveSeason" | "loading" | "error" | "items">;
	emptyMessage: string;
	/** The page also waits for something besides the rows, e.g. its categories. */
	waiting?: boolean;
	/** Stays above the rows while they load, so the page does not jump when they arrive. */
	above?: ReactNode;
	className?: string;
	/** What the page shows once it has rows. */
	children: ReactNode;
}

/** The rows of an admin list, or why there are none: no season, still loading, failed or empty. */
export function AdminListState({
	list,
	emptyMessage,
	waiting = false,
	above,
	className = "",
	children,
}: Readonly<AdminListStateProps>) {
	if (list.noActiveSeason) return <NoActiveSeasonState className={className} />;
	const loading = waiting || list.loading;
	if (!loading && list.error) {
		return <EmptyState message={list.error} variant="card" className={className} />;
	}
	if (!loading && list.items.length === 0) {
		return <EmptyState message={emptyMessage} className={className} />;
	}
	return (
		<div className={className}>
			{above}
			{loading ? <LoadingState /> : children}
		</div>
	);
}
