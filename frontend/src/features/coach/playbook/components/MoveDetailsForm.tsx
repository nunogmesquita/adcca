import { useState } from "react";
import { type ExerciseSummary, fetchExercises, uploadDiagram } from "@/api/coachLibrary";
import type { MoveInput } from "@/api/coachMoves";
import type { Referencial } from "@/api/coachReferencial";
import { BulletListField } from "@/components/form/BulletListField";
import { MultiSelectChips } from "@/components/ui/MultiSelectChips";
import { t } from "@/i18n";
import { FUTSAL } from "@/utils/sportRules";
import { DiagramField } from "../../components/DiagramField";
import { LibraryPicker } from "../../components/LibraryPicker";

/** The systems a coach usually draws for; any other short name can be typed. */
const TACTICS = ["GR+3x1", "GR+4x0", "5x4"];

interface MoveDetailsFormProps {
	readonly value: MoveInput;
	readonly onChange: (value: MoveInput) => void;
	readonly referencial: Referencial | null;
	/** Names of the linked exercises, by id. */
	readonly exerciseNames: Record<string, string>;
	readonly onExerciseName: (id: string, name: string) => void;
	readonly imageUrl: string | null;
	readonly onImageUrl: (url: string | null) => void;
}

const input = "min-h-11 w-full rounded-lg border border-outline bg-surface px-3 text-base";
const labelClass = "flex flex-col gap-1.5 text-sm font-semibold text-on-surface";

/** What a move is about, beside its drawing: name, momento, system, key points, princípios, exercises. */
export function MoveDetailsForm({
	value,
	onChange,
	referencial,
	exerciseNames,
	onExerciseName,
	imageUrl,
	onImageUrl,
}: MoveDetailsFormProps) {
	const [picking, setPicking] = useState(false);
	const set = (patch: Partial<MoveInput>) => onChange({ ...value, ...patch });
	const principleName = (code: string) =>
		referencial?.principles.find((p) => p.code === code)?.name ?? code;

	return (
		<div className="flex flex-col gap-5">
			<label className={labelClass}>
				{t("coach.moves.fields.title")}
				<input
					className={input}
					required
					maxLength={120}
					value={value.title}
					onChange={(e) => set({ title: e.target.value })}
				/>
			</label>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<label className={labelClass}>
					{t("coach.moves.fields.moment")}
					<select
						className={input}
						required
						value={value.moment}
						onChange={(e) => set({ moment: e.target.value })}
					>
						<option value="">{t("coach.moves.fields.momentPick")}</option>
						{referencial?.moments.map((m) => (
							<option key={m.code} value={m.code}>
								{m.name}
							</option>
						))}
					</select>
				</label>
				<label className={labelClass}>
					{t("coach.moves.fields.tactic")}
					<input
						className={input}
						list="move-tactics"
						maxLength={20}
						placeholder={t("coach.moves.fields.noTactic")}
						value={value.tactic ?? ""}
						onChange={(e) => set({ tactic: e.target.value || null })}
					/>
					<datalist id="move-tactics">
						{TACTICS.map((tactic) => (
							<option key={tactic} value={tactic} />
						))}
					</datalist>
				</label>
			</div>

			<BulletListField
				label={t("coach.moves.fields.keyPoints")}
				value={value.keyPoints}
				onChange={(keyPoints) => set({ keyPoints })}
				maxItems={6}
				showLabel
				addLabel={t("coach.moves.fields.addKeyPoint")}
				itemLabel={t("coach.moves.fields.keyPoint")}
			/>

			{referencial ? (
				<MultiSelectChips
					label={t("coach.moves.fields.principles")}
					options={referencial.principles.map((p) => p.code)}
					selected={value.principles}
					onChange={(principles) => set({ principles: principles.slice(0, 4) })}
					labelOf={principleName}
				/>
			) : null}

			<section aria-labelledby="move-exercises" className="flex flex-col gap-2">
				<h2 id="move-exercises" className="text-sm font-semibold text-on-surface">
					{t("coach.moves.fields.exercises")}
				</h2>
				{value.exerciseIds.length > 0 ? (
					<ul className="flex flex-col gap-1.5">
						{value.exerciseIds.map((id) => {
							const name = exerciseNames[id] ?? "…";
							return (
								<li
									key={id}
									className="flex items-center justify-between gap-2 rounded-lg bg-surface-container px-3 py-1.5 text-sm"
								>
									<span>{name}</span>
									<button
										type="button"
										aria-label={t("coach.moves.fields.removeExercise", { name })}
										onClick={() => set({ exerciseIds: value.exerciseIds.filter((e) => e !== id) })}
										className="inline-flex size-9 items-center justify-center rounded-md text-on-surface-variant hover:bg-surface-container-high"
									>
										<svg
											viewBox="0 0 24 24"
											width="16"
											height="16"
											fill="none"
											stroke="currentColor"
											strokeWidth="2"
											aria-hidden="true"
										>
											<path d="M6 6l12 12M18 6L6 18" />
										</svg>
									</button>
								</li>
							);
						})}
					</ul>
				) : null}
				{value.exerciseIds.length < 6 ? (
					<button
						type="button"
						onClick={() => setPicking(true)}
						className="self-start min-h-10 text-sm font-semibold text-primary"
					>
						{t("coach.moves.fields.addExercise")}
					</button>
				) : null}
			</section>

			<section className="flex flex-col gap-1.5">
				<DiagramField
					value={
						value.imageDocumentId ? { documentId: value.imageDocumentId, url: imageUrl } : null
					}
					exerciseName={value.title}
					onUpload={uploadDiagram}
					onChange={(diagram) => {
						set({ imageDocumentId: diagram?.documentId ?? null });
						onImageUrl(diagram?.url ?? null);
					}}
				/>
				<p className="text-sm text-on-surface-variant">{t("coach.moves.fields.imageHint")}</p>
			</section>

			{picking ? (
				<LibraryPicker
					search={(filters) => fetchExercises({ ...filters, sport: FUTSAL })}
					onClose={() => setPicking(false)}
					onPick={(exercise: ExerciseSummary) => {
						onExerciseName(exercise.id, exercise.name);
						if (!value.exerciseIds.includes(exercise.id)) {
							set({ exerciseIds: [...value.exerciseIds, exercise.id] });
						}
						setPicking(false);
					}}
				/>
			) : null}
		</div>
	);
}
