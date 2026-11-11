import { t } from "@/i18n";

/** "5 atletas", or "3 de 5 atletas" when filters leave only some of them. */
export function resultCountLabel(shown: number, total: number | undefined, entity: string): string {
	if (total !== undefined && total !== shown) {
		return t("table.resultCountFiltered", {
			count: String(shown),
			total: String(total),
			entity,
		});
	}
	if (shown === 1) return t("table.resultCountOne");
	return t("table.resultCount", { count: String(shown), entity });
}
