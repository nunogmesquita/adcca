import type { ReactNode } from "react";
import { Alert, Button } from "@/components/ui";
import { t } from "@/i18n";

interface CatalogFormProps {
	readonly title: string;
	readonly saving: boolean;
	/** Why the last save failed. */
	readonly error: string | null;
	readonly canSave: boolean;
	readonly onSave: () => void;
	readonly onCancel: () => void;
	readonly children: ReactNode;
}

/** The form of an article or of a kit, shown in place of its list. */
export function CatalogForm({
	title,
	saving,
	error,
	canSave,
	onSave,
	onCancel,
	children,
}: CatalogFormProps) {
	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				if (canSave) onSave();
			}}
			className="space-y-4"
		>
			<h3 className="text-sm font-semibold text-on-surface">{title}</h3>
			{children}
			{error && <Alert>{error}</Alert>}
			<div className="flex justify-end gap-2 pt-2 border-t border-border">
				<Button variant="outline" size="sm" onClick={onCancel} disabled={saving}>
					{t("common.cancel")}
				</Button>
				<Button type="submit" size="sm" disabled={!canSave} loading={saving}>
					{t("common.save")}
				</Button>
			</div>
		</form>
	);
}
