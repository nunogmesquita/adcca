import { useState } from "react";
import { t } from "@/i18n";
import { ImageLightbox } from "./ImageLightbox";

interface GridImage {
	readonly src: string;
	readonly alt: string;
}

interface PhotoGridProps {
	readonly images: GridImage[];
	readonly columns?: 2 | 3 | 4;
}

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
						className="group relative overflow-hidden rounded-xl aspect-[4/3] cursor-pointer"
						aria-label={`${t("common.viewImage", { alt: img.alt })}`}
					>
						<img
							src={img.src}
							alt={img.alt}
							loading="lazy"
							className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
						/>
						<div className="absolute inset-0 bg-navy/0 transition-colors duration-300 group-hover:bg-navy/20" />
					</button>
				))}
			</div>

			{lightboxIndex !== null && images[lightboxIndex] && (
				<ImageLightbox
					open
					onClose={() => setLightboxIndex(null)}
					src={images[lightboxIndex].src}
					alt={images[lightboxIndex].alt}
				/>
			)}
		</>
	);
}
