import { NextStep } from "@/components/ui";
import { pt, t } from "@/i18n";
import { whatsAppUrl } from "@/utils/contactLinks";

interface ProgramEnrollmentProps {
	/** From useEditionsOpen: null while loading (nothing is shown yet). */
	readonly open: boolean | null;
	/** Enrolment form route. */
	readonly enrollTo: string;
	readonly openTitle: string;
	readonly openDescription: string;
	readonly closedTitle: string;
	readonly closedDescription: string;
	/** Pre-filled WhatsApp message offered while enrolments are closed. */
	readonly whatsAppMessage: string;
}

/** Ending for programmes with editions: enrol while one is open, otherwise how to stay in touch. */
export function ProgramEnrollment({
	open,
	enrollTo,
	openTitle,
	openDescription,
	closedTitle,
	closedDescription,
	whatsAppMessage,
}: ProgramEnrollmentProps) {
	if (open === null) return null;

	return open ? (
		<NextStep
			status={{ label: t("components.programEnrollment.open"), tone: "open" }}
			title={openTitle}
			description={openDescription}
			actions={[{ label: t("components.programEnrollment.enroll"), to: enrollTo }]}
		/>
	) : (
		<NextStep
			status={{ label: t("components.programEnrollment.closed"), tone: "closed" }}
			title={closedTitle}
			description={closedDescription}
			actions={[
				{
					label: t("components.contactForm.whatsApp"),
					to: whatsAppUrl(pt.pages.contacts.phone1, whatsAppMessage),
					variant: "outline",
				},
			]}
		/>
	);
}
