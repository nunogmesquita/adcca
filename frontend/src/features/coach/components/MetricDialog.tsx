import { useState } from "react";
import type { Metric, MetricInput } from "@/api/coachPhysical";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Field } from "@/components/form/Field";
import { TextAreaField } from "@/components/form/TextAreaField";
import { FormDialog } from "@/components/ui/FormDialog";
import { t } from "@/i18n";

interface MetricDialogProps {
	/** The test being changed; left out for a new one. */
	readonly metric?: Metric;
	readonly onSave: (input: MetricInput) => Promise<void>;
	readonly onClose: () => void;
}

/** The words that explain a test, each its own box. */
const WORDS = ["purpose", "steps", "material", "expected"] as const;

/** Adds a test to the club's list, or changes one: what it is called, its unit and how it is run. */
export function MetricDialog({ metric, onSave, onClose }: MetricDialogProps) {
	const [name, setName] = useState(metric?.name ?? "");
	const [unit, setUnit] = useState(metric?.unit ?? "");
	const [higher, setHigher] = useState(metric?.higherIsBetter ?? true);
	const [words, setWords] = useState({
		purpose: metric?.purpose ?? "",
		steps: metric?.steps ?? "",
		material: metric?.material ?? "",
		expected: metric?.expected ?? "",
	});

	const save = () =>
		onSave({
			name: name.trim(),
			unit: unit.trim() || null,
			higherIsBetter: higher,
			purpose: words.purpose.trim() || null,
			steps: words.steps.trim() || null,
			material: words.material.trim() || null,
			expected: words.expected.trim() || null,
		});

	return (
		<FormDialog
			title={t(metric ? "coach.physical.metric.editTitle" : "coach.physical.metric.title")}
			submitLabel={t(metric ? "coach.physical.metric.saveEdit" : "coach.physical.metric.save")}
			submitDisabled={!name.trim()}
			onSubmit={save}
			onClose={onClose}
		>
			<p className="text-sm text-text-light">{t("coach.physical.metric.hint")}</p>
			<Field
				label={t("coach.physical.metric.name")}
				value={name}
				required
				maxLength={80}
				onChange={setName}
			/>
			<Field
				label={t("coach.physical.metric.unit")}
				value={unit}
				maxLength={20}
				onChange={setUnit}
			/>
			<CheckboxField
				label={t("coach.physical.metric.higher")}
				checked={higher}
				onChange={setHigher}
			/>
			{WORDS.map((word) => (
				<TextAreaField
					key={word}
					label={t(`coach.physical.metric.${word}`)}
					placeholder={word === "steps" ? t("coach.physical.metric.stepsHint") : undefined}
					value={words[word]}
					rows={word === "steps" ? 4 : 2}
					maxLength={2000}
					onChange={(text) => setWords((now) => ({ ...now, [word]: text }))}
				/>
			))}
		</FormDialog>
	);
}
