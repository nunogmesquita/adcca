import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";
import { ccValidityIssue } from "@/utils/ccValidity";
import { formatDate } from "@/utils/dateUtils";

/**
 * Non-blocking hint under a CC validity input: the CC is already expired, or expires before the
 * active season ends. Renders nothing otherwise.
 */
export function CcValidityWarning({
	ccValidity,
}: Readonly<{ ccValidity: string | null | undefined }>) {
	const { endDate } = useActiveSeason();
	const issue = ccValidityIssue(ccValidity, endDate);
	if (!issue) return null;

	return (
		<p role="status" className="mt-1 text-xs text-status-warning-text">
			{issue === "expired"
				? t("common.ccValidityExpired")
				: t("common.ccValidityBeforeSeasonEnd", { date: formatDate(endDate ?? "") })}
		</p>
	);
}
