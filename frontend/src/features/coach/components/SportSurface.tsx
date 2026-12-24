import { sportSurface } from "../sportSurfaces";

interface SportSurfaceProps {
	readonly sport: string;
	/** Positioning, size and colour (the lines use currentColor). */
	readonly className?: string;
}

/**
 * The court, floor, board or pool a sport is played on, in fine lines that draw themselves once.
 * Decorative: hidden from assistive technology, and still for those who asked for less motion.
 */
export function SportSurface({ sport, className = "" }: SportSurfaceProps) {
	const surface = sportSurface(sport);
	if (!surface) return null;
	return (
		<svg
			// Room above and below for the net posts, which stand outside the court.
			viewBox="0 -12 400 224"
			fill="none"
			stroke="currentColor"
			aria-hidden="true"
			focusable="false"
			className={className}
		>
			{surface.fill && (
				<path
					d={surface.fill}
					fill="currentColor"
					stroke="none"
					className="surface-fade opacity-55"
				/>
			)}
			{surface.lines.map(({ d, width, dashed }) =>
				dashed ? (
					<path key={d} d={d} strokeWidth={width} strokeDasharray="7 4" className="surface-fade" />
				) : (
					<path key={d} d={d} strokeWidth={width} pathLength={1} className="surface-draw" />
				),
			)}
		</svg>
	);
}
