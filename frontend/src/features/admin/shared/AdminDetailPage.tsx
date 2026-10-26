import type { ReactNode } from "react";
import { ActionMenu, Avatar, Button, type MenuAction } from "@/components/ui";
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
	editing?: boolean;
	onEdit?: () => void;
	onCancelEdit?: () => void;
	onSave?: () => void;
	onDelete?: () => void;
	/** Label of the [onDelete] button; "Eliminar" by default, "Arquivar" for records that archive. */
	deleteLabel?: string;
	/** Menu icon for [onDelete]; "archive" for records that archive. */
	deleteIcon?: string;
	saving?: boolean;
	extraActions?: ReactNode;
	/**
	 * The same extra actions as menu items. Below laptop width they and delete fold into one
	 * "more" button next to Edit, so the actions never crowd the title.
	 */
	menuActions?: MenuAction[];
	error?: string | null;
	children: ReactNode;
}

/**
 * Shared layout wrapper for all admin detail pages.
 * Provides consistent back link, action buttons, avatar header, and error display.
 */
export function AdminDetailPage({
	backLabel,
	onBack,
	title,
	subtitle,
	avatarInitial,
	avatarContent,
	editing = false,
	onEdit,
	onCancelEdit,
	onSave,
	onDelete,
	deleteLabel = t("common.delete"),
	deleteIcon = "delete",
	saving = false,
	extraActions,
	menuActions,
	error,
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
		<div className="max-w-4xl">
			{/* Back + Actions */}
			<div className="mb-6 flex flex-wrap items-center justify-between gap-2">
				{!editing ? (
					<Button variant="ghost" onClick={onBack}>
						← {backLabel}
					</Button>
				) : (
					<Button variant="ghost" onClick={onCancelEdit}>
						← {t("common.cancelEdit")}
					</Button>
				)}
				{!readOnly && !editing && folded && (
					<div className="flex gap-2">
						{onEdit && <Button onClick={onEdit}>{t("common.edit")}</Button>}
						<ActionMenu label={t("table.moreActions")} actions={foldedActions} />
					</div>
				)}
				{!readOnly && !editing && !folded && (
					<div className="flex flex-wrap gap-2">
						{extraActions}
						{onEdit && <Button onClick={onEdit}>{t("common.edit")}</Button>}
						{onDelete && (
							<Button variant="danger" onClick={onDelete}>
								{deleteLabel}
							</Button>
						)}
					</div>
				)}
				{!readOnly && editing && (
					<div className="flex gap-2">
						{onSave && (
							<Button onClick={onSave} loading={saving} loadingText={t("common.saving")}>
								{t("common.save")}
							</Button>
						)}
					</div>
				)}
			</div>

			{error && <p className="mb-4 text-sm text-primary">{error}</p>}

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
