import type { UploadedDiagram } from "@/api/coachLibrary";
import { Field } from "@/components/form/Field";
import { TextAreaField } from "@/components/form/TextAreaField";
import { t } from "@/i18n";
import { minutesText } from "@/utils/duration";
import {
	durationProblem,
	type ExerciseForm,
	exerciseVolume,
	numberProblem,
	rangeProblem,
	toExerciseInput,
} from "../library/exerciseForm";
import { workRest } from "../library/exerciseNumbers";
import { DiagramField } from "./DiagramField";
import { ExerciseForWho } from "./ExerciseForWho";
import { ExerciseMaterialsField } from "./ExerciseMaterialsField";
import { ExerciseTags } from "./ExerciseTags";

interface ExerciseFieldsProps {
	readonly form: ExerciseForm;
	readonly onChange: (form: ExerciseForm) => void;
	readonly upload: (file: File) => Promise<UploadedDiagram>;
	readonly disabled?: boolean;
	/** The futsal referencial; other sports leave it out. */
	readonly futsal?: boolean;
	/**
	 * The load is only said when the exercise is in a training. Its part of the training is not
	 * asked: it is the section of the UT the exercise was added to.
	 */
	readonly inTraining?: boolean;
	/** False where the diagram is drawn or chosen beside the fields. */
	readonly diagram?: boolean;
}

/** Everything that describes an exercise, as the library and the training plan both edit it. */
export function ExerciseFields({
	form,
	onChange,
	upload,
	disabled,
	futsal = true,
	inTraining = false,
	diagram: withDiagram = true,
}: ExerciseFieldsProps) {
	const set = <K extends keyof ExerciseForm>(key: K, value: ExerciseForm[K]) =>
		onChange({ ...form, [key]: value });
	const input = toExerciseInput(form);
	const volume = exerciseVolume(input);
	const ratio = workRest(input.durationSeconds, input.restSeconds);
	const numeric = (
		key: "players" | "playersMax" | "repetitions" | "restSeconds",
		label: string,
	) => (
		<Field
			label={label}
			placeholder={t(`coach.library.placeholder.${key}`)}
			value={form[key]}
			digitsOnly
			maxLength={4}
			onChange={(v) => set(key, v)}
			validate={() =>
				!numberProblem(key, form[key]) && !(key === "playersMax" && rangeProblem(form))
			}
			errorMessage={t(`coach.library.problem.${key}`)}
		/>
	);

	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
			{futsal && (
				<ExerciseForWho details={form.details} onChange={(details) => set("details", details)} />
			)}
			<Field
				label={t("coach.library.fields.name")}
				placeholder={t("coach.library.placeholder.name")}
				value={form.name}
				required
				maxLength={160}
				colSpan={2}
				onChange={(v) => set("name", v)}
			/>
			{inTraining && (
				<>
					<Field
						label={t("coach.library.fields.duration")}
						placeholder={t("coach.library.placeholder.duration")}
						value={form.duration}
						maxLength={6}
						onChange={(v) => set("duration", v)}
						validate={() => !durationProblem(form.duration)}
						errorMessage={t("coach.library.problem.duration")}
					/>
					{numeric("repetitions", t("coach.library.fields.repetitions"))}
					{numeric("restSeconds", t("coach.library.fields.restSeconds"))}
					<p className="col-span-full text-sm text-text-light" aria-live="polite">
						{[
							volume > 0 && t("coach.library.volume", { minutes: minutesText(volume) }),
							ratio != null && t("coach.library.workRest", { ratio }),
						]
							.filter(Boolean)
							.join(" · ")}
					</p>
				</>
			)}
			<ExerciseTags
				details={form.details}
				onChange={(details) => set("details", details)}
				disabled={disabled}
				referencial={futsal}
			/>
			<div className="grid grid-cols-2 gap-4">
				{numeric("players", t("coach.library.fields.players"))}
				{numeric("playersMax", t("coach.library.fields.playersMax"))}
			</div>
			<Field
				label={t("coach.library.fields.space")}
				placeholder={t("coach.library.placeholder.space")}
				value={form.space}
				maxLength={160}
				onChange={(v) => set("space", v)}
			/>
			<ExerciseMaterialsField
				value={form.materials}
				onChange={(materials) => set("materials", materials)}
				disabled={disabled}
			/>
			<TextAreaField
				wide
				label={t("coach.library.fields.constraints")}
				placeholder={t("coach.library.placeholder.constraints")}
				value={form.constraints}
				maxLength={4000}
				onChange={(v) => set("constraints", v)}
			/>
			<TextAreaField
				wide
				label={t("coach.library.fields.objectives")}
				placeholder={t("coach.library.placeholder.objectives")}
				value={form.objectives}
				maxLength={4000}
				onChange={(v) => set("objectives", v)}
			/>
			<TextAreaField
				wide
				rows={5}
				label={t("coach.library.fields.description")}
				placeholder={t("coach.library.placeholder.description")}
				required
				value={form.description}
				maxLength={4000}
				onChange={(v) => set("description", v)}
			/>
			<TextAreaField
				wide
				label={t("coach.library.fields.feedback")}
				placeholder={t("coach.library.placeholder.feedback")}
				value={form.feedback}
				maxLength={4000}
				onChange={(v) => set("feedback", v)}
			/>
			{withDiagram && (
				<DiagramField
					value={
						form.diagramDocumentId
							? { documentId: form.diagramDocumentId, url: form.diagramUrl }
							: null
					}
					exerciseName={form.name}
					onUpload={upload}
					disabled={disabled}
					onChange={(diagram) =>
						onChange({
							...form,
							diagramDocumentId: diagram?.documentId ?? null,
							diagramUrl: diagram?.url ?? null,
							// Another image takes the place of what was drawn.
							drawing: null,
						})
					}
				/>
			)}
		</div>
	);
}
