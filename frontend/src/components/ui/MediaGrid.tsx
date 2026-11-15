import { t } from "@/i18n";
import { MediaTile, type MediaTileItem } from "./MediaTile";

interface MediaGridProps {
	readonly items: readonly MediaTileItem[];
	/** Opens the item at this place, usually in a MediaLightbox. */
	readonly onOpen: (index: number) => void;
}

/** The photos and videos of an album as a grid of square thumbnails: 3 across on a phone, more on wider screens. */
export function MediaGrid({ items, onOpen }: MediaGridProps) {
	return (
		<ul className="grid grid-cols-3 gap-1 sm:grid-cols-4 sm:gap-2 lg:grid-cols-6">
			{items.map((item, index) => (
				<li key={item.id}>
					<MediaTile
						item={item}
						label={t(
							item.kind === "VIDEO" ? "components.media.openVideo" : "components.media.openPhoto",
							{
								n: index + 1,
							},
						)}
						onOpen={() => onOpen(index)}
					/>
				</li>
			))}
		</ul>
	);
}
