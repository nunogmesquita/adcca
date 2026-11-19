/**
 * Festive drawings in the club's colours. Art, not icons: they are always decorative
 * (aria-hidden), and the club red, orange and navy stay the same in dark mode on purpose.
 */

const RED = "#b30909";
const ORANGE = "#ff9245";
const NAVY = "#22293c";
const TRIM = "#ffffff";
const TRIM_EDGE = "#d4d4d8";
const CRUST = "#c98a3e";
const CRUMB = "#dca457";
const CANDIED_GREEN = "#3f8f4a";

interface ArtProps {
	readonly className?: string;
	readonly style?: React.CSSProperties;
}

/** A red Santa hat with a white brim and pompom, drawn to sit tilted on the crest. */
export function SantaHat({ className, style }: ArtProps) {
	return (
		<svg
			viewBox="0 0 48 40"
			aria-hidden="true"
			focusable="false"
			className={className}
			style={style}
		>
			<path fill={RED} d="M7 30C10 15 22 4 41 7c-5 6-7 14-5 23Z" />
			<rect x="3" y="26" width="38" height="10" rx="5" fill={TRIM} stroke={TRIM_EDGE} />
			<circle cx="41" cy="8" r="5.5" fill={TRIM} stroke={TRIM_EDGE} />
		</svg>
	);
}

/** Two bunny ears with orange insides, drawn to stand behind the crest. */
export function BunnyEars({ className, style }: ArtProps) {
	return (
		<svg
			viewBox="0 0 72 40"
			aria-hidden="true"
			focusable="false"
			className={className}
			style={style}
		>
			<g transform="rotate(-14 22 36)">
				<ellipse cx="22" cy="20" rx="8" ry="19" fill={TRIM} stroke={TRIM_EDGE} strokeWidth="1.5" />
				<ellipse cx="22" cy="22" rx="3.5" ry="13" fill={ORANGE} />
			</g>
			<g transform="rotate(12 50 36)">
				<ellipse cx="50" cy="20" rx="8" ry="19" fill={TRIM} stroke={TRIM_EDGE} strokeWidth="1.5" />
				<ellipse cx="50" cy="22" rx="3.5" ry="13" fill={ORANGE} />
			</g>
		</svg>
	);
}

/** Bolo-rei seen from above: a crust ring with candied fruit and sugar, and a hole in the middle. */
export function BoloReiArt({ className }: ArtProps) {
	return (
		<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false" className={className}>
			<path
				fillRule="evenodd"
				fill={CRUST}
				d="M48 8a40 40 0 1 1 0 80a40 40 0 1 1 0-80ZM48 34a14 14 0 1 0 0 28a14 14 0 1 0 0-28Z"
			/>
			<path
				fillRule="evenodd"
				fill={CRUMB}
				d="M48 14a34 34 0 1 1 0 68a34 34 0 1 1 0-68ZM48 32a16 16 0 1 0 0 32a16 16 0 1 0 0-32Z"
			/>
			<rect x="44" y="14" width="10" height="7" rx="2" fill={RED} transform="rotate(12 49 17)" />
			<rect
				x="72"
				y="36"
				width="9"
				height="7"
				rx="2"
				fill={CANDIED_GREEN}
				transform="rotate(-20 76 40)"
			/>
			<rect x="66" y="66" width="10" height="7" rx="2" fill={ORANGE} transform="rotate(30 71 70)" />
			<rect x="24" y="68" width="9" height="7" rx="2" fill={RED} transform="rotate(-10 28 71)" />
			<rect
				x="15"
				y="38"
				width="9"
				height="7"
				rx="2"
				fill={CANDIED_GREEN}
				transform="rotate(25 19 41)"
			/>
			<rect x="28" y="22" width="8" height="6" rx="2" fill={ORANGE} />
			{[
				[60, 24],
				[36, 56],
				[62, 58],
				[22, 54],
				[78, 54],
				[50, 78],
			].map(([cx, cy]) => (
				<circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2" fill={TRIM} />
			))}
		</svg>
	);
}

/** The three egg paintings, each in a club pattern. */
export type EggPattern = "zigzag" | "stripes" | "dots";

const EGG_PATH = "M20 2C31 2 38 20 38 32c0 12-8 18-18 18S2 44 2 32C2 20 9 2 20 2Z";

/** An Easter egg painted in the club's colours. */
export function EggArt({ pattern, className }: ArtProps & { readonly pattern: EggPattern }) {
	const clipId = `festive-egg-${pattern}`;
	return (
		<svg viewBox="0 0 40 52" aria-hidden="true" focusable="false" className={className}>
			<defs>
				<clipPath id={clipId}>
					<path d={EGG_PATH} />
				</clipPath>
			</defs>
			{pattern === "zigzag" && (
				<>
					<path d={EGG_PATH} fill={RED} />
					<path
						clipPath={`url(#${clipId})`}
						d="M0 28l7-6 7 6 7-6 7 6 7-6 7 6"
						fill="none"
						stroke={ORANGE}
						strokeWidth="4"
					/>
				</>
			)}
			{pattern === "stripes" && (
				<>
					<path d={EGG_PATH} fill={NAVY} />
					<g clipPath={`url(#${clipId})`} fill={RED}>
						<rect x="0" y="18" width="40" height="6" />
						<rect x="0" y="30" width="40" height="6" />
					</g>
				</>
			)}
			{pattern === "dots" && (
				<>
					<path d={EGG_PATH} fill={ORANGE} />
					<g fill={NAVY}>
						{[
							[13, 20],
							[26, 17],
							[20, 30],
							[10, 36],
							[30, 34],
							[20, 43],
						].map(([cx, cy]) => (
							<circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3" />
						))}
					</g>
				</>
			)}
		</svg>
	);
}

/** An egg outline for the hunt counter, filled once that egg is found. */
export function EggSlot({ found, className }: ArtProps & { readonly found: boolean }) {
	return (
		<svg viewBox="0 0 40 52" aria-hidden="true" focusable="false" className={className}>
			<path d={EGG_PATH} fill={found ? ORANGE : "none"} stroke="currentColor" strokeWidth="3" />
		</svg>
	);
}

/** Snow lying on the top edge of a card, with a few drips over the border. */
export function SnowCap({ className }: ArtProps) {
	return (
		<svg
			viewBox="0 0 460 30"
			preserveAspectRatio="none"
			aria-hidden="true"
			focusable="false"
			className={className}
		>
			<path
				fill={TRIM}
				d="M0 15Q22 3 46 11T98 10T152 13T206 8T262 12T320 7T382 13T432 8T460 13L460 21Q452 27 442 21L402 21Q394 31 386 21L302 21Q297 26 291 21L182 21Q173 32 165 21L82 21Q75 27 69 21L0 21Z"
			/>
			<path
				fill="none"
				stroke={TRIM_EDGE}
				strokeWidth="1"
				d="M0 15Q22 3 46 11T98 10T152 13T206 8T262 12T320 7T382 13T432 8T460 13"
			/>
		</svg>
	);
}
