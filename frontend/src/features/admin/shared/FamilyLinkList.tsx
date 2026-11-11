import { Badge, EntityLink, ICONS, Icon } from "@/components/ui";
import { t } from "@/i18n";

export interface FamilyLink {
	id: string;
	name: string;
	to: string;
	tags: string[];
	/** False for what comes from the guardian record: it isn't undone here. */
	removable: boolean;
}

interface FamilyLinkListProps {
	links: FamilyLink[];
	emptyText: string;
	onRemove?: (link: FamilyLink) => void;
}

/** The people linked to a record as family, each opening their own page. */
export function FamilyLinkList({ links, emptyText, onRemove }: Readonly<FamilyLinkListProps>) {
	if (links.length === 0) return <p className="text-sm text-text-light">{emptyText}</p>;

	return (
		<ul className="flex flex-wrap gap-3">
			{links.map((link) => (
				<li
					key={link.id}
					className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"
				>
					<EntityLink to={link.to} className="font-medium text-on-surface">
						{link.name}
					</EntityLink>
					{link.tags.map((tag) => (
						<Badge key={tag} variant="gray">
							{tag}
						</Badge>
					))}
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
