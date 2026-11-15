import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { KeyboardEvent } from "react";
import { useSwipe } from "@/hooks/useSwipe";
import { t } from "@/i18n";
import { ActionMenu, type MenuAction } from "./ActionMenu";
import { Icon } from "./Icon";

export interface LightboxItem {
	readonly kind: "PHOTO" | "VIDEO";
	readonly src: string;
	readonly alt: string;
	/** A video's still before it plays. */
	readonly poster?: string | null;
	/** Offers a download of this file under that name. */
	readonly downloadName?: string;
}

interface MediaLightboxProps {
	readonly items: readonly LightboxItem[];
	/** The open item, or null when closed. */
	readonly index: number | null;
	readonly onIndexChange: (index: number) => void;
	readonly onClose: () => void;
	/** Extra actions on the open item, e.g. "Definir como capa". */
	readonly actions?: (index: number) => MenuAction[];
}

const roundButton =
	"flex size-11 cursor-pointer items-center justify-center rounded-full text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white";

/**
 * Full screen photos and videos, one at a time: previous and next with the arrows, the keyboard
 * or a swipe, a video plays in place, and each file can be downloaded.
 */
export function MediaLightbox({
	items,
	index,
	onIndexChange,
	onClose,
	actions,
}: MediaLightboxProps) {
	const item = index === null ? undefined : items[index];
	const hasPrevious = index !== null && index > 0;
	const hasNext = index !== null && index < items.length - 1;
	const previous = () => hasPrevious && onIndexChange(index - 1);
	const next = () => hasNext && onIndexChange(index + 1);
	const swipe = useSwipe({ onSwipeLeft: next, onSwipeRight: previous });
	const menu = index === null ? [] : (actions?.(index) ?? []);

	function onKeyDown(event: KeyboardEvent) {
		if (event.key === "ArrowLeft") previous();
		if (event.key === "ArrowRight") next();
	}

	return (
		<DialogPrimitive.Root open={item !== undefined} onOpenChange={(open) => !open && onClose()}>
			<DialogPrimitive.Portal>
				<DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black" />
				<DialogPrimitive.Content
					className="fixed inset-0 z-50 flex flex-col text-white outline-none"
					onKeyDown={onKeyDown}
					aria-describedby={undefined}
					{...swipe}
				>
					{item && (
						<>
							<DialogPrimitive.Title className="sr-only">{item.alt}</DialogPrimitive.Title>
							<div className="flex items-center justify-between gap-2 px-3 py-2">
								<span className="text-sm font-semibold" aria-live="polite">
									{t("components.media.position", { n: (index ?? 0) + 1, total: items.length })}
								</span>
								<div className="flex items-center gap-1">
									{item.downloadName && (
										<a
											href={item.src}
											download={item.downloadName}
											className={roundButton}
											aria-label={t("components.media.download")}
											title={t("components.media.download")}
										>
											<Icon name="download" size={22} />
										</a>
									)}
									{menu.length > 0 && (
										<ActionMenu
											label={t("components.media.more")}
											actions={menu}
											tone="inverse"
											align="right"
										/>
									)}
									<DialogPrimitive.Close
										className={roundButton}
										aria-label={t("components.media.close")}
									>
										<Icon name="close" size={22} />
									</DialogPrimitive.Close>
								</div>
							</div>
							<div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-4">
								{item.kind === "VIDEO" ? (
									// biome-ignore lint/a11y/useMediaCaption: club videos have no captions to offer
									<video
										key={item.src}
										src={item.src}
										poster={item.poster ?? undefined}
										controls
										playsInline
										preload="metadata"
										className="max-h-full max-w-full"
									/>
								) : (
									<img
										key={item.src}
										src={item.src}
										alt={item.alt}
										className="max-h-full max-w-full object-contain"
									/>
								)}
								{hasPrevious && (
									<button
										type="button"
										onClick={previous}
										className={`${roundButton} absolute top-1/2 left-2 -translate-y-1/2 bg-black/45`}
										aria-label={t("components.media.previous")}
									>
										<Icon name="chevron_left" size={26} />
									</button>
								)}
								{hasNext && (
									<button
										type="button"
										onClick={next}
										className={`${roundButton} absolute top-1/2 right-2 -translate-y-1/2 bg-black/45`}
										aria-label={t("components.media.next")}
									>
										<Icon name="chevron_right" size={26} />
									</button>
								)}
							</div>
						</>
					)}
				</DialogPrimitive.Content>
			</DialogPrimitive.Portal>
		</DialogPrimitive.Root>
	);
}
