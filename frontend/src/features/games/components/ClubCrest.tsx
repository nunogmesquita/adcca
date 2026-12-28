import { Crest } from "@/components/ui/Crest";

const SIZES = {
	sm: { box: "size-6 text-[10px]", px: 24 },
	md: { box: "size-8 text-xs", px: 32 },
	lg: { box: "size-16 text-2xl", px: 64 },
	xl: { box: "size-20 text-3xl", px: 80 },
} as const;

interface ClubCrestProps {
	/** Our own side: the ADCCA crest. */
	readonly ours?: boolean;
	readonly name: string;
	readonly initials: string;
	readonly crestUrl?: string | null;
	readonly size?: keyof typeof SIZES;
	/** For dark backgrounds, such as the featured game. */
	readonly onDark?: boolean;
}

/** A club's crest, or its initials in a round badge when it has none. Decorative: the name sits beside it. */
export function ClubCrest({
	ours = false,
	name,
	initials,
	crestUrl,
	size = "sm",
	onDark = false,
}: ClubCrestProps) {
	const { box, px } = SIZES[size];
	// Every crest sits in the same square box, so names beside or under it line up whatever its shape.
	if (ours) {
		return (
			<span className={`${box.split(" ")[0]} grid shrink-0 place-items-center`}>
				<Crest className="h-full w-auto" size={px} alt="" />
			</span>
		);
	}
	if (crestUrl) {
		// Many crests are dark drawings with no background: on dark, a white circle keeps them readable.
		const [plate, image] = onDark
			? ["rounded-full bg-white", "size-3/4"]
			: ["dark:rounded-full dark:bg-white", "size-full dark:size-3/4"];
		return (
			<span className={`${box.split(" ")[0]} ${plate} grid shrink-0 place-items-center`}>
				<img
					src={crestUrl}
					alt=""
					width={px}
					height={px}
					loading="lazy"
					className={`${image} object-contain`}
					data-testid="club-crest"
					title={name}
				/>
			</span>
		);
	}
	const tone = onDark
		? "bg-white/15 text-white ring-1 ring-white/30"
		: "bg-surface-dim text-navy-ink dark:bg-surface-container-high";
	return (
		<span
			aria-hidden="true"
			className={`${box} ${tone} grid shrink-0 place-items-center rounded-full font-display font-extrabold`}
		>
			{initials}
		</span>
	);
}
