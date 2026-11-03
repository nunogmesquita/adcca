import { t } from "@/i18n";
import type { DiagramEditor } from "../useDiagramEditor";
import { CourtDiagram } from "./CourtDiagram";

/** The steps of a move side by side: pick one to draw it, add the next, and write what happens in it. */
export function StepStrip({
	editor,
	max,
}: {
	readonly editor: DiagramEditor;
	readonly max: number;
}) {
	const { steps, current } = editor;
	const frame = steps[current];
	return (
		<section aria-labelledby="move-steps">
			<div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
				<h2 id="move-steps" className="text-base font-semibold text-navy dark:text-on-surface">
					{t("coach.moves.editor.steps")}
				</h2>
				<span className="text-sm text-on-surface-variant">{t("coach.moves.editor.stepsHint")}</span>
			</div>
			<ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				{steps.map((step, index) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: steps are an ordered list with no id
					<li key={index}>
						<button
							type="button"
							aria-current={index === current ? "step" : undefined}
							onClick={() => editor.goTo(index)}
							className={`w-full rounded-lg bg-surface p-1.5 text-left ${
								index === current
									? "outline outline-2 outline-primary"
									: "border border-outline-variant"
							}`}
						>
							<CourtDiagram frame={step} className="rounded" />
							<span className="block px-1 pt-1.5 text-sm font-semibold">
								{t("coach.moves.editor.step", { step: index + 1 })}
							</span>
						</button>
					</li>
				))}
				{steps.length < max ? (
					<li>
						<button
							type="button"
							onClick={editor.addAfterCurrent}
							className="flex size-full min-h-24 items-center justify-center rounded-lg border-2 border-dashed border-outline px-2 text-sm font-semibold text-on-surface-variant hover:border-primary hover:text-primary"
						>
							{t("coach.moves.editor.addStep")}
						</button>
					</li>
				) : null}
			</ol>
			<div className="mt-3 flex flex-wrap items-end gap-3">
				<label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-semibold">
					{t("coach.moves.editor.note", { step: current + 1 })}
					<input
						className="min-h-11 rounded-lg border border-outline bg-surface px-3 text-base font-normal"
						maxLength={200}
						value={frame?.note ?? ""}
						onFocus={editor.checkpoint}
						onChange={(e) => editor.replace((f) => ({ ...f, note: e.target.value || null }))}
					/>
				</label>
				{steps.length > 1 ? (
					<button
						type="button"
						onClick={editor.removeCurrent}
						className="min-h-11 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-surface-container"
					>
						{t("coach.moves.editor.removeStep")}
					</button>
				) : null}
			</div>
		</section>
	);
}
