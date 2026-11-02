import type { AssessmentProtocol } from "@/api/coachPhysical";
import { Field } from "@/components/form/Field";
import { t } from "@/i18n";

type TextKey = Exclude<keyof AssessmentProtocol, "frameRate">;

interface ProtocolFieldsProps {
	readonly value: AssessmentProtocol;
	readonly onChange: (next: AssessmentProtocol) => void;
}

/** How the session was run, folded away: only the sprints and jumps need it filled in. */
export function ProtocolFields({ value, onChange }: ProtocolFieldsProps) {
	const text = (key: TextKey, label: string) => (
		<Field
			label={label}
			value={value[key] ?? ""}
			maxLength={60}
			onChange={(next) => onChange({ ...value, [key]: next })}
		/>
	);
	return (
		<details className="rounded-lg border border-border bg-surface px-4 py-2">
			<summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-on-surface">
				{t("coach.physical.protocol.title")}
			</summary>
			<p className="text-xs text-text-light">{t("coach.physical.protocol.hint")}</p>
			<div className="grid grid-cols-1 gap-3 py-3 sm:grid-cols-2">
				{text("testVersion", t("coach.physical.protocol.testVersion"))}
				{text("startType", t("coach.physical.protocol.startType"))}
				{text("device", t("coach.physical.protocol.device"))}
				<Field
					label={t("coach.physical.protocol.frameRate")}
					type="number"
					value={value.frameRate?.toString() ?? ""}
					onChange={(next) => onChange({ ...value, frameRate: next === "" ? null : Number(next) })}
				/>
				{text("surface", t("coach.physical.protocol.surface"))}
				{text("footwear", t("coach.physical.protocol.footwear"))}
				{text("timeOfDay", t("coach.physical.protocol.timeOfDay"))}
			</div>
		</details>
	);
}
