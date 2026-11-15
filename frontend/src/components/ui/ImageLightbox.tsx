import { MediaLightbox } from "./MediaLightbox";
import { largestVariant } from "./ResponsiveImage";

interface ImageLightboxProps {
	open: boolean;
	onClose: () => void;
	src: string;
	alt: string;
}

/** One image full screen: the single-photo case of MediaLightbox. Escape or the close button closes it. */
export function ImageLightbox({ open, onClose, src, alt }: Readonly<ImageLightboxProps>) {
	return (
		<MediaLightbox
			items={[{ kind: "PHOTO", src: largestVariant(src), alt }]}
			index={open ? 0 : null}
			onIndexChange={() => {}}
			onClose={onClose}
		/>
	);
}
