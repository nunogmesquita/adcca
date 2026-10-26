import type { ReactNode } from "react";
import { ActionMenu, Button, type MenuAction, PageHeader } from "@/components/ui";
import { useIsPhone, useMediaQuery } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";

interface AdminListPageProps {
	title: string;
	subtitle: string;
	createLabel?: string;
	onCreate?: () => void;
	/** Extra buttons next to the create button */
	actions?: ReactNode;
	/**
	 * The same extra actions as menu items. Below laptop width they replace `actions` with one
	 * "more" button, so the header stays a single row.
	 */
	menuActions?: MenuAction[];
	/** Season selector rendered inline next to the title */
	seasonSelector?: ReactNode;
	/** When true, hides create button and actions */
	readOnly?: boolean;
	children: ReactNode;
}

/**
 * Shared layout wrapper for all admin list pages.
 * Provides consistent header with title, subtitle, and optional create button. Below laptop
 * width the other actions fold into a menu; on phones the create button also floats at the
 * bottom right, within thumb reach.
 */
export function AdminListPage({
	title,
	subtitle,
	createLabel,
	onCreate,
	actions,
	menuActions,
	seasonSelector,
	readOnly = false,
	children,
}: Readonly<AdminListPageProps>) {
	const isPhone = useIsPhone();
	const isNarrow = useMediaQuery("(max-width: 1023px)");
	const canCreate = !readOnly && onCreate !== undefined && createLabel !== undefined;

	let headerActions: ReactNode;
	if (readOnly) {
		headerActions = undefined;
	} else if (isPhone) {
		headerActions = menuActions ? (
			<ActionMenu label={t("table.moreActions")} actions={menuActions} />
		) : (
			actions
		);
	} else if (actions || canCreate) {
		headerActions = (
			<>
				{isNarrow && menuActions ? (
					<ActionMenu label={t("table.moreActions")} actions={menuActions} />
				) : (
					actions
				)}
				{canCreate && (
					<Button onClick={onCreate}>
						<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
							add
						</span>
						{createLabel}
					</Button>
				)}
			</>
		);
	}

	return (
		<div className={isPhone && canCreate ? "pb-20" : undefined}>
			<PageHeader
				title={title}
				subtitle={subtitle}
				titleAside={seasonSelector}
				actions={headerActions}
			/>
			<div className="mt-6">{children}</div>
			{isPhone && canCreate && (
				<button
					type="button"
					onClick={onCreate}
					aria-label={createLabel}
					title={createLabel}
					className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-primary text-white shadow-lg shadow-primary/30 transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-95 motion-reduce:transition-none"
				>
					<span className="material-symbols-outlined text-[28px]" aria-hidden="true">
						add
					</span>
				</button>
			)}
		</div>
	);
}
