import type { ReactNode } from "react";
import { Button } from "@/components/ui";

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
	return (
		<div>
			<div className="flex items-center justify-between">
				<div>
					<div className="flex items-baseline gap-3">
						<h1 className="font-heading text-2xl font-semibold text-on-surface">{title}</h1>
						{seasonSelector}
					</div>
					<p className="mt-1 text-sm text-text-light">{subtitle}</p>
				</div>
				{!readOnly && (
					<div className="flex gap-2">
						{actions}
						{onCreate && createLabel && <Button onClick={onCreate}>+ {createLabel}</Button>}
					</div>
				)}
			</div>
			<div className="mt-6">{children}</div>
		</div>
	);
}
