import type { CoachResource, ResourceKind } from "@/api/coachResources";
import { ActionMenu } from "@/components/ui";
import { t } from "@/i18n";

const ICONS: Record<ResourceKind, string> = {
	LINK: "link",
	VIDEO: "smart_display",
	PDF: "picture_as_pdf",
};

function byline(resource: CoachResource): string {
	const origin = resource.source ?? t(`coach.resources.kind.${resource.kind}`);
	return resource.authorName
		? t("coach.resources.addedBy", { origin, author: resource.authorName })
		: origin;
}

interface ResourceRowProps {
	readonly resource: CoachResource;
	readonly onEdit: (resource: CoachResource) => void;
	readonly onDelete: (resource: CoachResource) => void;
}

/** One entry of Documentação: what it is, where it comes from, and opening it in a new tab. */
export function ResourceRow({ resource, onEdit, onDelete }: ResourceRowProps) {
	return (
		<li className="flex min-h-14 items-center gap-3 py-2">
			<span
				className="material-symbols-outlined shrink-0 text-on-surface-variant"
				aria-hidden="true"
			>
				{ICONS[resource.kind]}
			</span>
			<div className="min-w-0 flex-1">
				{resource.url ? (
					<a
						href={resource.url}
						target="_blank"
						rel="noopener noreferrer"
						className="block font-semibold text-on-surface hover:text-primary hover:underline"
					>
						{resource.title}
					</a>
				) : (
					<span className="block font-semibold text-on-surface">{resource.title}</span>
				)}
				<span className="block text-sm text-on-surface-variant">{byline(resource)}</span>
			</div>
			{resource.canManage && (
				<ActionMenu
					label={t("coach.resources.more")}
					icon="more_horiz"
					actions={[
						{
							key: "edit",
							label: t("coach.resources.edit.action"),
							icon: "edit",
							onSelect: () => onEdit(resource),
						},
						{
							key: "delete",
							label: t("coach.resources.delete.action"),
							icon: "delete",
							variant: "danger",
							onSelect: () => onDelete(resource),
						},
					]}
				/>
			)}
		</li>
	);
}
