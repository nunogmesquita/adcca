import { Badge } from "@/components/ui";

interface AthleteCountBadgeProps {
	/** Number of active (non-suspended) athletes */
	activeCount: number;
	/** Number of suspended athletes */
	suspendedCount: number;
}

/**
 * Inline badge showing active athlete count (green) and suspended count (red).
 * Includes hover tooltips: "Ativo" / "Suspenso".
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
			<Badge variant="green" title="Ativo" className="px-2">
				{activeCount}
			</Badge>
			{suspendedCount > 0 && (
				<Badge variant="red" title="Suspenso" className="px-2">
					({suspendedCount})
				</Badge>
			)}
		</span>
	);
}
