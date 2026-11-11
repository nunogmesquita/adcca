import { useEffect, useState } from "react";
import type { EnrollmentOutcome } from "@/api/client";
import { HOOPI_SCHOOL_KEYS } from "@/features/enrollment/enrollment.constants";
import { useActivityGroups } from "@/hooks/useActivityGroups";
import { useEnrollmentSubmit } from "@/hooks/useEnrollmentSubmit";
import { parseLocalDate } from "@/utils/dateUtils";
import { recordsPhysicalData } from "@/utils/sportRules";

interface UseEnrollmentFormStateOptions {
	schoolYear: string;
	athleteName: string;
	birthDate: string;
	onSubmitSuccess: (athleteId: string, parentId: string) => void;
	/** If provided, submission uses the renewal endpoint instead of new enrollment */
	renewalAthleteId?: string;
}

export function useEnrollmentFormState({
	schoolYear,
	athleteName,
	birthDate,
	onSubmitSuccess,
	renewalAthleteId,
}: UseEnrollmentFormStateOptions) {
	const [selections, setSelections] = useState<{ sport: string; level: string }[]>([]);

	const athleteShortName = (() => {
		const parts = athleteName.trim().split(/\s+/);
		return parts.length > 1 ? `${parts[0]} ${parts.at(-1)}` : athleteName;
	})();

	const [hasSibling, setHasSibling] = useState<boolean | null>(null);
	const [siblingName, setSiblingName] = useState("");
	const [isCoachChild, setIsCoachChild] = useState<boolean | null>(null);

	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");
	const [parentNif, setParentNif] = useState("");
	const [parentCc, setParentCc] = useState("");
	const [parentCcValidity, setParentCcValidity] = useState("");
	const [parentRelation, setParentRelation] = useState("");
	const [parentWhatsApp, setParentWhatsApp] = useState<boolean | null>(null);

	const [consentCancel, setConsentCancel] = useState(false);
	const [consentData, setConsentData] = useState(false);
	const [consentImage, setConsentImage] = useState(false);
	const [consentPhysical, setConsentPhysical] = useState(false);
	const [consentParentHeights, setConsentParentHeights] = useState(false);
	const [observations, setObservations] = useState("");
	const [submissionResult, setSubmissionResult] = useState<{
		athleteId: string;
		parentId: string;
		whatsappLinks: { sport: string; level: string; link: string }[];
		uploadToken: string | null;
		enrollments: EnrollmentOutcome[];
		calendarLinks: { sport: string; level: string; link: string }[];
	} | null>(null);

	// The physical-data declaration is only asked of futsal and volleyball players; drop an answer
	// given (or restored from a draft) for a choice of activities that no longer needs it.
	const showPhysicalConsent = recordsPhysicalData(selections.map((s) => s.sport));
	useEffect(() => {
		if (!showPhysicalConsent && consentPhysical) setConsentPhysical(false);
		if (!showPhysicalConsent && consentParentHeights) setConsentParentHeights(false);
	}, [showPhysicalConsent, consentPhysical, consentParentHeights]);

	const { activities, loading: activitiesLoading } = useActivityGroups();
	const birthYear = birthDate ? parseLocalDate(birthDate).getFullYear() : null;
	const isHoopiEligible = HOOPI_SCHOOL_KEYS.includes(schoolYear);

	const { submitting, submitError, submitFieldErrors, handleSubmit } = useEnrollmentSubmit(
		(athleteId, parentId, whatsappLinks, uploadToken, enrollments, calendarLinks) => {
			setSubmissionResult({
				athleteId,
				parentId,
				whatsappLinks,
				uploadToken,
				enrollments,
				calendarLinks,
			});
			onSubmitSuccess(athleteId, parentId);
		},
		{ athleteId: renewalAthleteId },
	);

	return {
		selections,
		setSelections,
		athleteShortName,

		hasSibling,
		setHasSibling,
		siblingName,
		setSiblingName,
		isCoachChild,
		setIsCoachChild,

		parentName,
		setParentName,
		parentEmail,
		setParentEmail,
		parentPhone,
		setParentPhone,
		parentNif,
		setParentNif,
		parentCc,
		setParentCc,
		parentCcValidity,
		setParentCcValidity,
		parentRelation,
		setParentRelation,
		parentWhatsApp,
		setParentWhatsApp,

		consentCancel,
		setConsentCancel,
		consentData,
		setConsentData,
		consentImage,
		consentPhysical,
		consentParentHeights,
		showPhysicalConsent,
		setConsentImage,
		setConsentPhysical,
		setConsentParentHeights,
		observations,
		setObservations,
		submissionResult,

		activities,
		activitiesLoading,
		birthYear,
		isHoopiEligible,

		submitting,
		submitError,
		submitFieldErrors,
		handleSubmit,
	};
}
