import * as DialogPrimitive from "@radix-ui/react-dialog";
import { largestVariant } from "./ResponsiveImage";

interface ImageLightboxProps {
	open: boolean;
	onClose: () => void;
	src: string;
	alt: string;
}

/**
 * Full-screen image lightbox using Radix Dialog.
 * Click overlay or press Escape to close.
 */
export function ImageLightbox({ open, onClose, src, alt }: Readonly<ImageLightboxProps>) {
	return (
		<DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
			<DialogPrimitive.Portal>
				<DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/70 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
				<DialogPrimitive.Content
					className="fixed inset-0 z-50 flex items-center justify-center p-4"
					onPointerDownOutside={(e) => e.preventDefault()}
					onClick={(e) => {
						// Close when clicking the backdrop area (not the image or close button)
						if (e.target === e.currentTarget) onClose();
					}}
				>
					<DialogPrimitive.Title className="sr-only">{alt}</DialogPrimitive.Title>
					<img
						src={largestVariant(src)}
						alt={alt}
						className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
					/>
					<DialogPrimitive.Close className="absolute top-4 right-4 rounded-full bg-surface/90 p-2 text-on-surface shadow hover:bg-surface cursor-pointer">
						<svg
							xmlns="http://www.w3.org/2000/svg"
							width="20"
							height="20"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
							strokeLinecap="round"
							strokeLinejoin="round"
							aria-hidden="true"
						>
							<line x1="18" y1="6" x2="6" y2="18" />
							<line x1="6" y1="6" x2="18" y2="18" />
						</svg>
					</DialogPrimitive.Close>
				</DialogPrimitive.Content>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	);
}
