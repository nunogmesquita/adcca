import { PhotoGrid } from "./PhotoGrid";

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
		<section className="bg-surface-dim py-20">
			<div className="container">
				<div className="mx-auto max-w-5xl">
					<div className="mb-10 text-center">
						<h2 className="text-headline-lg text-on-surface">{title}</h2>
						{subtitle && <p className="text-body-md mt-2 text-on-surface-variant">{subtitle}</p>}
					</div>
					<PhotoGrid images={images} columns={columns} />
				</div>
			</div>
		</section>
	);
}
