import type { EquipmentItem, KitGroupResponse } from "@/api/equipment";
import { QuantityStepper, SizeSelect } from "@/components/form";
import { t } from "@/i18n";
import { kitLabel } from "@/utils/kitLabel";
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
									{kitLabel(kit.name)}
								</span>
								<span className="text-xs text-text-light">{money(kit.price)}</span>
							</div>
							<QuantityStepper
								label={kitLabel(kit.name)}
								value={line.quantity}
								max={99}
								onChange={(quantity) => update(kit.name, { quantity })}
							/>
						</div>
						{line.quantity > 0 && sizedItems.length > 0 && (
							<div className="grid gap-2 sm:grid-cols-2">
								{sizedItems.map((item) => (
									<div
										key={item.id}
										className="grid grid-cols-[1fr_7rem] items-center gap-2 text-xs text-text-light"
									>
										<span>
											{(kit.itemQuantities[item.id] ?? 1) > 1 && `${kit.itemQuantities[item.id]}× `}
											{item.name}
										</span>
										<SizeSelect
											label={t("admin.equipment.kitSizeAriaLabel", {
												item: item.name,
												name: kit.name,
											})}
											sizes={item.availableSizes ?? []}
											value={line.sizes[item.id] ?? ""}
											onChange={(size) => {
												const { [item.id]: _, ...others } = line.sizes;
												update(kit.name, {
													sizes: size ? { ...others, [item.id]: size } : others,
												});
											}}
										/>
									</div>
								))}
							</div>
						)}
					</div>
				);
			})}
		</div>
	);
}
