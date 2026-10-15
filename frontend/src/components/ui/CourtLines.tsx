interface CourtLinesProps {
	/** Positioning, size and colour (the lines use currentColor), e.g. "absolute right-0 text-white/15". */
	readonly className?: string;
}

// Futsal court, 40 × 20 m drawn at 10 units per metre: touchline, halfway line, 3 m centre
// circle, and each 6 m penalty area (two quarter circles from the posts joined by a line).
const LINES = [
	"M2 2H398V198H2Z",
	"M200 2V198",
	"M2 30A60 60 0 0 1 62 90V110A60 60 0 0 1 2 170",
	"M398 30A60 60 0 0 0 338 90V110A60 60 0 0 0 398 170",
];

/** Decorative futsal-court markings in currentColor, hidden from assistive technology. */
export function CourtLines({ className = "" }: CourtLinesProps) {
	return (
		<svg
			viewBox="0 0 400 200"
			fill="none"
			stroke="currentColor"
			strokeWidth={1.5}
			aria-hidden="true"
			focusable="false"
			className={className}
		>
			{LINES.map((d) => (
				<path key={d} d={d} vectorEffect="non-scaling-stroke" />
			))}
			<circle cx="200" cy="100" r="30" vectorEffect="non-scaling-stroke" />
			<circle cx="200" cy="100" r="2" fill="currentColor" />
		</svg>
	);
}
