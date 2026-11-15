import { useState } from "react";
import { t } from "@/i18n";
import { MediaLightbox } from "./MediaLightbox";
import { largestVariant, ResponsiveImage } from "./ResponsiveImage";

interface GridImage {
	readonly src: string;
	readonly alt: string;
}

interface PhotoGridProps {
	readonly images: GridImage[];
	readonly columns?: 2 | 3 | 4;
}

// Rendered width of one tile at each breakpoint, matching colClasses below.
const colSizes: Record<2 | 3 | 4, string> = {
	2: "(min-width: 640px) 50vw, 100vw",
	3: "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
	4: "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw",
};

const colClasses: Record<2 | 3 | 4, string> = {
	2: "grid-cols-1 sm:grid-cols-2",
	3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
	4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
};

export function PhotoGrid({ images, columns = 3 }: PhotoGridProps) {
	const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

	if (images.length === 0) return null;

	return (
		<>
			<div className={`grid gap-4 ${colClasses[columns]}`}>
				{images.map((img, i) => (
					<button
						key={img.src}
						type="button"
						onClick={() => setLightboxIndex(i)}
						className="group relative aspect-[4/3] cursor-zoom-in overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						aria-label={`${t("common.viewImage", { alt: img.alt })}`}
					>
						<ResponsiveImage
							src={img.src}
							alt={img.alt}
							sizes={colSizes[columns]}
							className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
						/>
					</button>
				))}
			</div>

			{/* Opens on the clicked photo; the others are a swipe or an arrow away. */}
			<MediaLightbox
				items={images.map((img) => ({ kind: "PHOTO", src: largestVariant(img.src), alt: img.alt }))}
				index={lightboxIndex}
				onIndexChange={setLightboxIndex}
				onClose={() => setLightboxIndex(null)}
			/>
		</>
	);
}
