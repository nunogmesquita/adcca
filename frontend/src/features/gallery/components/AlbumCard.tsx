import { Link } from "react-router";
import { Icon } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";

export interface AlbumCardProps {
	readonly to: string;
	readonly title: string;
	readonly takenOn: string;
	readonly photoCount: number;
	readonly videoCount: number;
	readonly coverUrl: string | null;
	/** Other teams the album is shared with, named under the title. */
	readonly sharedWith?: readonly string[];
	/** Marks an album the parent has not seen yet. */
	readonly unseen?: boolean;
}

/** "38 fotos · 4 vídeos": what an album holds, in words. */
export function albumCounts(photos: number, videos: number): string {
	const parts = [];
	if (photos > 0)
		parts.push(t(photos === 1 ? "gallery.album.photo" : "gallery.album.photos", { count: photos }));
	if (videos > 0)
		parts.push(t(videos === 1 ? "gallery.album.video" : "gallery.album.videos", { count: videos }));
	return parts.length > 0 ? parts.join(" · ") : t("gallery.album.empty");
}

/** An album in a gallery: its cover, title, date and what it holds. */
export function AlbumCard({
	to,
	title,
	takenOn,
	photoCount,
	videoCount,
	coverUrl,
	sharedWith = [],
	unseen = false,
}: AlbumCardProps) {
	return (
		<Link
			to={to}
			className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
		>
			<div className="relative aspect-[4/3] bg-surface-container">
				{coverUrl ? (
					<img src={coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
				) : (
					<span className="flex h-full items-center justify-center text-text-light">
						<Icon name="photo_library" size={36} />
					</span>
				)}
				<span className="absolute bottom-2 left-2 rounded-md bg-black/75 px-2 py-1 text-xs font-semibold text-white">
					{albumCounts(photoCount, videoCount)}
				</span>
				{unseen && (
					<span className="absolute top-2 right-2 rounded bg-surface px-2 py-0.5 text-xs font-bold text-primary">
						{t("gallery.album.new")}
					</span>
				)}
			</div>
			<div className="flex flex-col gap-1 px-4 py-3">
				<span className="font-semibold text-on-surface group-hover:text-primary">{title}</span>
				<span className="text-sm text-text-light">{formatDate(takenOn)}</span>
				{sharedWith.length > 0 && (
					<span className="text-xs text-text-light">
						{t("gallery.album.alsoIn", { teams: sharedWith.join(", ") })}
					</span>
				)}
			</div>
		</Link>
	);
}
