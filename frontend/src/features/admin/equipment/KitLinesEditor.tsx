import type { EquipmentItem, KitGroupResponse } from "@/api/equipment";
import { t } from "@/i18n";
import { toQuantity } from "@/utils/quantity";
import { type KitLine, kitItemsOf } from "./kitLines";

interface KitLinesEditorProps {
	kits: KitGroupResponse[];
	catalog: EquipmentItem[];
	lines: KitLine[];
	onChange: (lines: KitLine[]) => void;
}

/** One row per kit: how many are ordered and, for each, the size of its sized items. */
export function KitLinesEditor({ kits, catalog, lines, onChange }: Readonly<KitLinesEditorProps>) {
	function update(kitName: string, patch: Partial<KitLine>) {
		onChange(lines.map((line) => (line.kitName === kitName ? { ...line, ...patch } : line)));
	}

	return (
		<div className="space-y-2">
			{kits.map((kit) => {
				const line = lines.find((l) => l.kitName === kit.name);
				if (!line) return null;
				const sizedItems = kitItemsOf(kit, catalog).filter((item) => item.availableSizes?.length);
				return (
					<div key={kit.name} className="rounded-lg border border-border p-2 space-y-2">
						<div className="flex items-center gap-3">
							<div className="flex-1 min-w-0">
								<span className="text-sm font-medium text-on-surface block">
									{t("admin.equipment.kitPrefix", { name: kit.name })}
								</span>
								<span className="text-xs text-text-light">
									{t("common.currency.eur", { amount: kit.price.toFixed(2) })}
								</span>
							</div>
							<input
								type="number"
								min={0}
								max={99}
								step={1}
								value={line.quantity}
								onChange={(e) => update(kit.name, { quantity: toQuantity(e.target.value, 99) })}
								className="w-14 rounded border border-border bg-surface px-2 py-1 text-center text-sm"
								aria-label={t("admin.equipment.kitQtyAriaLabel", { name: kit.name })}
							/>
						</div>
						{line.quantity > 0 && sizedItems.length > 0 && (
							<div className="flex flex-wrap gap-2 pl-1">
								{sizedItems.map((item) => (
									<label key={item.id} className="flex items-center gap-1 text-xs text-text-light">
										{item.name}
										<select
											value={line.sizes[item.id] ?? ""}
											onChange={(e) => {
												const sizes = { ...line.sizes };
												if (e.target.value) sizes[item.id] = e.target.value;
												else delete sizes[item.id];
												update(kit.name, { sizes });
											}}
											className="rounded border border-border bg-surface px-2 py-1 text-xs"
											aria-label={t("admin.equipment.kitSizeAriaLabel", {
												item: item.name,
												name: kit.name,
											})}
										>
											<option value="">{t("equipment.stepItems.sizePlaceholder")}</option>
											{item.availableSizes?.map((s) => (
												<option key={s} value={s}>
													{s}
												</option>
											))}
										</select>
									</label>
								))}
							</div>
						)}
					</div>
				);
			})}
		</div>
	);
}
