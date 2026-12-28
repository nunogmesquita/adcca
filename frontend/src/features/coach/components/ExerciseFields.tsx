import { Field } from "@/components/form/Field";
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
import { ExerciseForWho } from "./ExerciseForWho";
import { ExerciseMaterialsField } from "./ExerciseMaterialsField";

interface ExerciseFieldsProps {
	readonly form: ExerciseForm;
	readonly onChange: (form: ExerciseForm) => void;
	readonly disabled?: boolean;
	/** Futsal says whether it is for field players or the goalkeeper. */
	readonly futsal?: boolean;
	/**
	 * The load is only said when the exercise is in a training. Its part of the training is not
	 * asked: it is the section of the UT the exercise was added to.
	 */
	readonly inTraining?: boolean;
}

/** What describes an exercise besides its diagram and texts, which sit beside these fields. */
export function ExerciseFields({
	form,
	onChange,
	disabled,
	futsal = true,
	inTraining = false,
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
		// The rows keep their own height: beside the tall drawing they would stretch to match it.
		<div className="grid grid-cols-1 content-start gap-4 sm:grid-cols-2">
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
			<div className="col-span-full grid grid-cols-2 gap-4 sm:grid-cols-3">
				{numeric("players", t("coach.library.fields.players"))}
				{numeric("playersMax", t("coach.library.fields.playersMax"))}
				<div className="col-span-2 sm:col-span-1">
					<Field
						label={t("coach.library.fields.space")}
						placeholder={t("coach.library.placeholder.space")}
						value={form.space}
						maxLength={160}
						onChange={(v) => set("space", v)}
					/>
				</div>
			</div>
			<ExerciseMaterialsField
				value={form.materials}
				onChange={(materials) => set("materials", materials)}
				disabled={disabled}
			/>
		</div>
	);
}
