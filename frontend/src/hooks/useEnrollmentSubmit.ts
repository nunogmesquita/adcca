import { useRef, useState } from "react";
import type { CreateEnrollmentRequest, EnrollmentOutcome } from "@/api/client";
import { submitEnrollment, submitRenewal } from "@/api/client";
import { ApiError } from "@/api/http";
import { getParentVerificationToken } from "@/api/parentVerification";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import type { IdDocumentType } from "@/utils/idDocuments";

const RELATION_MAP: Record<string, string> = {
	pai: "PAI",
	mae: "MAE",
	tutor: "TUTOR",
	outro: "OUTRO",
};

interface AthleteFields {
	name: string;
	birthDate: string;
	gender: string;
	schoolYear: string;
	nif: string;
	cc: string;
	ccValidity: string;
	idDocumentType: IdDocumentType;
	address: string;
	zipCode: string;
	city: string;
	phone: string;
	height: string;
	weight: string;
	isCaldinhasStudent: boolean | null;
	isEducatorChild: boolean | null;
}

interface ParentFields {
	name: string;
	email: string;
	phone: string;
	nif: string;
	cc: string;
	ccValidity: string;
	idDocumentType: IdDocumentType;
	relation: string;
	whatsApp: boolean | null;
}

export interface SubmitFields {
	athlete: AthleteFields;
	parent: ParentFields;
	selections: { sport: string; level: string }[];
	hasSibling: boolean | null;
	isCoachChild: boolean | null;
	consentCancel: boolean;
	consentData: boolean;
	consentImage: boolean;
	observations: string;
}

export function useEnrollmentSubmit(
	onSuccess: (
		athleteId: string,
		parentId: string,
		whatsappLinks: { sport: string; level: string; link: string }[],
		uploadToken: string | null,
		enrollments: EnrollmentOutcome[],
		calendarLinks: { sport: string; level: string; link: string }[],
	) => void,
	options?: { athleteId?: string },
) {
	const [submitting, setSubmitting] = useState(false);
	// One key per filled-in form: a resend after a dropped connection is the same sign-up.
	const idempotencyKey = useRef(crypto.randomUUID());
	const [submitError, setSubmitError] = useState<string | null>(null);
	const [submitFieldErrors, setSubmitFieldErrors] = useState<Record<string, string> | null>(null);

	async function handleSubmit(fields: SubmitFields) {
		setSubmitting(true);
		setSubmitError(null);
		setSubmitFieldErrors(null);

		const { athlete: a, parent: p } = fields;

		const request: CreateEnrollmentRequest = {
			athlete: {
				name: a.name.trim(),
				birthDate: a.birthDate,
				gender: a.gender,
				schoolYear: a.schoolYear,
				nif: a.nif || undefined,
				cc: a.cc || undefined,
				idDocumentType: a.idDocumentType,
				ccValidity: a.ccValidity || undefined,
				address: a.address || undefined,
				zipCode: a.zipCode || undefined,
				city: a.city || undefined,
				phone: a.phone || undefined,
				height: a.height ? Number.parseInt(a.height, 10) : undefined,
				weight: a.weight ? Number.parseInt(a.weight, 10) : undefined,
				isCaldinhasStudent: a.isCaldinhasStudent === true,
				isEducatorChild: a.isEducatorChild === true,
			},
			parent: {
				name: p.name.trim(),
				email: p.email.trim().toLowerCase(),
				phone: p.phone,
				nif: p.nif || undefined,
				cc: p.cc || undefined,
				idDocumentType: p.idDocumentType,
				ccValidity: p.ccValidity || undefined,
				relation: RELATION_MAP[p.relation] || "OUTRO",
				whatsAppConsent: p.whatsApp === true,
			},
			selections: fields.selections,
			hasSibling: fields.hasSibling === true,
			isCoachChild: fields.isCoachChild === true,
			consentCancel: fields.consentCancel,
			consentData: fields.consentData,
			consentImage: fields.consentImage || undefined,
			observations: fields.observations.trim() || undefined,
		};

		try {
			const result = options?.athleteId
				? await submitRenewal(
						{ ...request, athleteId: options.athleteId },
						getParentVerificationToken(),
					)
				: await submitEnrollment(request, getParentVerificationToken(), idempotencyKey.current);
			onSuccess(
				result.athleteId,
				result.parentId,
				result.whatsappLinks ?? [],
				result.uploadToken ?? null,
				result.enrollments ?? [],
				result.calendarLinks ?? [],
			);
		} catch (err) {
			// The field errors are listed one by one, so the banner keeps to the general summary.
			if (err instanceof ApiError) setSubmitError(err.detail);
			else setSubmitError(errorMessage(err, t("enrollment.submitError")));
			setSubmitFieldErrors(err instanceof ApiError ? (err.fieldErrors ?? null) : null);
		} finally {
			setSubmitting(false);
		}
	}

	return { submitting, submitError, submitFieldErrors, handleSubmit };
}
