import { type ReactNode, useRef } from "react";
import { ActionMenu, Alert, Avatar, BackLink, Button, type MenuAction } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { useActionsFit } from "@/hooks/useActionsFit";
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
	 * The same extra actions as menu items. Below laptop width, or when the buttons do not fit on
	 * one line beside the back link, they and delete fold into one "more" button.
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
	const rowRef = useRef<HTMLDivElement>(null);
	const backRef = useRef<HTMLDivElement>(null);
	const actionsRef = useRef<HTMLDivElement>(null);
	const measureRef = useRef<HTMLDivElement>(null);
	const canFold = !readOnly && !isNarrow && menuActions !== undefined;
	const fits = useActionsFit({
		enabled: canFold,
		containerRef: rowRef,
		besideWidth: () => (backRef.current?.getBoundingClientRect().width ?? 0) + ROW_GAP_PX,
		actionsRef,
		measureRef,
	});
	const folded = menuActions !== undefined && (isNarrow || !fits);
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
	const fullActions = (
		<>
			{extraActions}
			{onDelete && (
				<Button variant="danger" onClick={onDelete}>
					{deleteLabel}
				</Button>
			)}
		</>
	);
	return (
		<div className={wide ? "" : "max-w-4xl"}>
			{/* Back + Actions */}
			<div ref={rowRef} className="relative mb-6 flex flex-wrap items-center justify-between gap-2">
				<div ref={backRef}>
					<BackLink onClick={onBack}>{backLabel}</BackLink>
				</div>
				{!readOnly && folded && foldedActions.length > 0 && (
					<ActionMenu label={t("table.moreActions")} actions={foldedActions} />
				)}
				{!readOnly && !folded && (
					<div ref={actionsRef} className="flex flex-wrap gap-2">
						{fullActions}
					</div>
				)}
				{canFold && !fits && (
					// An unseen copy of the full actions, to know when they fit again.
					<div
						ref={measureRef}
						aria-hidden="true"
						inert
						className="pointer-events-none invisible absolute left-0 top-0 flex gap-2 whitespace-nowrap"
					>
						{fullActions}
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

/** Gap between the back link and the actions (`gap-2`). */
const ROW_GAP_PX = 8;
