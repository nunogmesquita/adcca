import { PhotoGrid } from "./PhotoGrid";
import { Section } from "./Section";

interface GalleryImage {
	readonly src: string;
	readonly alt: string;
}

interface PhotoGalleryProps {
	readonly title: string;
	readonly subtitle?: string;
	readonly images: GalleryImage[];
	readonly columns?: 2 | 3 | 4;
}

export function PhotoGallery({ title, subtitle, images, columns = 3 }: PhotoGalleryProps) {
	if (images.length === 0) return null;

	return (
		<Section title={title} intro={subtitle} titleStyle="plain" tone="dim">
			<PhotoGrid images={images} columns={columns} />
		</Section>
	);
}
