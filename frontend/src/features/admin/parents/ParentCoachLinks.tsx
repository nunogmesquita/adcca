import { fetchGuardianCoaches } from "@/api/coachFamily";
import { DetailSection } from "@/components/ui/DetailSection";
import { coachLink } from "@/features/admin/shared/CoachChildLinks";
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
				// The coach is this very guardian: no "EE" beside the name, and nothing to undo here.
				links={coaches.map((coach) => coachLink({ ...coach, guardian: false, linked: false }))}
			/>
		</DetailSection>
	);
}
