import type { CoachKind } from "@/api/coaches";
import { t } from "@/i18n";

interface CoachKindFieldProps {
	value: CoachKind;
	onChange: (value: CoachKind) => void;
	/** Read-only text when false. */
	editing?: boolean;
	/** Groups the radios; unique per form on a page. */
	name?: string;
}

const KINDS: CoachKind[] = ["COACH", "STAFF"];

export function coachKindLabel(kind: CoachKind): string {
	return kind === "COACH" ? t("admin.coaches.form.kindCoach") : t("admin.coaches.form.kindStaff");
}

/** Whether the person is a coach (may have a login) or staff (never does). */
export function CoachKindField({
	value,
	onChange,
	editing = true,
	name = "coach-kind",
}: Readonly<CoachKindFieldProps>) {
	if (!editing) {
		return (
			<div>
				<p className="text-label mb-1 text-on-surface-variant">
					{t("admin.coaches.form.labelKind")}
				</p>
				<p className="text-body-md text-on-surface">{coachKindLabel(value)}</p>
			</div>
		);
	}

	return (
		<fieldset>
			<legend className="text-label mb-1 text-on-surface-variant">
				{t("admin.coaches.form.labelKind")}
			</legend>
			<div className="flex flex-wrap gap-x-4 gap-y-2">
				{KINDS.map((kind) => (
					<label
						key={kind}
						className="flex cursor-pointer items-center gap-2 text-sm text-on-surface"
					>
						<input
							type="radio"
							name={name}
							value={kind}
							checked={value === kind}
							onChange={() => onChange(kind)}
						/>
						{coachKindLabel(kind)}
					</label>
				))}
			</div>
		</fieldset>
	);
}
