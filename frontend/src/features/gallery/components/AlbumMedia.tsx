import { useState } from "react";
import type { GalleryItem } from "@/api/gallery";
import { EmptyState, MediaGrid, MediaLightbox, type MenuAction } from "@/components/ui";
import { t } from "@/i18n";

interface AlbumMediaProps {
	readonly title: string;
	readonly items: readonly GalleryItem[];
	/** The staff's actions on the open photo or video; parents get none. */
	readonly actions?: (item: GalleryItem) => MenuAction[];
}

function fileName(title: string, item: GalleryItem, index: number): string {
	const extension =
		item.kind === "VIDEO" ? (item.mediaUrl?.match(/\.(mp4|mov|webm)(\?|$)/i)?.[1] ?? "mp4") : "jpg";
	const base = title
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/[^\w-]+/g, "-")
		.toLowerCase();
	return `${base}-${index + 1}.${extension}`;
}

/** An album's photos and videos: the grid, and full screen one at a time with downloads. */
export function AlbumMedia({ title, items, actions }: AlbumMediaProps) {
	const [open, setOpen] = useState<number | null>(null);
	if (items.length === 0) return <EmptyState message={t("gallery.album.noMedia")} variant="card" />;
	return (
		<>
			{/* The cover mark is for the staff who choose it. */}
			<MediaGrid
				items={actions ? items : items.map((item) => ({ ...item, cover: false }))}
				onOpen={setOpen}
			/>
			<MediaLightbox
				items={items.map((item, index) => ({
					kind: item.kind,
					src: item.mediaUrl ?? "",
					poster: item.thumbUrl,
					alt: t(item.kind === "VIDEO" ? "gallery.album.videoAlt" : "gallery.album.photoAlt", {
						title,
						n: index + 1,
					}),
					downloadName: fileName(title, item, index),
				}))}
				index={open !== null && open < items.length ? open : null}
				onIndexChange={setOpen}
				onClose={() => setOpen(null)}
				actions={actions ? (index) => (items[index] ? actions(items[index]) : []) : undefined}
			/>
		</>
	);
}
