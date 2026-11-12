import type { EquipmentItem, KitGroupResponse } from "@/api/equipment";
import { QuantityStepper } from "@/components/form/QuantityStepper";
import { t } from "@/i18n";
import { money } from "@/utils/money";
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
								<span className="text-xs text-text-light">{money(kit.price)}</span>
							</div>
							<QuantityStepper
								label={t("admin.equipment.kitPrefix", { name: kit.name })}
								value={line.quantity}
								max={99}
								onChange={(quantity) => update(kit.name, { quantity })}
							/>
						</div>
						{line.quantity > 0 && sizedItems.length > 0 && (
							<div className="grid gap-2 sm:grid-cols-2">
								{sizedItems.map((item) => (
									<label
										key={item.id}
										className="grid grid-cols-[1fr_7rem] items-center gap-2 text-xs text-text-light"
									>
										<span>
											{(kit.itemQuantities[item.id] ?? 1) > 1 && `${kit.itemQuantities[item.id]}× `}
											{item.name}
										</span>
										<select
											value={line.sizes[item.id] ?? ""}
											onChange={(e) => {
												const sizes = { ...line.sizes };
												if (e.target.value) sizes[item.id] = e.target.value;
												else delete sizes[item.id];
												update(kit.name, { sizes });
											}}
											className="w-full rounded border border-border bg-surface px-2 py-1 text-xs pointer-coarse:min-h-11"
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
