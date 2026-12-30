import type { ReactNode } from "react";
import type { ActivityLink } from "@/api/client";

interface ActivityLinkButtonsProps {
	readonly links: readonly ActivityLink[];
	readonly title: string;
	readonly description: string;
	/** What each button does; the activity comes after it. */
	readonly action: string;
	readonly icon: ReactNode;
	/** The box's border and background. */
	readonly className: string;
	/** The buttons' colours. */
	readonly buttonClassName: string;
}

/**
 * One full-width button per activity a child was enrolled in, large enough to tap, each opening its
 * link in a new tab. Nothing when no activity has one.
 */
export function ActivityLinkButtons({
	links,
	title,
	description,
	action,
	icon,
	className,
	buttonClassName,
}: ActivityLinkButtonsProps) {
	if (links.length === 0) return null;
	return (
		<div className={`space-y-3 border p-6 ${className}`}>
			<h3 className="text-sm font-semibold text-on-surface">{title}</h3>
			<p className="text-xs text-text-muted">{description}</p>
			<div className="space-y-2">
				{links.map((link) => (
					<a
						key={`${link.sport}-${link.level}`}
						href={link.link}
						target="_blank"
						rel="noopener noreferrer"
						className={`flex min-h-11 w-full items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 ${buttonClassName}`}
					>
						{icon}
						<span>
							{action}: {link.sport} — {link.level}
						</span>
					</a>
				))}
			</div>
		</div>
	);
}
