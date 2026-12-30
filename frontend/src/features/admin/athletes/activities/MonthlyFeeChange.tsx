import { t } from "@/i18n";
import { money } from "@/utils/money";

interface MonthlyFeeChangeProps {
	readonly before: number;
	readonly after: number;
	/** From when, or why it stays as it is. */
	readonly notes?: readonly string[];
}

/** What the athlete pays a month, before and after: "25,00 € → 45,00 €, a partir da fatura de janeiro". */
export function MonthlyFeeChange({ before, after, notes = [] }: MonthlyFeeChangeProps) {
	const suffix = notes.map((note) => `, ${note}`).join("");
	if (after === 0) {
		return before === 0
			? t("admin.athletes.activities.changes.free")
			: `${t("admin.athletes.activities.changes.stops")}${suffix}`;
	}
	if (before === after) return `${money(after)}${suffix}`;
	return (
		<>
			{before > 0 && (
				<>
					{money(before)}{" "}
					<span role="img" aria-label={t("admin.athletes.activities.changes.becomes")}>
						→
					</span>{" "}
				</>
			)}
			<strong className="font-semibold">{money(after)}</strong>
			{suffix}
		</>
	);
}
