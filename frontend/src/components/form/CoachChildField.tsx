import type { Coach } from "@/api/coaches";
import { t } from "@/i18n";
import { CoachTypeahead } from "./CoachTypeahead";

interface CoachChildFieldProps {
	readonly coach: Coach | null;
	readonly onChange: (coach: Coach | null) => void;
}

/**
 * Picks the coach whose son or daughter the athlete is. Choosing one links them when the athlete
 * is created and gives the guardian the coach-child discount.
 */
export function CoachChildField({ coach, onChange }: CoachChildFieldProps) {
	return (
		<div className="space-y-2">
			<p className="text-label text-on-surface-variant">{t("components.coachChild.label")}</p>
			<CoachTypeahead value={coach} onSelect={onChange} onClear={() => onChange(null)} />
			<p className="text-body-sm text-text-muted">{t("components.coachChild.hint")}</p>
		</div>
	);
}
