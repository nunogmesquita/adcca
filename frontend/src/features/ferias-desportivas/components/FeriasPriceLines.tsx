import { t } from "@/i18n";
import { money } from "@/utils/money";
import type { FeriasPricing } from "../feriasPricing";

/** What a booking's price is made of: the whole edition, or full weeks and single days. */
export function FeriasPriceLines({ pricing }: Readonly<{ pricing: FeriasPricing }>) {
	const { fullEdition, total, fullWeeks, weekPrice, individualDays, dayPrice } = pricing;
	return (
		<>
			{fullEdition && (
				<div className="flex justify-between text-sm">
					<span>{t("ferias.stepDaySelect.fullEdition")}</span>
					<span>{money(total)}</span>
				</div>
			)}
			{fullWeeks > 0 && (
				<div className="flex justify-between text-sm">
					<span>{t("ferias.stepDaySelect.fullWeeks", { count: String(fullWeeks) })}</span>
					<span>{money(fullWeeks * (weekPrice ?? 0))}</span>
				</div>
			)}
			{individualDays > 0 && (
				<div className="flex justify-between text-sm">
					<span>{t("ferias.stepDaySelect.individualDays", { count: String(individualDays) })}</span>
					<span>{money(individualDays * dayPrice)}</span>
				</div>
			)}
		</>
	);
}
