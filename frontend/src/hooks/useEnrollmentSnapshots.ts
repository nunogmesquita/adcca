import { useCallback } from "react";
import type { AthleteFormState } from "@/hooks/useAthleteForm";
import type { EnrollmentPersistedState } from "@/hooks/useEnrollmentPersistence";

export interface SnapshotValues {
	step: string;
	athleteForm: AthleteFormState;
	parentName: string;
	parentEmail: string;
	parentPhone: string;
	parentNif: string;
	parentCc: string;
	parentCcValidity: string;
	parentRelation: string;
	parentWhatsApp: boolean | null;
	selections: { sport: string; level: string }[];
	hasSibling: boolean | null;
	siblingName: string;
	isCoachChild: boolean | null;
	consentCancel: boolean;
	consentData: boolean;
	consentImage: boolean;
	consentPhysical: boolean;
	consentParentHeights: boolean;
	observations: string;
}

export interface SnapshotSetters {
	validSteps: string[];
	setStep: (s: string) => void;
	setAthleteForm: (f: AthleteFormState) => void;
	setParentName: (v: string) => void;
	setParentEmail: (v: string) => void;
	setParentPhone: (v: string) => void;
	setParentNif: (v: string) => void;
	setParentCc: (v: string) => void;
	setParentCcValidity: (v: string) => void;
	setParentRelation: (v: string) => void;
	setParentWhatsApp: (v: boolean | null) => void;
	setSelections: (v: { sport: string; level: string }[]) => void;
	setHasSibling: (v: boolean | null) => void;
	setSiblingName: (v: string) => void;
	setIsCoachChild: (v: boolean | null) => void;
	setConsentCancel: (v: boolean) => void;
	setConsentData: (v: boolean) => void;
	setConsentImage: (v: boolean) => void;
	setConsentPhysical: (v: boolean) => void;
	setConsentParentHeights: (v: boolean) => void;
	setObservations: (v: string) => void;
}

/**
 * Builds memoized getSnapshot/restoreSnapshot callbacks for enrollment persistence.
 * Shared between EnrollmentPage and RenewalPage to eliminate duplication.
 */
export function useEnrollmentSnapshots(values: SnapshotValues, setters: SnapshotSetters) {
	const getSnapshot = useCallback(
		(): EnrollmentPersistedState => ({
			step: values.step,
			athlete: values.athleteForm,
			parent: {
				name: values.parentName,
				email: values.parentEmail,
				phone: values.parentPhone,
				nif: values.parentNif,
				cc: values.parentCc,
				ccValidity: values.parentCcValidity,
				relation: values.parentRelation,
				whatsApp: values.parentWhatsApp,
			},
			selections: values.selections,
			hasSibling: values.hasSibling,
			siblingName: values.siblingName,
			isCoachChild: values.isCoachChild,
			consentCancel: values.consentCancel,
			consentData: values.consentData,
			consentImage: values.consentImage,
			consentPhysical: values.consentPhysical,
			consentParentHeights: values.consentParentHeights,
			observations: values.observations,
		}),
		[
			values.step,
			values.athleteForm,
			values.parentName,
			values.parentEmail,
			values.parentPhone,
			values.parentNif,
			values.parentCc,
			values.parentCcValidity,
			values.parentRelation,
			values.parentWhatsApp,
			values.selections,
			values.hasSibling,
			values.siblingName,
			values.isCoachChild,
			values.consentCancel,
			values.consentData,
			values.consentImage,
			values.consentPhysical,
			values.consentParentHeights,
			values.observations,
		],
	);

	const restoreSnapshot = useCallback(
		(data: EnrollmentPersistedState) => {
			if (data.step && setters.validSteps.includes(data.step)) {
				setters.setStep(data.step);
			}
			if (data.athlete) setters.setAthleteForm(data.athlete);
			if (data.parent) {
				setters.setParentName(data.parent.name);
				setters.setParentEmail(data.parent.email);
				setters.setParentPhone(data.parent.phone);
				setters.setParentNif(data.parent.nif);
				setters.setParentCc(data.parent.cc);
				setters.setParentCcValidity(data.parent.ccValidity);
				setters.setParentRelation(data.parent.relation);
				setters.setParentWhatsApp(data.parent.whatsApp);
			}
			if (data.selections) setters.setSelections(data.selections);
			if (data.hasSibling !== undefined) setters.setHasSibling(data.hasSibling);
			if (data.siblingName !== undefined) setters.setSiblingName(data.siblingName);
			if (data.isCoachChild !== undefined) setters.setIsCoachChild(data.isCoachChild);
			if (data.consentCancel !== undefined) setters.setConsentCancel(data.consentCancel);
			if (data.consentData !== undefined) setters.setConsentData(data.consentData);
			if (data.consentImage !== undefined) setters.setConsentImage(data.consentImage);
			if (data.consentPhysical !== undefined) setters.setConsentPhysical(data.consentPhysical);
			if (data.consentParentHeights !== undefined)
				setters.setConsentParentHeights(data.consentParentHeights);
			if (data.observations !== undefined) setters.setObservations(data.observations);
		},
		[
			setters.setAthleteForm,
			setters.setParentName,
			setters.setParentEmail,
			setters.setParentPhone,
			setters.setParentNif,
			setters.setParentCc,
			setters.setParentCcValidity,
			setters.setParentRelation,
			setters.setParentWhatsApp,
			setters.setSelections,
			setters.setHasSibling,
			setters.setSiblingName,
			setters.setIsCoachChild,
			setters.setConsentCancel,
			setters.setConsentData,
			setters.setConsentImage,
			setters.setConsentPhysical,
			setters.setConsentParentHeights,
			setters.setObservations,
			setters.setStep,
			setters.validSteps,
		],
	);

	return { getSnapshot, restoreSnapshot };
}
