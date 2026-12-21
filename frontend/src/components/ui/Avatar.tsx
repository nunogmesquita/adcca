import { useState } from "react";
import { t } from "@/i18n";
import { ImageLightbox } from "./ImageLightbox";

export type AvatarSize = "xxs" | "xs" | "sm" | "md" | "lg" | "xl";

interface AvatarProps {
	initial: string;
	/** When set, renders the photo instead of the initials circle. */
	photoUrl?: string | null;
	/** Alt text for the photo (falls back to the initials). */
	alt?: string;
	size?: AvatarSize;
	className?: string;
	/** Load the photo at once, e.g. on a sheet that is printed while hidden on screen. */
	eager?: boolean;
	/** A click on the photo opens it full screen. */
	expandable?: boolean;
}

const sizeClasses: Record<AvatarSize, string> = {
	// Inside a line of text, such as a log entry.
	xxs: "h-6 w-6 text-[10px]",
	// Dense lists: a squad, a call-up, a row of staff.
	xs: "h-9 w-9 text-xs",
	sm: "h-10 w-10 text-sm",
	md: "h-16 w-16 text-xl",
	// Large avatars shrink on phones so the name beside them keeps room.
	lg: "h-16 w-16 text-xl sm:h-24 sm:w-24 sm:text-2xl",
	// A photo that is the whole card, as in a grid of people.
	xl: "h-[4.5rem] w-[4.5rem] text-xl sm:h-24 sm:w-24 sm:text-2xl",
};

export function Avatar({
	initial,
	photoUrl,
	alt,
	size = "lg",
	className = "",
	eager = false,
	expandable = false,
}: Readonly<AvatarProps>) {
	const [open, setOpen] = useState(false);
	if (photoUrl && expandable) {
		return (
			<>
				<button
					type="button"
					onClick={() => setOpen(true)}
					aria-label={t("common.viewPhoto", { name: alt || initial })}
					className="shrink-0 cursor-zoom-in rounded-full"
				>
					<Avatar
						initial={initial}
						photoUrl={photoUrl}
						alt={alt}
						size={size}
						className={className}
						eager={eager}
					/>
				</button>
				<ImageLightbox
					open={open}
					onClose={() => setOpen(false)}
					src={photoUrl}
					alt={alt || initial}
				/>
			</>
		);
	}
	if (photoUrl) {
		return (
			<img
				src={photoUrl}
				alt={alt ?? initial}
				loading={eager ? "eager" : "lazy"}
				className={`shrink-0 rounded-full object-cover ${sizeClasses[size]} ${className}`}
			/>
		);
	}
	return (
		<div
			className={`shrink-0 rounded-full bg-surface-container-high flex items-center justify-center font-semibold text-text-muted ${sizeClasses[size]} ${className}`}
		>
			{initial}
		</div>
	);
}
