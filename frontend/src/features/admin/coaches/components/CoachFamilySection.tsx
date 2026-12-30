import type { Coach } from "@/api/coaches";
import { type CoachFamilyChild, fetchCoachFamily } from "@/api/coachFamily";
import { AthleteTypeahead } from "@/components/form";
import { EntityLink, LoadError, LoadingState } from "@/components/ui";
import { CoachChildLinks } from "@/features/admin/shared/CoachChildLinks";
import type { FamilyLink } from "@/features/admin/shared/FamilyLinkList";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";

function childLink(child: CoachFamilyChild): FamilyLink {
	return {
		id: child.athleteId,
		name: child.name,
		to: `/admin/atletas/${child.athleteId}`,
		tags: [
			...(child.guardian ? [t("admin.coachFamily.guardianTag")] : []),
			...(child.archived ? [t(`gendered.${genderKey(child.gender)}.archived`)] : []),
		],
		removable: child.linked,
		avatar: { photoUrl: child.photoUrl },
	};
}

/** A coach's children, and their guardian record if they are also an encarregado de educação. */
export function CoachFamilySection({ coach }: Readonly<{ coach: Coach }>) {
	const family = useAsync(() => fetchCoachFamily(coach.id), [coach.id]);

	if (family.status === "loading") return <LoadingState />;
	if (family.status === "error") return <LoadError onRetry={family.reload} />;
	const { children, guardianRecords } = family.data;

	return (
		<div className="space-y-4">
			{guardianRecords.length > 0 && (
				<p className="text-sm text-on-surface">
					{t("admin.coachFamily.alsoGuardian")}{" "}
					{guardianRecords.map((record, i) => (
						<span key={record.parentId}>
							{i > 0 && ", "}
							<EntityLink
								to={`/admin/encarregados-educacao/${record.parentId}`}
								className="font-medium"
							>
								{record.name}
							</EntityLink>
						</span>
					))}
				</p>
			)}
			<CoachChildLinks
				links={children.map(childLink)}
				emptyText={t("admin.coachFamily.noChildren")}
				pairOf={({ id, name }) => ({
					coach,
					athlete: { id, name, gender: children.find((c) => c.athleteId === id)?.gender ?? "" },
				})}
				search={(pick) =>
					coach.active && <AthleteTypeahead onSelect={(athlete) => pick({ coach, athlete })} />
				}
				onChanged={family.reload}
			/>
		</div>
	);
}
