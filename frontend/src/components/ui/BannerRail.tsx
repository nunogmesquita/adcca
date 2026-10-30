import { type BannerSize, TitleBanner, type TitleBannerProps } from "./TitleBanner";

export interface RailBanner extends Omit<TitleBannerProps, "size"> {
	readonly id: string;
}

interface BannerRailProps {
	readonly banners: readonly RailBanner[];
	/** Names the list for assistive technology. */
	readonly label: string;
	readonly size?: BannerSize;
	/** Drops the banners in once on load; keep it to the page's main rail. */
	readonly animated?: boolean;
}

const RINGS =
	"before:absolute before:left-[18%] before:top-0 before:h-6 before:w-2 before:bg-white/80 after:absolute after:right-[18%] after:top-0 after:h-6 after:w-2 after:bg-white/80";

/**
 * Banners hanging from one pavilion rail, for a navy band. The rail runs the full width and the
 * banners stay in a single row: with more than fit they scroll sideways, so none hangs from nothing.
 */
export function BannerRail({ banners, label, size = "md", animated = false }: BannerRailProps) {
	return (
		<div className="relative">
			<div className="absolute inset-x-0 top-0 h-3 bg-navy-light" aria-hidden="true" />
			<div className="container">
				<ul aria-label={label} className="-mx-4 flex gap-6 overflow-x-auto px-4 lg:mx-0 lg:px-0">
					{banners.map(({ id, ...banner }, index) => (
						<li
							key={id}
							className={`relative shrink-0 pt-5 ${RINGS} ${animated ? "animate-banner-drop" : ""}`}
							style={animated ? { animationDelay: `${index * 80}ms` } : undefined}
						>
							<TitleBanner {...banner} size={size} />
						</li>
					))}
				</ul>
			</div>
		</div>
	);
}
