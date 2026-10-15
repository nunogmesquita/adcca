import type { ImgHTMLAttributes } from "react";
import manifest from "@/data/imageManifest.json";

interface ManifestEntry {
	readonly widths: number[];
	readonly ratio: number;
}

const MANIFEST: Readonly<Record<string, ManifestEntry>> = manifest;

/** Width used for the plain `src` when the browser ignores `srcset`. */
const FALLBACK_WIDTH = 1280;

function variant(src: string, width: number): string {
	return `${src.replace(/\.[^./]+$/, "")}-${width}.webp`;
}

/**
 * The URL of the largest resized copy of a photo (for lightboxes and full-screen views), or the
 * original when it has no copies (images outside public/images, uploads).
 */
export function largestVariant(src: string): string {
	const largest = MANIFEST[src]?.widths.at(-1);
	return largest ? variant(src, largest) : src;
}

interface ResponsiveImageProps
	extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "loading"> {
	/** Path of the original under public/, e.g. "/images/futsal/futsal6.jpeg" */
	readonly src: string;
	/** Rendered width hint for the browser, e.g. "(min-width: 768px) 50vw, 100vw" */
	readonly sizes?: string;
	/** Above-the-fold images: load eagerly and at high priority instead of lazily. */
	readonly priority?: boolean;
}

/**
 * An <img> that serves the WebP copies made by `npm run images`, letting the browser pick the
 * smallest one that fills the slot, and reserving the image's space so the page doesn't jump.
 * Falls back to the original file when the image isn't in the manifest.
 */
export function ResponsiveImage({
	src,
	sizes = "100vw",
	priority = false,
	alt = "",
	...rest
}: ResponsiveImageProps) {
	const entry = MANIFEST[src];
	const loading = priority ? "eager" : "lazy";
	const fetchPriority = priority ? "high" : undefined;

	if (!entry) {
		return <img src={src} alt={alt} loading={loading} fetchPriority={fetchPriority} {...rest} />;
	}

	const intrinsicWidth = entry.widths.at(-1) ?? FALLBACK_WIDTH;
	const fallbackWidth = entry.widths.filter((w) => w <= FALLBACK_WIDTH).at(-1) ?? intrinsicWidth;
	return (
		<img
			src={variant(src, fallbackWidth)}
			srcSet={entry.widths.map((w) => `${variant(src, w)} ${w}w`).join(", ")}
			sizes={sizes}
			width={intrinsicWidth}
			height={Math.round(intrinsicWidth / entry.ratio)}
			alt={alt}
			loading={loading}
			fetchPriority={fetchPriority}
			decoding="async"
			{...rest}
		/>
	);
}
