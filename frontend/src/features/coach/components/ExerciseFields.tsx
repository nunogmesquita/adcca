import { type UploadedDiagram, UT_PARTS } from "@/api/coachLibrary";
import { Field } from "@/components/form/Field";
import { SelectField } from "@/components/form/SelectField";
import { TextAreaField } from "@/components/form/TextAreaField";
import { t } from "@/i18n";
import {
	type ExerciseForm,
	exerciseVolume,
	numberProblem,
	rangeProblem,
	toExerciseInput,
} from "../library/exerciseForm";
import { areaPerPlayer, playersInRelation, workRest } from "../library/exerciseNumbers";
import { DiagramField } from "./DiagramField";
import { ExerciseTags } from "./ExerciseTags";

interface ExerciseFieldsProps {
	readonly form: ExerciseForm;
	readonly onChange: (form: ExerciseForm) => void;
	readonly upload: (file: File) => Promise<UploadedDiagram>;
	readonly disabled?: boolean;
	/** The futsal referencial and numerical relations; other sports leave them out. */
	readonly futsal?: boolean;
	/** The part of the training and the load are only said when the exercise is in a training. */
	readonly inTraining?: boolean;
}

/** Everything that describes an exercise, as the library and the training plan both edit it. */
export function ExerciseFields({
	form,
	onChange,
	upload,
	disabled,
	futsal = true,
	inTraining = false,
}: ExerciseFieldsProps) {
	const set = <K extends keyof ExerciseForm>(key: K, value: ExerciseForm[K]) =>
		onChange({ ...form, [key]: value });
	const input = toExerciseInput(form);
	const volume = exerciseVolume(input);
	const players = input.players ?? playersInRelation(form.numericalRelation);
	const area = areaPerPlayer(input.details.lengthMeters, input.details.widthMeters, players);
	const ratio = workRest(input.durationMinutes, input.restSeconds);
	const numeric = (
		key:
			| "players"
			| "playersMax"
			| "durationMinutes"
			| "repetitions"
			| "restSeconds"
			| "lengthMeters"
			| "widthMeters",
		label: string,
	) => (
		<Field
			label={label}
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
			<Field
				label={t("coach.library.fields.name")}
				value={form.name}
				required
				maxLength={160}
				colSpan={2}
				onChange={(v) => set("name", v)}
			/>
			{inTraining && (
				<>
					<SelectField
						label={t("coach.library.fields.part")}
						value={form.part}
						disabled={disabled}
						options={UT_PARTS.map((part) => ({
							value: part,
							label: t(`coach.library.part.${part}`),
						}))}
						onChange={(v) => set("part", v as ExerciseForm["part"])}
					/>
					{numeric("durationMinutes", t("coach.library.fields.durationMinutes"))}
					{numeric("repetitions", t("coach.library.fields.repetitions"))}
					{numeric("restSeconds", t("coach.library.fields.restSeconds"))}
					<p className="col-span-full text-sm text-text-light" aria-live="polite">
						{[
							volume > 0 && t("coach.library.volume", { minutes: String(volume) }),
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
				label={t("coach.library.fields.form")}
				value={form.form}
				maxLength={160}
				onChange={(v) => set("form", v)}
			/>
			<Field
				label={t("coach.library.fields.space")}
				value={form.space}
				maxLength={160}
				onChange={(v) => set("space", v)}
			/>
			{futsal && (
				<Field
					label={t("coach.library.details.numericalRelation")}
					value={form.numericalRelation}
					maxLength={40}
					placeholder="GR+3x2+GR"
					onChange={(v) => set("numericalRelation", v)}
				/>
			)}
			<div className="grid grid-cols-2 gap-4">
				{numeric("lengthMeters", t("coach.library.fields.lengthMeters"))}
				{numeric("widthMeters", t("coach.library.fields.widthMeters"))}
			</div>
			{area != null && (
				<p className="self-end pb-2 text-sm text-text-light">
					{t("coach.library.area", { area: String(area) })}
				</p>
			)}
			<TextAreaField
				wide
				label={t("coach.library.fields.constraints")}
				value={form.constraints}
				maxLength={4000}
				onChange={(v) => set("constraints", v)}
			/>
			<TextAreaField
				wide
				label={t("coach.library.fields.objectives")}
				value={form.objectives}
				maxLength={4000}
				onChange={(v) => set("objectives", v)}
			/>
			<TextAreaField
				wide
				rows={5}
				label={t("coach.library.fields.description")}
				value={form.description}
				maxLength={4000}
				onChange={(v) => set("description", v)}
			/>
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
					})
				}
			/>
		</div>
	);
}
