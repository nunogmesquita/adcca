import { useId } from "react";

/** The club scarf's stripes, one after the other: colour and width in px. */
const STRIPES = [
	["var(--color-primary)", 34],
	["var(--color-secondary)", 8],
	["var(--color-primary)", 8],
	["#fff", 4],
	["var(--color-primary)", 8],
	["var(--color-secondary)", 8],
] as const;

function stripes(): string {
	let from = 0;
	return STRIPES.map(([color, width]) => {
		const stop = `${color} ${from}px ${from + width}px`;
		from += width;
		return stop;
	}).join(", ");
}

/** A thin strip of the scarf, decorative. "vertical" stands between two columns. */
export function ScarfStrip({
	direction = "horizontal",
	className = "",
}: Readonly<{ direction?: "horizontal" | "vertical"; className?: string }>) {
	return (
		<div
			aria-hidden="true"
			className={`shrink-0 ${direction === "horizontal" ? "h-2.5 w-full" : "w-4"} ${className}`}
			style={{
				backgroundImage: `repeating-linear-gradient(${direction === "horizontal" ? "90deg" : "180deg"}, ${stripes()})`,
			}}
		/>
	);
}

const FRINGE = Array.from({ length: 11 }, (_, i) => i);

/** The club scarf across the page, knitted, with a chant on it. */
export function ScarfBand({ text }: Readonly<{ text: string }>) {
	const id = useId();
	const knit = `${id}-knit`;
	return (
		<div className="relative flex h-14 bg-navy md:h-26">
			<div className="relative flex-1 overflow-hidden bg-primary">
				<div className="container flex h-full items-center">
					<p className="font-display text-[2.1rem] font-extrabold uppercase leading-none tracking-[0.02em] text-white md:text-[4.75rem]">
						{text}
					</p>
				</div>
				{/* The knit goes over the letters too, as if they were part of the scarf. */}
				<svg aria-hidden="true" className="absolute inset-0 h-full w-full">
					<defs>
						<pattern id={knit} width="10" height="9" patternUnits="userSpaceOnUse">
							<path
								d="M0 1l5 5 5-5"
								fill="none"
								stroke="var(--color-primary-dark)"
								strokeOpacity=".45"
								strokeWidth="1.6"
							/>
						</pattern>
					</defs>
					<rect width="100%" height="100%" fill={`url(#${knit})`} />
				</svg>
			</div>
			<div aria-hidden="true" className="flex w-[14%] max-w-44 shrink-0">
				<span className="flex-[2] bg-secondary" />
				<span className="flex-1 bg-primary" />
				<span className="flex-1 bg-white" />
				<span className="flex-1 bg-primary" />
				<span className="flex-[2] bg-secondary" />
				<span className="flex-[2] bg-primary" />
				<span className="flex flex-[3] flex-col justify-around py-1">
					{FRINGE.map((i) => (
						<span
							key={i}
							className={`h-0.5 md:h-1 ${i % 3 ? "bg-primary" : "bg-secondary"} ${i % 2 ? "w-3/4" : "w-full"}`}
						/>
					))}
				</span>
			</div>
		</div>
	);
}
