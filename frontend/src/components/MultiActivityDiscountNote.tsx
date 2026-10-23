import { Alert } from "@/components/ui";
import { useSchedulesContent } from "@/hooks/useSchedulesContent";
import { t } from "@/i18n";
import { formatPercent } from "@/utils/formatPercent";

/**
 * The discount for athletes in more than one activity, as set by the admin under Definições →
 * Descontos. Waits for that setting to load rather than flashing a default percentage.
 */
export function MultiActivityDiscountNote({ className = "" }: Readonly<{ className?: string }>) {
	const { content, loading } = useSchedulesContent();
	if (loading || content.multiActivityDiscount <= 0) return null;
	return (
		<Alert tone="info" className={className}>
			<p className="font-semibold">
				{t("components.multiActivityDiscount.lead", {
					percent: formatPercent(content.multiActivityDiscount),
				})}{" "}
				<span className="font-normal">{t("components.multiActivityDiscount.rest")}</span>
			</p>
		</Alert>
	);
}
