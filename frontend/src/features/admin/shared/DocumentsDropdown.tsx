import { useState } from "react";
import { Button, Icon, type MenuAction } from "@/components/ui";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { t } from "@/i18n";

export interface DocumentsDropdownItem {
	key: string;
	label: string;
	count: number;
	onClick: () => void;
}

/** The same documents as menu items, for the phone "more" menu. */
export function documentMenuActions(items: DocumentsDropdownItem[]): MenuAction[] {
	return items
		.filter((item) => item.count > 0)
		.map((item) => ({
			key: `documents-${item.key}`,
			label: `${item.label} (${item.count})`,
			icon: "folder_zip",
			onSelect: item.onClick,
		}));
}

interface DocumentsDropdownProps {
	items: DocumentsDropdownItem[];
}

/**
 * Click-to-open dropdown grouping document-related bulk actions
 * (Modelo 2, Exame Médico, Fotos, Cartão de Cidadão, ...) under one button.
 * The button is always there, so the header does not shift while the list loads; with nothing
 * to download yet, the menu says so.
 */
export function DocumentsDropdown({ items }: Readonly<DocumentsDropdownProps>) {
	const [open, setOpen] = useState(false);
	useEscapeKey(open, () => setOpen(false));

	const visibleItems = items.filter((item) => item.count > 0);

	return (
		<div className="relative">
			<Button variant="outline" onClick={() => setOpen((prev) => !prev)} aria-expanded={open}>
				{t("admin.documentsDropdown.label")}
				<Icon name={open ? "expand_less" : "expand_more"} />
			</Button>
			{open && (
				<>
					<button
						type="button"
						className="fixed inset-0 z-40 cursor-default"
						onClick={() => setOpen(false)}
						aria-label={t("common.close")}
					/>
					<div className="absolute left-0 top-full z-50 mt-1 min-w-56 sm:left-auto sm:right-0 overflow-hidden rounded-lg border border-border bg-surface py-1 shadow-lg">
						{visibleItems.length === 0 && (
							<p className="px-3 py-2 text-sm text-text-light">
								{t("admin.documentsDropdown.empty")}
							</p>
						)}
						{visibleItems.map((item) => (
							<button
								type="button"
								key={item.key}
								onClick={() => {
									setOpen(false);
									item.onClick();
								}}
								className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-start text-sm text-on-surface hover:bg-bg-light"
							>
								<span className="truncate">{item.label}</span>
								<span className="text-xs text-text-light">({item.count})</span>
							</button>
						))}
					</div>
				</>
			)}
		</div>
	);
}
