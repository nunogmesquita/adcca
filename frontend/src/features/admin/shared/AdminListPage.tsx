import type { ReactNode } from "react";
import { Button, PageHeader } from "@/components/ui";

interface AdminListPageProps {
	title: string;
	subtitle: string;
	createLabel?: string;
	onCreate?: () => void;
	/** Extra buttons next to the create button */
	actions?: ReactNode;
	/** Season selector rendered inline next to the title */
	seasonSelector?: ReactNode;
	/** When true, hides create button and actions */
	readOnly?: boolean;
	children: ReactNode;
}

/**
 * Shared layout wrapper for all admin list pages.
 * Provides consistent header with title, subtitle, and optional create button.
 */
export function AdminListPage({
	title,
	subtitle,
	createLabel,
	onCreate,
	actions,
	seasonSelector,
	readOnly = false,
	children,
}: Readonly<AdminListPageProps>) {
	const hasActions = !readOnly && (actions || (onCreate && createLabel));
	return (
		<div>
			<PageHeader
				title={title}
				subtitle={subtitle}
				titleAside={seasonSelector}
				actions={
					hasActions ? (
						<>
							{actions}
							{onCreate && createLabel && (
								<Button onClick={onCreate}>
									<span className="material-symbols-outlined text-[20px]" aria-hidden="true">
										add
									</span>
									{createLabel}
								</Button>
							)}
						</>
					) : undefined
				}
			/>
			<div className="mt-6">{children}</div>
		</div>
	);
}
