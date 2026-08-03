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
			<span
				className="inline-block rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700"
				title="Ativo"
			>
				{activeCount}
			</span>
			{suspendedCount > 0 && (
				<span
					className="inline-block rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700"
					title="Suspenso"
				>
					({suspendedCount})
				</span>
			)}
		</span>
	);
}
