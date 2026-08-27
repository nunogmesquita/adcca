import { Badge } from "@/components/ui";
import { t } from "@/i18n";

interface AthleteCountBadgeProps {
	/** Number of active (non-suspended) athletes */
	activeCount: number;
	/** Number of suspended athletes */
	suspendedCount: number;
}

/**
 * Inline badge showing active athlete count (green) and suspended count (red).
 * Includes hover tooltips.
 * Only shows the red badge when suspendedCount > 0.
 */
export function AthleteCountBadge({
	activeCount,
	suspendedCount,
}: Readonly<AthleteCountBadgeProps>) {
	if (activeCount === 0 && suspendedCount === 0) {
		return <span className="text-text-light">0</span>;
	}

	return (
		<span className="inline-flex items-center gap-1">
			<Badge variant="green" title={t("admin.shared.statusActive")} className="px-2">
				{activeCount}
			</Badge>
			{suspendedCount > 0 && (
				<Badge variant="red" title={t("admin.shared.statusSuspended")} className="px-2">
					({suspendedCount})
				</Badge>
			)}
		</span>
	);
}
