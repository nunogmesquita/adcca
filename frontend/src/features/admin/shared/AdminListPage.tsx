import type { ReactNode } from "react";

interface AdminListPageProps {
	title: string;
	subtitle: string;
	createLabel?: string;
	onCreate?: () => void;
	/** Extra buttons next to the create button */
	actions?: ReactNode;
	/** Season selector rendered inline next to the title */
	seasonSelector?: ReactNode;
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
	children,
}: Readonly<AdminListPageProps>) {
	return (
		<div>
			<div className="flex items-center justify-between">
				<div>
					<div className="flex items-baseline gap-3">
						<h1 className="font-heading text-2xl font-semibold text-gray-800">{title}</h1>
						{seasonSelector}
					</div>
					<p className="mt-1 text-sm text-text-light">{subtitle}</p>
				</div>
				<div className="flex gap-2">
					{actions}
					{onCreate && createLabel && (
						<button
							type="button"
							onClick={onCreate}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
						>
							+ {createLabel}
						</button>
					)}
				</div>
			</div>
			<div className="mt-6">{children}</div>
		</div>
	);
}
