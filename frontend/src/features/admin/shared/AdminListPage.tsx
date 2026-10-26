import { type ReactNode, useMemo, useState } from "react";
import { type ListTools, ListToolsContext } from "@/components/table/ListTools";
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
 * width the other actions fold into a menu. On phones the header is all the chrome there is: a
 * compact create button and one menu that also holds the list's tools (sort, fields, select,
 * print, export), with the result count in place of the subtitle.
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
	const [listTools, setListTools] = useState<ListTools | null>(null);
	const registry = useMemo(() => ({ register: setListTools }), []);

	let headerActions: ReactNode;
	if (isPhone) {
		const pageActions = readOnly ? [] : (menuActions ?? []);
		headerActions = (
			<>
				{canCreate && (
					<button
						type="button"
						onClick={onCreate}
						aria-label={createLabel}
						title={createLabel}
						className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg bg-primary text-white transition hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					>
						<span className="material-symbols-outlined text-[24px]" aria-hidden="true">
							add
						</span>
					</button>
				)}
				<ActionMenu
					label={t("table.moreActions")}
					actions={() => [...pageActions, ...(listTools?.actions() ?? [])]}
				/>
				{!readOnly && !menuActions && actions}
			</>
		);
	} else if (readOnly) {
		headerActions = undefined;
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
		<div>
			<PageHeader
				title={title}
				subtitle={isPhone && listTools ? listTools.summary : subtitle}
				titleAside={seasonSelector}
				actions={headerActions}
				compact={isPhone}
			/>
			<div className={isPhone ? "mt-4" : "mt-6"}>
				<ListToolsContext.Provider value={registry}>{children}</ListToolsContext.Provider>
			</div>
		</div>
	);
}
