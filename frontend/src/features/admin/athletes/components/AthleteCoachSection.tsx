import { fetchAthleteCoachFamily } from "@/api/coachFamily";
import { CoachTypeahead } from "@/components/form";
import { LoadError, LoadingState } from "@/components/ui";
import { CoachChildLinks, coachLink } from "@/features/admin/shared/CoachChildLinks";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";

interface AthleteCoachSectionProps {
	readonly athlete: { readonly id: string; readonly name: string; readonly gender: string };
}

/** The coaches who are this athlete's parents, whether or not they are the guardian. */
export function AthleteCoachSection({ athlete }: AthleteCoachSectionProps) {
	const family = useAsync(() => fetchAthleteCoachFamily(athlete.id), [athlete.id]);

	if (family.status === "loading") return <LoadingState />;
	if (family.status === "error") return <LoadError onRetry={family.reload} />;
	return (
		<CoachChildLinks
			links={family.data.coaches.map(coachLink)}
			emptyText={t("admin.coachFamily.noCoach")}
			pairOf={(coach) => ({ coach, athlete })}
			search={(pick) => <CoachTypeahead onSelect={(coach) => pick({ coach, athlete })} />}
			onChanged={family.reload}
		/>
	);
}
