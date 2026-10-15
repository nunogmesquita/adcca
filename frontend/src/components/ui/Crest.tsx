import { ResponsiveImage } from "./ResponsiveImage";

interface CrestProps {
	/** Sizing classes; set the height, the width follows the crest's shape (e.g. "h-11 w-auto"). */
	readonly className?: string;
	/** Rendered height in CSS px, so the browser picks the right resized copy. */
	readonly size?: number;
	readonly alt?: string;
}

/** The ADCCA crest, served from its small resized copies instead of the 2431 px original. */
export function Crest({ className = "h-11 w-auto", size = 44, alt = "ADCCA" }: CrestProps) {
	return (
		<ResponsiveImage
			src="/images/logo-adcca.png"
			alt={alt}
			sizes={`${size}px`}
			priority
			className={`object-contain ${className}`}
		/>
	);
}
