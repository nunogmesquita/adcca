import { useState } from "react";
import { t } from "@/i18n";
import { ImageLightbox } from "./ImageLightbox";

interface ZoomableImageProps {
	readonly src: string;
	/** What the image shows, read out on the button and in the full-screen view. */
	readonly alt: string;
	/** The small image's own classes (size, border, fit). */
	readonly className?: string;
}

/** A small image that opens full screen on a click, e.g. an exercise's diagram. */
export function ZoomableImage({ src, alt, className = "" }: ZoomableImageProps) {
	const [open, setOpen] = useState(false);
	return (
		<>
			<button
				type="button"
				onClick={() => setOpen(true)}
				aria-label={t("common.viewImage", { alt })}
				className="shrink-0 cursor-zoom-in"
			>
				<img src={src} alt="" loading="lazy" className={className} />
			</button>
			<ImageLightbox open={open} onClose={() => setOpen(false)} src={src} alt={alt} />
		</>
	);
}
