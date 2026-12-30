import { type ReactNode, useRef } from "react";
import { ActionMenu, Alert, Avatar, BackLink, Button, type MenuAction } from "@/components/ui";
import { useReadOnly } from "@/contexts/ReadOnlyContext";
import { useActionsFit } from "@/hooks/useActionsFit";
import { useIsPhone, useMediaQuery } from "@/hooks/useMediaQuery";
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
	/**
	 * Actions that never fold, beside the others. On phones they share a row of their own under the
	 * title, and are asked for `stacked`.
	 */
	pinnedActions?: (stacked: boolean) => ReactNode;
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
	pinnedActions,
	error,
	wide = false,
	children,
}: Readonly<AdminDetailPageProps>) {
	// In the coach panel these pages are read-only: never offer actions the API would refuse.
	const readOnly = useReadOnly();
	const isNarrow = useMediaQuery("(max-width: 1023px)");
	const isPhone = useIsPhone();
	const rowRef = useRef<HTMLDivElement>(null);
	const backRef = useRef<HTMLDivElement>(null);
	const pinnedRef = useRef<HTMLDivElement>(null);
	const actionsRef = useRef<HTMLDivElement>(null);
	const canFold = !readOnly && !isNarrow && menuActions !== undefined;
	const fits = useActionsFit({
		enabled: canFold,
		containerRef: rowRef,
		besideWidth: () => widthOf(backRef.current) + widthOf(pinnedRef.current),
		actionsRef,
		besideRef: pinnedRef,
		signature: menuActions?.map((action) => action.label).join("|"),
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
			<div ref={rowRef} className="mb-6 flex flex-wrap items-center justify-between gap-2">
				<div ref={backRef}>
					<BackLink onClick={onBack}>{backLabel}</BackLink>
				</div>
				{!readOnly && (
					<div className="flex flex-wrap gap-2">
						{pinnedActions && !isPhone && (
							<div ref={pinnedRef} className="flex flex-wrap gap-2 empty:hidden">
								{pinnedActions(false)}
							</div>
						)}
						{folded && foldedActions.length > 0 && (
							<ActionMenu label={t("table.moreActions")} actions={foldedActions} />
						)}
						{!folded && (
							<div ref={actionsRef} className="flex flex-wrap gap-2">
								{fullActions}
							</div>
						)}
					</div>
				)}
			</div>

			{error && <Alert className="mb-4">{error}</Alert>}

			{/* Header with avatar */}
			{(avatarInitial || avatarContent || title) && (
				<div className="mb-6 flex items-center gap-4 sm:mb-8 sm:gap-6">
					{avatarContent ?? (avatarInitial && <Avatar initial={avatarInitial} />)}
					<div className="min-w-0">
						<h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-wide break-words text-on-surface sm:text-4xl">
							{title}
						</h1>
						{subtitle && <p className="mt-2 text-sm text-text-light">{subtitle}</p>}
					</div>
				</div>
			)}

			{!readOnly && isPhone && pinnedActions && (
				<div className="mb-4 flex gap-2 empty:hidden">{pinnedActions(true)}</div>
			)}

			{children}
		</div>
	);
}

/** Gap between the parts of the row (`gap-2`). */
const ROW_GAP_PX = 8;

/** What a part of the row takes, gap included: nothing while it is empty. */
function widthOf(part: HTMLElement | null): number {
	const width = part?.getBoundingClientRect().width ?? 0;
	return width === 0 ? 0 : width + ROW_GAP_PX;
}
