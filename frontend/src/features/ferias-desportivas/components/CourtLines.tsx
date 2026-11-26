/**
 * The faint lines of a futsal court behind the poster band: the outline, halfway line, centre
 * circle and the two penalty arcs. Decoration only.
 */
export function CourtLines({ className = "" }: Readonly<{ className?: string }>) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 1440 760"
			preserveAspectRatio="xMidYMid slice"
			className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
		>
			<rect x="40" y="40" width="1360" height="680" />
			<line x1="720" y1="40" x2="720" y2="720" />
			<circle cx="720" cy="380" r="110" />
			<path d="M1400 200 A 180 180 0 0 0 1400 560" />
			<path d="M40 200 A 180 180 0 0 1 40 560" />
		</svg>
	);
}
