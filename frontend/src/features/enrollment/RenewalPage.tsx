import { useNavigate } from "react-router";
import {
	type ActivityGroupResponse,
	type AthleteRenewalData,
	fetchAthleteRenewalData,
} from "@/api/client";
import { BackButton, Button } from "@/components/ui";
import { usePortalReturn } from "@/features/parent/usePortalReturn";
import { useActivityGroups } from "@/hooks/useActivityGroups";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import { useForwardPreselection } from "./activityPreselection";
import { EnrollmentSteps } from "./components/EnrollmentSteps";
import { OwnAthletePage } from "./components/OwnAthletePage";
import { useEnrollment } from "./useEnrollment";

const SEARCH = "/inscricoes/renovacao";

export function RenewalPage() {
	const { activities, loading } = useActivityGroups();

	return (
		<OwnAthletePage searchPath={SEARCH} load={fetchAthleteRenewalData}>
			{(athlete) =>
				athlete.alreadyEnrolledInActiveSeason ? (
					<AlreadyEnrolled athlete={athlete} />
				) : (
					<RenewalForm athlete={athlete} activities={activities} activitiesLoading={loading} />
				)
			}
		</OwnAthletePage>
	);
}

interface RenewalFormProps {
	readonly athlete: AthleteRenewalData;
	readonly activities: ActivityGroupResponse[];
	readonly activitiesLoading: boolean;
}

function RenewalForm({ athlete, activities, activitiesLoading }: RenewalFormProps) {
	const navigate = useNavigate();
	const forward = useForwardPreselection();
	const portal = usePortalReturn();
	const enrollment = useEnrollment(athlete);

	return (
		<EnrollmentSteps
			enrollment={enrollment}
			activities={activities}
			activitiesLoading={activitiesLoading}
			onLeave={() => navigate(forward(SEARCH))}
			onSubmit={enrollment.submit}
			onConclude={() => navigate(portal.done("/"))}
		/>
	);
}

/** There is nothing to renew this season: the parent can change the activities instead. */
function AlreadyEnrolled({ athlete }: { readonly athlete: AthleteRenewalData }) {
	const navigate = useNavigate();
	const forward = useForwardPreselection();
	const portal = usePortalReturn();

	return (
		<div className="space-y-4">
			<p className="text-sm text-status-warning-text">
				{t(`gendered.${genderKey(athlete.gender)}.alreadyEnrolled`)}
			</p>
			<div className="flex items-center justify-between gap-4">
				<BackButton to={portal.done(forward(SEARCH))} />
				<Button onClick={() => navigate(forward(`/inscricoes/adicionar/${athlete.id}`))}>
					{t("enrollment.stepType.addActivity")}
				</Button>
			</div>
		</div>
	);
}
