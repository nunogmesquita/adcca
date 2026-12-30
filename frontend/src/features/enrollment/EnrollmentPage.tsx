import { useNavigate } from "react-router";
import { VerifyEmailDialog } from "@/features/shared/components/VerifyEmailDialog";
import { useActivityGroups } from "@/hooks/useActivityGroups";
import { useVerifiedSubmit } from "@/hooks/useVerifiedSubmit";
import { useForwardPreselection } from "./activityPreselection";
import { EnrollmentPageFrame } from "./components/EnrollmentPageFrame";
import { EnrollmentSteps } from "./components/EnrollmentSteps";
import { useEnrollment } from "./useEnrollment";

export function EnrollmentPage() {
	const navigate = useNavigate();
	const forward = useForwardPreselection();
	const { activities, loading } = useActivityGroups();
	const enrollment = useEnrollment();
	// The parent confirms the form's email with a code right before the sign-up is sent.
	const verified = useVerifiedSubmit(enrollment.answers.parent.email, enrollment.submit);

	return (
		<EnrollmentPageFrame>
			<EnrollmentSteps
				enrollment={enrollment}
				activities={activities}
				activitiesLoading={loading}
				onLeave={() => navigate(forward("/inscricoes"))}
				onSubmit={verified.requestSubmit}
				onConclude={() => navigate("/")}
				// Duplicate failsafe: a confident match sends the parent to the renewal flow, which verifies
				// their email before showing (and prefilling from) the existing record. Athletes already
				// enrolled this season only see an informational dialog, so they never reach this callback.
				onConfirmedMatch={() => navigate("/inscricoes/renovacao")}
			/>
			<VerifyEmailDialog {...verified.dialog} />
		</EnrollmentPageFrame>
	);
}
