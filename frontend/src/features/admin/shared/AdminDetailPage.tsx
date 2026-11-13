import type { ReactNode } from "react";
import { ActionMenu, Alert, Avatar, BackLink, Button, type MenuAction } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";

interface AdminDetailPageProps {
	backLabel: string;
	onBack: () => void;
	title: string;
	subtitle?: string;
	avatarInitial?: string;
	avatarContent?: ReactNode;
	onDelete?: () => void;
	/** Label of the [onDelete] button; "Eliminar" by default, "Arquivar" for records that archive. */
	deleteLabel?: string;
	/** Menu icon for [onDelete]; "archive" for records that archive. */
	deleteIcon?: string;
	extraActions?: ReactNode;
	/**
	 * The same extra actions as menu items. Below laptop width they and delete fold into one
	 * "more" button, so the actions never crowd the title.
	 */
	menuActions?: MenuAction[];
	error?: string | null;
	/** Lets the page use the full width, e.g. a form beside a preview. */
	wide?: boolean;
	children: ReactNode;
}

/**
 * Shared layout wrapper for all admin detail pages: back link, record actions (delete and the
 * like), avatar header and error. Records are edited per section, by DetailSection and EditDialog.
 */
export function AdminDetailPage({
	backLabel,
	onBack,
	title,
	subtitle,
	avatarInitial,
	avatarContent,
	onDelete,
	deleteLabel = t("common.delete"),
	deleteIcon = "delete",
	extraActions,
	menuActions,
	error,
	wide = false,
	children,
}: Readonly<AdminDetailPageProps>) {
	// In the coach panel these pages are read-only: never offer actions the API would refuse.
	const readOnly = useReadOnly();
	const isNarrow = useMediaQuery("(max-width: 1023px)");
	const folded = isNarrow && menuActions !== undefined;
	const foldedActions: MenuAction[] = [
		...(menuActions ?? []),
		...(onDelete
			? [
					{
						key: "delete",
						label: deleteLabel,
						icon: deleteIcon,
						variant: "danger" as const,
						onSelect: onDelete,
					},
				]
			: []),
	];
	return (
		<div className={wide ? "" : "max-w-4xl"}>
			{/* Back + Actions */}
			<div className="mb-6 flex flex-wrap items-center justify-between gap-2">
				<BackLink onClick={onBack}>{backLabel}</BackLink>
				{!readOnly && folded && foldedActions.length > 0 && (
					<ActionMenu label={t("table.moreActions")} actions={foldedActions} />
				)}
				{!readOnly && !folded && (
					<div className="flex flex-wrap gap-2">
						{extraActions}
						{onDelete && (
							<Button variant="danger" onClick={onDelete}>
								{deleteLabel}
							</Button>
						)}
					</div>
				)}
			</div>

			{error && <Alert className="mb-4">{error}</Alert>}

			{/* Header with avatar */}
			{(avatarInitial || avatarContent || title) && (
				<div className="mb-6 flex items-center gap-4 sm:mb-8 sm:gap-6">
					{avatarContent ?? (avatarInitial && <Avatar initial={avatarInitial} size="lg" />)}
					<div className="min-w-0">
						<h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-wide break-words text-on-surface sm:text-4xl">
							{title}
						</h1>
						{subtitle && <p className="mt-2 text-sm text-text-light">{subtitle}</p>}
					</div>
				</div>
			)}

			{children}
		</div>
	);
}
