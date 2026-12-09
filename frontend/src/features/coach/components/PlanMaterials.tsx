import type { ExerciseMaterial } from "@/api/coachLibrary";
import { t } from "@/i18n";

interface PlanMaterialsProps {
	/** The training's material, as its exercises ask for it. */
	readonly materials: readonly ExerciseMaterial[];
	/** What was typed by hand before the exercises listed their material; shown, no longer edited. */
	readonly legacy?: string;
}

/** What to bring to the training, worked out from its exercises. */
export function PlanMaterials({ materials, legacy }: PlanMaterialsProps) {
	const typed = legacy?.trim();
	return (
		<section aria-label={t("coach.plan.material")} className="space-y-1.5">
			<h3 className="text-label text-on-surface-variant">{t("coach.plan.material")}</h3>
			{materials.length > 0 ? (
				<ul className="flex flex-wrap gap-1.5">
					{materials.map((m) => (
						<li
							key={m.item}
							className="rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-on-surface"
						>
							{t("coach.plan.materialCount", {
								count: String(m.quantity),
								item: t(`coach.library.material.item.${m.item}`),
							})}
						</li>
					))}
				</ul>
			) : (
				<p className="text-sm text-text-light">{t("coach.plan.materialNone")}</p>
			)}
			{typed && (
				<p className="whitespace-pre-line text-xs text-text-light">
					{t("coach.plan.materialLegacy", { text: typed })}
				</p>
			)}
		</section>
	);
}
