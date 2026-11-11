import { useState } from "react";
import { t } from "@/i18n";
import { ICONS, Icon } from "./Icon";

interface MultiSelectFilterProps {
	id: string;
	label: string;
	options: { key: string; label: string }[];
	selected: Set<string>;
	onChange: (next: Set<string>) => void;
}

export function MultiSelectFilter({
	id,
	label,
	options,
	selected,
	onChange,
}: Readonly<MultiSelectFilterProps>) {
	const [open, setOpen] = useState(false);

	function toggle(key: string) {
		const next = new Set(selected);
		if (next.has(key)) next.delete(key);
		else next.add(key);
		onChange(next);
	}

	const displayLabel = getDisplayLabel(selected, options);

	return (
		<div className="relative">
			<span className="mb-1 block text-xs font-medium text-text-light">{label}</span>
			<button
				type="button"
				id={id}
				aria-expanded={open}
				onClick={() => setOpen(!open)}
				className="flex min-h-11 min-w-40 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-on-surface md:h-9 md:min-h-0 pointer-coarse:min-h-11"
			>
				<span className="truncate">{displayLabel}</span>
				<Icon name={open ? ICONS.collapse : ICONS.expand} size={16} className="text-text-light" />
			</button>
			{open && (
				<>
					<button
						type="button"
						className="fixed inset-0 z-40 cursor-default"
						onClick={() => setOpen(false)}
						aria-label={t("common.close")}
					/>
					<div className="absolute left-0 top-full z-50 mt-1 max-h-60 min-w-45 overflow-y-auto rounded-lg border border-border bg-surface py-1 shadow-lg">
						{options.map((opt) => {
							const isChecked = selected.has(opt.key);
							return (
								<button
									type="button"
									key={opt.key}
									onClick={() => toggle(opt.key)}
									className="flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-start text-sm hover:bg-bg-light"
								>
									<span
										className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${isChecked ? "border-primary bg-primary text-white" : "border-border bg-surface"}`}
									>
										{isChecked && <Icon name={ICONS.check} size={12} />}
									</span>
									<span className="truncate">{opt.label}</span>
								</button>
							);
						})}
					</div>
				</>
			)}
		</div>
	);
}

function getDisplayLabel(selected: Set<string>, options: { key: string; label: string }[]): string {
	if (selected.size === 0)
		return t("components.multiSelectFilter.allCount", { count: options.length });
	if (selected.size === 1)
		return (
			options.find((o) => o.key === [...selected][0])?.label ??
			t("components.multiSelectFilter.oneSelected", { count: 1 })
		);
	return t("components.multiSelectFilter.multipleSelected", { count: selected.size });
}
