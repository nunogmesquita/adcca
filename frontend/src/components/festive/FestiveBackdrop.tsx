import { CourtLines } from "@/components/ui";

interface Flake {
	left: string;
	top: string;
	size: number;
	opacity: number;
	duration: string;
	delay: string;
}

/** A fixed scatter of snowflakes, the same on every visit (a seeded sequence, not Math.random). */
function scatter(count: number): Flake[] {
	let seed = 7;
	const next = () => {
		seed = (seed * 9301 + 49297) % 233280;
		return seed / 233280;
	};
	return Array.from({ length: count }, () => ({
		left: `${(next() * 100).toFixed(1)}%`,
		top: `${(next() * 100).toFixed(1)}%`,
		size: 2 + Math.round(next() * 4),
		opacity: 0.25 + next() * 0.55,
		duration: `${(9 + next() * 10).toFixed(1)}s`,
		delay: `-${(next() * 18).toFixed(1)}s`,
	}));
}

const FLAKES = scatter(46);

/**
 * Natal login background: the pavilion at night, court lines and slow snow. Without motion the
 * flakes simply rest where they are.
 */
export function FestiveBackdrop() {
	return (
		<div
			aria-hidden="true"
			data-testid="festive-backdrop"
			className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-navy"
		>
			<CourtLines className="absolute inset-0 m-auto w-[min(1100px,140%)] text-white/10" />
			{FLAKES.map((f) => (
				<span
					key={`${f.left}-${f.top}`}
					className="absolute motion-safe:animate-festive-snow rounded-full bg-white"
					style={{
						left: f.left,
						top: f.top,
						width: f.size,
						height: f.size,
						opacity: f.opacity,
						animationDuration: f.duration,
						animationDelay: f.delay,
					}}
				/>
			))}
		</div>
	);
}
