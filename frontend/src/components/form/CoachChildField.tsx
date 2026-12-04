import type { Coach } from "@/api/coaches";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import { CoachTypeahead } from "./CoachTypeahead";

interface CoachChildFieldProps {
	/** The athlete's gender, for the wording. */
	readonly gender: string;
	readonly coach: Coach | null;
	readonly onChange: (coach: Coach | null) => void;
	/** Under a section with the same title, the label is only read by screen readers. */
	readonly hideLabel?: boolean;
}

/**
 * Picks the coach whose son or daughter the athlete is. Choosing one links them when the athlete
 * is created and gives the guardian the coach-child discount.
 */
export function CoachChildField({
	gender,
	coach,
	onChange,
	hideLabel = false,
}: CoachChildFieldProps) {
	return (
		<div className="space-y-2">
			<p className={hideLabel ? "sr-only" : "text-label text-on-surface-variant"}>
				{t(`gendered.${genderKey(gender)}.coachChildLabel`)}
			</p>
			<CoachTypeahead value={coach} onSelect={onChange} onClear={() => onChange(null)} />
			<p className="text-body-sm text-text-muted">{t("components.coachChild.hint")}</p>
		</div>
	);
}
