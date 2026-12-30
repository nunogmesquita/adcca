import type { EnrollmentSubmissionResponse } from "@/api/client";
import { CalendarLinks, EnrollmentOutcomeList, WhatsAppGroupLinks } from "@/components/form";

interface SubmissionOutcomeProps {
	readonly result: Pick<
		EnrollmentSubmissionResponse,
		"enrollments" | "whatsappLinks" | "calendarLinks"
	>;
}

/** What a sign-up or a change of activities gave: each activity's place, its group and its calendar. */
export function SubmissionOutcome({ result }: SubmissionOutcomeProps) {
	return (
		<>
			<EnrollmentOutcomeList outcomes={result.enrollments} />
			<WhatsAppGroupLinks links={result.whatsappLinks} />
			<CalendarLinks links={result.calendarLinks} />
		</>
	);
}
