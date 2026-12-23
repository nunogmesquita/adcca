import { TextAreaField } from "@/components/form/TextAreaField";
import { t } from "@/i18n";
import type { ExerciseForm } from "../library/exerciseForm";

type TextKey = "description" | "objectives" | "constraints" | "feedback";

/** In the order a coach thinks them, with the room each one tends to need. */
const TEXTS: readonly { key: TextKey; rows: number; wide?: boolean }[] = [
	{ key: "description", rows: 8, wide: true },
	{ key: "objectives", rows: 6 },
	{ key: "constraints", rows: 6 },
	{ key: "feedback", rows: 5, wide: true },
];

interface ExerciseTextsProps {
	readonly form: ExerciseForm;
	readonly onChange: (form: ExerciseForm) => void;
}

/** What an exercise says in words. It sits under its diagram, where there is room to write. */
export function ExerciseTexts({ form, onChange }: ExerciseTextsProps) {
	return (
		<div className="col-span-full grid grid-cols-1 gap-4 sm:grid-cols-2">
			{TEXTS.map(({ key, rows, wide }) => (
				<TextAreaField
					key={key}
					wide={wide}
					rows={rows}
					required={key === "description"}
					label={t(`coach.library.fields.${key}`)}
					placeholder={t(`coach.library.placeholder.${key}`)}
					value={form[key]}
					maxLength={4000}
					onChange={(value) => onChange({ ...form, [key]: value })}
				/>
			))}
		</div>
	);
}
