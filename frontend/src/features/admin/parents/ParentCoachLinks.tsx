import { fetchGuardianCoaches } from "@/api/coachFamily";
import { DetailSection } from "@/components/ui/DetailSection";
import { FamilyLinkList } from "@/features/admin/shared/FamilyLinkList";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";

/** Shows the coach this guardian also is, when there is one. */
export function ParentCoachLinks({ parentId }: Readonly<{ parentId: string }>) {
	const guardians = useAsync(fetchGuardianCoaches, []);
	const coaches = guardians.data?.find((g) => g.parentId === parentId)?.coaches ?? [];
	if (coaches.length === 0) return null;

	return (
		<DetailSection title={t("admin.coachFamily.coachTitle")}>
			<FamilyLinkList
				emptyText=""
				links={coaches.map((coach) => ({
					id: coach.coachId,
					name: coach.name,
					to: `/admin/equipa-tecnica/${coach.coachId}`,
					tags: coach.active ? [] : [t("admin.coachFamily.inactiveTag")],
					removable: false,
					avatar: { photoUrl: coach.photoUrl ?? null },
				}))}
			/>
		</DetailSection>
	);
}
