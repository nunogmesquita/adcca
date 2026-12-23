import { MATERIAL_ITEMS, type MaterialItem } from "@/api/coachLibrary";
import type { DiagramFrame } from "@/api/coachMoves";
import type { ExerciseForm } from "./exerciseForm";

/** How many of each material a drawing has; the balls on the court count too. */
export function drawnMaterials(drawing: DiagramFrame | null): Map<MaterialItem, number> {
	const counts = new Map<MaterialItem, number>();
	for (const item of drawing?.items ?? []) {
		const material = item.kind === "BALL" ? "BOLAS" : item.material;
		if (material) counts.set(material, (counts.get(material) ?? 0) + 1);
	}
	return counts;
}

/**
 * The material list after the drawing changed: what goes on the court goes on the list, and off it
 * again. Whatever the coach changed by hand, another number or an item taken off, stays as they left it.
 */
export function followDrawing(
	materials: ExerciseForm["materials"],
	before: DiagramFrame | null,
	after: DiagramFrame | null,
): ExerciseForm["materials"] {
	const had = drawnMaterials(before);
	const has = drawnMaterials(after);
	return MATERIAL_ITEMS.flatMap((item) => {
		const listed = materials.find((m) => m.item === item);
		const [old, now] = [had.get(item) ?? 0, has.get(item) ?? 0];
		const followed = listed ? Number(listed.quantity) === old : old === 0;
		if (old === now || !followed) return listed ? [listed] : [];
		return now > 0 ? [{ item, quantity: String(now) }] : [];
	});
}
