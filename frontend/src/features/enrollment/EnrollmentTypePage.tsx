import { EnrollmentPageFrame } from "./components/EnrollmentPageFrame";
import { StepType } from "./steps/StepType";

export function EnrollmentTypePage() {
	return (
		<EnrollmentPageFrame wide>
			<StepType />
		</EnrollmentPageFrame>
	);
}
