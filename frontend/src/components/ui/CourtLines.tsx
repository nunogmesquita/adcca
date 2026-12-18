interface CourtLinesProps {
	/** Positioning, size and colour (the lines use currentColor), e.g. "absolute right-0 text-white/15". */
	readonly className?: string;
	/** Our goal at the bottom instead of the left, for a court drawn upright on a phone. */
	readonly vertical?: boolean;
	/** Also the goals, the penalty spots (6 m) and the 10 m marks, as on a court to play on. */
	readonly marks?: boolean;
	/** Fill the box whatever its shape, as when players are placed on it in %. */
	readonly stretch?: boolean;
}

// The goals (3 m wide, drawn just outside each goal line) and the spots at 6 m and 10 m.
const GOALS = ["M2 85H-6V115H2", "M398 85H406V115H398"];
const SPOTS = [
	[60, 100],
	[100, 100],
	[340, 100],
	[300, 100],
] as const;

// Futsal court, 40 × 20 m drawn at 10 units per metre: touchline, halfway line, 3 m centre
// circle, and each 6 m penalty area (two quarter circles from the posts joined by a line).
const LINES = [
	"M2 2H398V198H2Z",
	"M200 2V198",
	"M2 30A60 60 0 0 1 62 90V110A60 60 0 0 1 2 170",
	"M398 30A60 60 0 0 0 338 90V110A60 60 0 0 0 398 170",
];

/** Decorative futsal-court markings in currentColor, hidden from assistive technology. */
export function CourtLines({
	className = "",
	vertical = false,
	marks = false,
	stretch = false,
}: CourtLinesProps) {
	// Upright: what was at x is at the bottom-to-top position 400 − x, and y runs left to right.
	const pad = marks ? 8 : 0;
	return (
		<svg
			viewBox={
				vertical
					? `${-pad} ${-pad} ${200 + 2 * pad} ${400 + 2 * pad}`
					: `${-pad} ${-pad} ${400 + 2 * pad} ${200 + 2 * pad}`
			}
			preserveAspectRatio={stretch ? "none" : undefined}
			fill="none"
			stroke="currentColor"
			strokeWidth={1.5}
			aria-hidden="true"
			focusable="false"
			className={className}
		>
			<g transform={vertical ? "matrix(0 -1 1 0 0 400)" : undefined}>
				{LINES.map((d) => (
					<path key={d} d={d} vectorEffect="non-scaling-stroke" />
				))}
				<circle cx="200" cy="100" r="30" vectorEffect="non-scaling-stroke" />
				<circle cx="200" cy="100" r="2" fill="currentColor" />
				{marks &&
					GOALS.map((d) => (
						<path key={d} d={d} strokeWidth={2} vectorEffect="non-scaling-stroke" />
					))}
				{marks &&
					SPOTS.map(([cx, cy]) => (
						<circle key={cx} cx={cx} cy={cy} r="2" fill="currentColor" stroke="none" />
					))}
			</g>
		</svg>
	);
}
