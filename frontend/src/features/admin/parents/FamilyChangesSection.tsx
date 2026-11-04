import { fetchFamilyChanges } from "@/api/adminNotifications";
import { Panel } from "@/components/ui";
import { ChangeHistory } from "@/features/parent/components/ChangeHistory";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";

/** Everything changed in a family's data, by the parent in the portal or by the club. */
export function FamilyChangesSection({ parentId }: Readonly<{ parentId: string }>) {
	const changes = useAsync(() => fetchFamilyChanges(parentId), [parentId]);
	return (
		<Panel
			title={t("admin.parents.sections.changes")}
			status={changes.status}
			onRetry={changes.reload}
		>
			{changes.status === "ready" && <ChangeHistory changes={changes.data} viewer="club" />}
		</Panel>
	);
}
