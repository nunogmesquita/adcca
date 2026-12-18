import { t } from "@/i18n";
import { HOLIDAY_CLASSES } from "../calendar/eventStyle";

/** The small "Feriado" band over what still happens on a national holiday. */
export function HolidayStrip() {
	return (
		<span className={`block px-1 py-0.5 text-center text-xs font-semibold ${HOLIDAY_CLASSES}`}>
			{t("coach.yearPlan.holiday")}
		</span>
	);
}
