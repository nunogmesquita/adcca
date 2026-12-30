import type { ReactNode } from "react";
import { Button } from "@/components/ui";
import { t } from "@/i18n";

interface CatalogRowProps {
	readonly children: ReactNode;
	readonly onEdit: () => void;
	readonly onDelete: () => void;
}

/** An article or a kit in its list, with the buttons to change and delete it. */
export function CatalogRow({ children, onEdit, onDelete }: CatalogRowProps) {
	return (
		<div className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
			{children}
			<div className="flex gap-1">
				<Button size="sm" variant="ghost" onClick={onEdit}>
					{t("common.edit")}
				</Button>
				<Button size="sm" variant="danger" onClick={onDelete}>
					{t("common.delete")}
				</Button>
			</div>
		</div>
	);
}
