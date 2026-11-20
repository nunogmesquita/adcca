import type { ReactNode } from "react";
import { Avatar, Badge, EntityLink, ICONS, Icon } from "@/components/ui";
import { t } from "@/i18n";
import { initials } from "@/utils/initials";

export interface FamilyLink {
	id: string;
	name: string;
	to: string;
	tags: string[];
	/** False for what comes from the guardian record: it isn't undone here. */
	removable: boolean;
	/** Shown beside the name when the link has a photo or should show initials; left out, no avatar. */
	avatar?: { photoUrl: string | null };
}

interface FamilyLinkListProps {
	links: FamilyLink[];
	emptyText: string;
	onRemove?: (link: FamilyLink) => void;
	/** Extra controls shown before the remove button of each link. */
	renderActions?: (link: FamilyLink) => ReactNode;
}

/** The people linked to a record as family, each opening their own page. */
export function FamilyLinkList({
	links,
	emptyText,
	onRemove,
	renderActions,
}: Readonly<FamilyLinkListProps>) {
	if (links.length === 0) return <p className="text-sm text-text-light">{emptyText}</p>;

	return (
		<ul className="flex flex-wrap gap-3">
			{links.map((link) => (
				<li
					key={link.id}
					className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"
				>
					{link.avatar && (
						<Avatar
							initial={initials(link.name)}
							photoUrl={link.avatar.photoUrl}
							alt=""
							size="sm"
						/>
					)}
					<EntityLink to={link.to} className="font-medium text-on-surface">
						{link.name}
					</EntityLink>
					{link.tags.map((tag) => (
						<Badge key={tag} variant="gray">
							{tag}
						</Badge>
					))}
					{renderActions?.(link)}
					{link.removable && onRemove && (
						<button
							type="button"
							onClick={() => onRemove(link)}
							aria-label={t("admin.coachFamily.removeLabel", { name: link.name })}
							className="ml-1 inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded text-text-light hover:bg-surface-dim hover:text-status-danger-text pointer-coarse:h-11 pointer-coarse:w-11"
						>
							<Icon name={ICONS.remove} size={18} />
						</button>
					)}
				</li>
			))}
		</ul>
	);
}
