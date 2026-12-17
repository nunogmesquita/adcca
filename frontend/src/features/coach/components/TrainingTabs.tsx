import { NavTabs } from "@/components/ui/NavTabs";
import { t } from "@/i18n";

interface TrainingTabsProps {
	readonly eventId: string;
}

/** The two things a coach does for one training: plan it before and record who came after. */
export function TrainingTabs({ eventId }: TrainingTabsProps) {
	return (
		<NavTabs
			label={t("coach.plan.title")}
			// Plano and Presenças are one place: Voltar leaves both for where the coach came from.
			replace
			tabs={[
				{ to: `../treinos/${eventId}`, label: t("coach.plan.tab") },
				{ to: `../presencas/${eventId}`, label: t("coach.plan.tabAttendance") },
			]}
		/>
	);
}
