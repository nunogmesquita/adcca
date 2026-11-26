import { useState } from "react";
import { Icon, ImageLightbox } from "@/components/ui";
import { t } from "@/i18n";

interface PosterFrameProps {
	readonly src: string;
	readonly alt: string;
	/** Which side the orange block sits on, behind the poster. */
	readonly offset?: "right" | "left";
	/** "lg" for the poster bands, "sm" for the sign-up strip. */
	readonly size?: "lg" | "sm";
	/** The button that opens the poster at full size, on the poster itself. */
	readonly expandable?: boolean;
}

const SIZES = {
	lg: {
		frame: "w-[min(100%,18.75rem)] md:w-[26.25rem]",
		right: "translate-x-3 translate-y-3 md:translate-x-[18px] md:translate-y-[18px]",
		left: "-translate-x-3 translate-y-3 md:-translate-x-[18px] md:translate-y-[18px]",
	},
	// Written out in full so Tailwind finds every class.
	sm: {
		frame: "w-[6.5rem]",
		right: "translate-x-2 translate-y-2",
		left: "-translate-x-2 translate-y-2",
	},
} as const;

/**
 * An edition's Cartaz, framed like a poster pinned up at the pavilion: the image at its own
 * proportions (never cropped, whatever shape the club uploads) with an orange block offset behind
 * it, and a button to see it whole.
 */
export function PosterFrame({
	src,
	alt,
	offset = "right",
	size = "lg",
	expandable = true,
}: PosterFrameProps) {
	const [open, setOpen] = useState(false);
	const { frame } = SIZES[size];
	const shiftSide = SIZES[size][offset];

	return (
		<figure className={`relative m-0 shrink-0 ${frame}`}>
			<div aria-hidden="true" className={`absolute inset-0 bg-secondary ${shiftSide}`} />
			<img
				src={src}
				alt={alt}
				className="relative block h-auto w-full shadow-[0_24px_48px_rgba(0,0,0,0.3)]"
			/>
			{expandable && (
				<>
					<button
						type="button"
						onClick={() => setOpen(true)}
						className="absolute bottom-2 right-2 inline-flex min-h-11 items-center gap-2 bg-navy/90 px-3 text-sm font-semibold text-white transition-colors hover:bg-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary md:bottom-3 md:right-3"
					>
						<Icon name="open_in_full" size={18} />
						{t("ferias.poster.expand")}
					</button>
					<ImageLightbox open={open} onClose={() => setOpen(false)} src={src} alt={alt} />
				</>
			)}
		</figure>
	);
}
