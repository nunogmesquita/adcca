import { t } from "@/i18n";
import { formatDuration } from "@/utils/media/prepareMedia";
import { Icon } from "./Icon";

export interface MediaTileItem {
	readonly id: string;
	readonly kind: "PHOTO" | "VIDEO";
	/** The small JPEG shown in the grid. */
	readonly thumbUrl: string | null;
	readonly durationSeconds?: number | null;
	/** Marks the album's cover. */
	readonly cover?: boolean;
}

interface MediaTileProps {
	readonly item: MediaTileItem;
	/** Read out with the tile's place, e.g. "Foto 3". */
	readonly label: string;
	readonly onOpen: () => void;
}

/** One square of a photo and video grid: the thumbnail, a play mark and length for a video. */
export function MediaTile({ item, label, onOpen }: MediaTileProps) {
	const video = item.kind === "VIDEO";
	return (
		<button
			type="button"
			onClick={onOpen}
			aria-label={label}
			className="group relative block aspect-square cursor-zoom-in overflow-hidden rounded-md bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
		>
			{item.thumbUrl ? (
				<img
					src={item.thumbUrl}
					alt=""
					loading="lazy"
					className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
				/>
			) : (
				<span className="flex h-full w-full items-center justify-center text-text-light">
					<Icon name={video ? "movie" : "image"} size={28} />
				</span>
			)}
			{video && (
				<>
					<span className="absolute inset-0 flex items-center justify-center">
						<span className="flex size-11 items-center justify-center rounded-full bg-black/55 text-white">
							<Icon name="play_arrow" size={26} filled />
						</span>
					</span>
					{item.durationSeconds != null && (
						<span className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 text-xs font-semibold text-white">
							{formatDuration(item.durationSeconds)}
						</span>
					)}
				</>
			)}
			{item.cover && (
				<span className="absolute top-1.5 left-1.5 rounded bg-surface px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-navy-ink uppercase">
					{t("components.media.cover")}
				</span>
			)}
		</button>
	);
}
