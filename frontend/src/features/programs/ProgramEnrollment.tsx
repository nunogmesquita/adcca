import { NextStep } from "@/components/ui";
import { pt, t } from "@/i18n";
import { whatsAppUrl } from "@/utils/contactLinks";

interface ProgramEnrollmentProps {
	/** From useEditionsOpen: null while loading (nothing is shown yet). */
	readonly open: boolean | null;
	/** Enrolment form route. */
	readonly enrollTo: string;
	/** Needed only when the programme can be open. */
	readonly openTitle?: string;
	readonly openDescription?: string;
	readonly closedTitle: string;
	readonly closedDescription: string;
	/** Pre-filled WhatsApp message offered while enrolments are closed. */
	readonly whatsAppMessage: string;
	/** Inside a form column rather than as a page band. */
	readonly bare?: boolean;
	/** Where the closed screen's Voltar goes, on the enrolment pages. */
	readonly backTo?: string;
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
	bare = false,
	backTo,
}: ProgramEnrollmentProps) {
	if (open === null) return null;

	return open ? (
		<NextStep
			bare={bare}
			status={{ label: t("components.programEnrollment.open"), tone: "open" }}
			title={openTitle ?? ""}
			description={openDescription}
			actions={[{ label: t("components.programEnrollment.enroll"), to: enrollTo }]}
		/>
	) : (
		<NextStep
			bare={bare}
			status={{ label: t("components.programEnrollment.closed"), tone: "closed" }}
			title={closedTitle}
			description={closedDescription}
			actions={[
				{
					label: t("components.contactForm.whatsApp"),
					to: whatsAppUrl(pt.pages.contacts.phone1, whatsAppMessage),
					variant: "outline",
				},
				// Left of WhatsApp like every Voltar, but below it on a phone.
				...(backTo
					? [
							{
								label: t("common.back"),
								to: backTo,
								variant: "ghost" as const,
								size: "md" as const,
								className: "sm:-ml-5 sm:order-first",
							},
						]
					: []),
			]}
		/>
	);
}
