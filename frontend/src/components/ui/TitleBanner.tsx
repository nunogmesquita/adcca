import { Link } from "react-router";
import { Crest } from "./Crest";

export type BannerSize = "sm" | "md" | "lg";

export interface TitleBannerProps {
	readonly season: string;
	/** Who won it, e.g. "Júniores". */
	readonly heading: string;
	/** What was won, e.g. "Campeão distrital de Futsal"; "sm" leaves it out. */
	readonly label?: string;
	/** Route or "#section"; leave out for a banner that leads nowhere. */
	readonly to?: string;
	readonly size?: BannerSize;
}

const SIZES: Record<BannerSize, { box: string; season: string; heading: string; crest?: number }> =
	{
		sm: { box: "w-28 gap-1 pb-9 pt-3", season: "text-2xl", heading: "text-base" },
		md: { box: "w-44 gap-2 pb-12 pt-4", season: "text-4xl", heading: "text-2xl", crest: 56 },
		lg: { box: "w-52 gap-2 pb-14 pt-6", season: "text-5xl", heading: "text-3xl", crest: 64 },
	};

// The swallowtail. clip-path also cuts an outline, so focus is drawn inside the shape.
const SHAPE =
	"flex flex-col items-center bg-primary px-1 text-center text-white [clip-path:polygon(0_0,100%_0,100%_100%,50%_90%,0_100%)]";
const INTERACTIVE =
	"transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white motion-reduce:transition-none";

/** One title as a championship banner: the crest, the season, who won it and what they won. */
export function TitleBanner({ season, heading, label, to, size = "md" }: TitleBannerProps) {
	const sizes = SIZES[size];
	const content = (
		<>
			{sizes.crest && <Crest alt="" className="h-14 w-auto lg:h-16" size={sizes.crest} />}
			<span className={`font-display font-extrabold leading-none ${sizes.season}`}>{season}</span>
			<span className={`font-display font-extrabold uppercase leading-none ${sizes.heading}`}>
				{heading}
			</span>
			{label && size !== "sm" && <span className="text-xs leading-tight">{label}</span>}
		</>
	);
	const className = `${SHAPE} ${sizes.box}`;

	if (!to) return <div className={className}>{content}</div>;
	if (to.startsWith("#")) {
		return (
			<a href={to} className={`${className} ${INTERACTIVE}`}>
				{content}
			</a>
		);
	}
	return (
		<Link to={to} className={`${className} ${INTERACTIVE}`}>
			{content}
		</Link>
	);
}
