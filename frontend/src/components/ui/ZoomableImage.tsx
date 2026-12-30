import { useState } from "react";
import { t } from "@/i18n";
import { ImageLightbox } from "./ImageLightbox";

interface ZoomableImageProps {
	readonly src: string;
	/** What the image shows, read out on the button and in the full-screen view. */
	readonly alt: string;
}

/** A small image that opens full screen on a click, e.g. an exercise's diagram. */
export function ZoomableImage({ src, alt }: ZoomableImageProps) {
	const [open, setOpen] = useState(false);
	return (
		<>
			<button
				type="button"
				onClick={() => setOpen(true)}
				aria-label={t("common.viewImage", { alt })}
				className="shrink-0 cursor-zoom-in"
			>
				<img
					src={src}
					alt=""
					loading="lazy"
					className="h-20 w-20 rounded-lg border border-border bg-white object-contain"
				/>
			</button>
			<ImageLightbox open={open} onClose={() => setOpen(false)} src={src} alt={alt} />
		</>
	);
}
