import { EmptyState, PageHeader } from "@/components/ui";
import { t } from "@/i18n";
import { ChildCard } from "../components/ChildCard";
import { useParentPortal } from "../layout/ParentPortalContext";

/** Filhos: every child of the family, the ones who left the club last. */
export function ParentChildrenPage() {
	const { me } = useParentPortal();
	return (
		<div className="space-y-4 sm:space-y-6">
			<PageHeader title={t("parent.children.title")} />
			{me.children.length === 0 ? (
				<EmptyState message={t("parent.children.empty")} variant="card" />
			) : (
				<div className="max-w-3xl space-y-2">
					{me.children.map((child) => (
						<ChildCard key={child.id} child={child} />
					))}
				</div>
			)}
		</div>
	);
}
