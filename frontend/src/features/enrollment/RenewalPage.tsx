import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { fetchAthleteRenewalData } from "@/api/client";
import { getParentVerificationToken } from "@/api/parentVerification";
import { FormPageHeader } from "@/components/form";
import { BackButton, Button } from "@/components/ui";
import { usePortalReturn } from "@/features/parent/usePortalReturn";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { useEnrollmentPageState } from "@/hooks/useEnrollmentPageState";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { genderKey } from "@/utils/genderKey";
import type { IdDocumentValue } from "@/utils/idDocuments";
import { useForwardPreselection } from "./activityPreselection";
import { buildEnrollmentStepsProps } from "./buildEnrollmentStepsProps";
import { EnrollmentSteps } from "./components/EnrollmentSteps";

export function RenewalPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const forward = useForwardPreselection();
	const portal = usePortalReturn();
	const { season } = useActiveSeason();
	const { nav, athleteForm, formState, hydrated } = useEnrollmentPageState({
		storageKey: `enrollment:renewal:${id}`,
		renewalAthleteId: id,
	});

	const { step } = nav;
	const { setForm } = athleteForm;
	const athleteName = athleteForm.name;

	const {
		setParentName,
		setParentEmail,
		setParentPhone,
		setParentNif,
		setParentCc,
		setParentCcValidity,
		setParentIdDocumentType,
		setParentRelation,
		setParentWhatsApp,
	} = formState;

	const [loadingData, setLoadingData] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [alreadyEnrolled, setAlreadyEnrolled] = useState(false);
	const [documentsOnFile, setDocumentsOnFile] = useState<{
		athlete: IdDocumentValue | null;
		parent: IdDocumentValue | null;
	}>({ athlete: null, parent: null });
	const [renewalDocuments, setRenewalDocuments] = useState<
		import("@/api/client").DocumentSummary[]
	>([]);

	// Load renewal data from API only if nothing was restored from localStorage
	useEffect(() => {
		if (!id || !hydrated) return;

		// If persistence restored data (past the first step), skip API fetch
		if (step !== "activities" || athleteName) {
			setLoadingData(false);
			return;
		}

		// The record is only served to its verified parent; without a live token, verify again.
		const token = getParentVerificationToken();
		if (!token) {
			navigate(portal.verify("/inscricoes/renovacao"), { replace: true });
			return;
		}

		setLoadingData(true);
		fetchAthleteRenewalData(id, token)
			.then((data) => {
				setForm({
					name: data.name,
					birthDate: data.birthDate,
					gender: data.gender,
					schoolYear: data.suggestedSchoolYear ?? data.schoolYear ?? "",
					nif: data.nif ?? "",
					cc: data.cc ?? "",
					ccValidity: data.ccValidity ?? "",
					idDocumentType: data.idDocumentType ?? "CITIZEN_CARD",
					address: data.address ?? "",
					zipCode: data.zipCode ?? "",
					city: data.city ?? "",
					phone: data.phone ?? "",
					height: data.height?.toString() ?? "",
					weight: data.weight?.toString() ?? "",
					isCaldinhasStudent: data.caldinhasStudent,
					isEducatorChild: data.educatorChild ?? false,
				});
				setParentName(data.parent.name);
				setParentEmail(data.parent.email);
				setParentPhone(data.parent.phone ?? "");
				setParentNif(data.parent.nif ?? "");
				setParentCc(data.parent.cc ?? "");
				setParentCcValidity(data.parent.ccValidity ?? "");
				setParentIdDocumentType(data.parent.idDocumentType ?? "CITIZEN_CARD");
				setDocumentsOnFile({
					athlete: data.cc
						? { type: data.idDocumentType ?? "CITIZEN_CARD", number: data.cc }
						: null,
					parent: data.parent.cc
						? { type: data.parent.idDocumentType ?? "CITIZEN_CARD", number: data.parent.cc }
						: null,
				});
				setParentRelation(mapRelation(data.parent.relation));
				setParentWhatsApp(data.parent.whatsAppConsent);
				setAlreadyEnrolled(data.alreadyEnrolledInActiveSeason);
				setRenewalDocuments(data.documents ?? []);
				setLoadError(null);
			})
			.catch((err) => {
				setLoadError(errorMessage(err, t("enrollment.renewal.errorLoadAthlete")));
			})
			.finally(() => setLoadingData(false));
	}, [
		id,
		navigate,
		hydrated,
		step,
		athleteName,
		setForm,
		setParentName,
		setParentEmail,
		setParentPhone,
		setParentNif,
		setParentCc,
		setParentCcValidity,
		setParentIdDocumentType,
		setParentRelation,
		setParentWhatsApp,
		portal.verify,
	]);

	const stepsProps = buildEnrollmentStepsProps({
		nav,
		athleteForm,
		formState,
		onAthleteBack: () => navigate(forward("/inscricoes/renovacao")),
		onConclude: () => navigate(portal.done("/")),
		documentsOnFile,
	});

	const pageHeader = (
		<FormPageHeader
			title={t("enrollment.pageTitle")}
			subtitle={season ? t("enrollment.season", { season }) : null}
		/>
	);

	if (loadingData) {
		return (
			<div>
				{pageHeader}
				<div className="container max-w-2xl py-10 text-center">
					<p className="text-sm text-text-light">{t("enrollment.renewal.loadingAthlete")}</p>
				</div>
			</div>
		);
	}

	if (loadError) {
		return (
			<div>
				{pageHeader}
				<div className="container max-w-2xl py-10 space-y-4">
					<p className="text-sm text-status-danger-text">{loadError}</p>
					<BackButton to={portal.done(forward("/inscricoes/renovacao"))} />
				</div>
			</div>
		);
	}

	if (alreadyEnrolled) {
		return (
			<div>
				{pageHeader}
				<div className="container max-w-2xl py-10 space-y-4">
					<p className="text-sm text-status-warning-text">
						{t(`gendered.${genderKey(athleteForm.gender)}.alreadyEnrolled`)}
					</p>
					<div className="flex items-center justify-between gap-4">
						<BackButton to={portal.done(forward("/inscricoes/renovacao"))} />
						<Button onClick={() => navigate(forward(`/inscricoes/adicionar/${id}`))}>
							{t("enrollment.stepType.addActivity")}
						</Button>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div>
			{pageHeader}

			<div className="container max-w-2xl py-10">
				<EnrollmentSteps {...stepsProps} existingDocuments={renewalDocuments} />
			</div>
		</div>
	);
}

function mapRelation(backendRelation: string): string {
	const map: Record<string, string> = {
		PAI: "pai",
		MAE: "mae",
		TUTOR: "tutor",
		OUTRO: "outro",
	};
	return map[backendRelation] ?? "";
}
