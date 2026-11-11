import type { ReactNode } from "react";
import { t } from "@/i18n";
import { EditButton } from "./EditButton";

interface DetailSectionProps {
	title: string;
	/** Optional count next to the title. */
	count?: number;
	/** Opens this section's edit dialog; draws the standard "Editar" button (hidden when read-only). */
	onEdit?: () => void;
	/** Another control on the title's row, e.g. an add button. Drawn after "Editar". */
	action?: ReactNode;
	children: ReactNode;
}

/**
 * A card section of a record page, shared by every portal: title on the left, "Editar" and other
 * actions on the right, tighter padding on phones.
 */
export function DetailSection({
	title,
	count,
	onEdit,
	action,
	children,
}: Readonly<DetailSectionProps>) {
	return (
		<section className="mb-4 rounded-xl border border-border bg-surface p-4 sm:mb-6 sm:p-6">
			<div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
				<h2 className="min-w-0 text-base font-semibold text-on-surface">
					{title}
					{count != null && ` (${count})`}
				</h2>
				{(onEdit || action) && (
					<div className="flex shrink-0 items-center gap-1">
						{onEdit && (
							<EditButton
								onClick={onEdit}
								ariaLabel={t("common.editSection", { section: title.toLowerCase() })}
							/>
						)}
						{action}
					</div>
				)}
			</div>
			{children}
		</section>
	);
}
