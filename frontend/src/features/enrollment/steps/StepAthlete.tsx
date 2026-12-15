import { useEffect, useState } from "react";
import type { AthleteMatchResponse } from "@/api/client.ts";
import {
	CcValidityWarning,
	Field,
	FieldGroup,
	FormField,
	FormStep,
	GenderField,
	IdDocumentFields,
	NavButtons,
	YesNoField,
} from "@/components/form";
import { DateInput } from "@/components/form/DateInput";
import { useAthleteMatchCheck } from "@/hooks/useAthleteMatchCheck";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import type { IdDocumentType, IdDocumentValue } from "@/utils/idDocuments";
import { validateIdDocument } from "@/utils/idDocuments";
import { normalizePhone, validateNif } from "@/utils/validation";
import { DuplicateMatchDialog } from "../components/DuplicateMatchDialog";

const ZIP_CODE = /^\d{4}-\d{3}$/;
const MOBILE = /^9\d{8}$/;

interface StepAthleteProps {
	name: string;
	setName: (v: string) => void;
	/** Entered on the activities step; used here only to spot an athlete already on file. */
	birthDate: string;
	gender: string;
	setGender: (v: string) => void;
	nif: string;
	setNif: (v: string) => void;
	cc: string;
	setCc: (v: string) => void;
	ccValidity: string;
	setCcValidity: (v: string) => void;
	idDocumentType: IdDocumentType;
	setIdDocumentType: (v: IdDocumentType) => void;
	/** The document on file (renewal): an unchanged CC is not held to the check digit. */
	idDocumentOriginal?: IdDocumentValue | null;
	address: string;
	setAddress: (v: string) => void;
	zipCode: string;
	setZipCode: (v: string) => void;
	city: string;
	setCity: (v: string) => void;
	height: string;
	setHeight: (v: string) => void;
	weight: string;
	setWeight: (v: string) => void;
	isColegioStudent: boolean | null;
	setIsColegioStudent: (v: boolean) => void;
	/** Son or daughter of an educator of the Colégio; must be answered. */
	isEducatorChild?: boolean | null;
	setIsEducatorChild?: (v: boolean) => void;
	athletePhone: string;
	setAthletePhone: (v: string) => void;
	onBack: () => void;
	onNext: () => void;
	/**
	 * Called when the parent confirms a detected duplicate (CONFIDENT match) and chooses to
	 * continue reusing the existing record. Absent on the renewal flow (where the athlete is
	 * already known), which also disables the match check.
	 */
	onConfirmedMatch?: (match: AthleteMatchResponse) => void;
}

export function StepAthlete({
	name,
	setName,
	birthDate,
	gender,
	setGender,
	nif,
	setNif,
	cc,
	setCc,
	ccValidity,
	setCcValidity,
	idDocumentType,
	setIdDocumentType,
	idDocumentOriginal,
	address,
	setAddress,
	zipCode,
	setZipCode,
	city,
	setCity,
	height,
	setHeight,
	weight,
	setWeight,
	isColegioStudent,
	setIsColegioStudent,
	isEducatorChild = false,
	setIsEducatorChild,
	athletePhone,
	setAthletePhone,
	onBack,
	onNext,
	onConfirmedMatch,
}: Readonly<StepAthleteProps>) {
	const [matchDismissed, setMatchDismissed] = useState(false);
	const detectedMatch = useAthleteMatchCheck(
		{ name, birthDate, nif, cc },
		onConfirmedMatch != null,
	);
	// Once dismissed, stay quiet while the inputs keep matching (avoids re-nagging on each keypress);
	// re-arm only when the inputs stop matching. The public check carries no athlete id to key on.
	useEffect(() => {
		if (!detectedMatch) setMatchDismissed(false);
	}, [detectedMatch]);
	const activeMatch = detectedMatch && !matchDismissed ? detectedMatch : null;

	const nifValid = !nif || validateNif(nif);
	const ccValid = !cc || validateIdDocument(idDocumentType, cc, idDocumentOriginal);
	const zipValid = !zipCode || ZIP_CODE.test(zipCode);
	const phoneValid = !athletePhone || MOBILE.test(athletePhone);
	const canProceed =
		name.trim() &&
		gender &&
		isColegioStudent !== null &&
		isEducatorChild !== null &&
		nifValid &&
		ccValid &&
		zipValid &&
		phoneValid;

	return (
		<FormStep
			title={t(`gendered.${genderKey(gender)}.dataTitle`)}
			subtitle={t("enrollment.stepAthlete.subtitle")}
		>
			<FieldGroup legend={t("enrollment.stepAthlete.groupIdentity")} className="sm:grid-cols-2">
				<Field
					label={t("enrollment.stepAthlete.fullName")}
					value={name}
					onChange={setName}
					autoComplete="off"
					required
					colSpan={2}
				/>
				<GenderField value={gender} onChange={setGender} required />
				<YesNoField
					question={t(`gendered.${genderKey(gender)}.colegioQuestion`)}
					name="colegio-student"
					value={isColegioStudent}
					onChange={setIsColegioStudent}
					className="sm:col-span-2"
				/>
				{setIsEducatorChild && (
					<YesNoField
						question={t(`gendered.${genderKey(gender)}.educatorQuestion`)}
						name="educator-child"
						value={isEducatorChild}
						onChange={setIsEducatorChild}
						className="sm:col-span-2"
					/>
				)}
			</FieldGroup>

			<FieldGroup legend={t("enrollment.stepAthlete.groupDocuments")} className="sm:grid-cols-2">
				<Field
					label={t("enrollment.stepAthlete.nif")}
					value={nif}
					onChange={setNif}
					hint={t("enrollment.hints.nif")}
					validate={validateNif}
					errorMessage={t("enrollment.validation.invalidNif")}
					digitsOnly
					maxLength={9}
					autoComplete="off"
				/>
				<IdDocumentFields
					name="athlete-document"
					type={idDocumentType}
					number={cc}
					onTypeChange={setIdDocumentType}
					onNumberChange={setCc}
					original={idDocumentOriginal}
					typeClassName="sm:col-span-2"
				/>
				<FormField label={t("components.idDocument.validityLabel")} optional>
					{(control) => (
						<>
							<DateInput
								{...control}
								value={ccValidity}
								onChange={(e) => setCcValidity(e.target.value)}
								className="form-input"
							/>
							<CcValidityWarning ccValidity={ccValidity} />
						</>
					)}
				</FormField>
			</FieldGroup>

			<FieldGroup legend={t("enrollment.stepAthlete.groupAddress")} className="sm:grid-cols-2">
				<Field
					label={t("enrollment.stepAthlete.address")}
					value={address}
					onChange={setAddress}
					maxLength={80}
					autoComplete="street-address"
					colSpan={2}
				/>
				<Field
					label={t("enrollment.stepAthlete.zipCode")}
					value={zipCode}
					onChange={setZipCode}
					hint={t("enrollment.hints.zipCode")}
					validate={(v) => ZIP_CODE.test(v)}
					errorMessage={t("enrollment.validation.invalidZipCode")}
					zipCode
				/>
				<Field
					label={t("enrollment.stepAthlete.city")}
					value={city}
					onChange={setCity}
					maxLength={60}
					autoComplete="address-level2"
				/>
				<Field
					label={t(`gendered.${genderKey(gender)}.phone`)}
					type="tel"
					value={athletePhone}
					onChange={setAthletePhone}
					inputFilter={normalizePhone}
					hint={t("enrollment.hints.mobile")}
					validate={(v) => MOBILE.test(v)}
					errorMessage={t("enrollment.validation.invalidPhone")}
					maxLength={17}
					autoComplete="off"
				/>
			</FieldGroup>

			<FieldGroup legend={t("enrollment.stepAthlete.groupBody")} className="grid-cols-2">
				<Field
					label={t("enrollment.stepAthlete.height")}
					type="number"
					inputMode="numeric"
					value={height}
					onChange={setHeight}
				/>
				<Field
					label={t("enrollment.stepAthlete.weight")}
					type="number"
					inputMode="decimal"
					value={weight}
					onChange={setWeight}
				/>
			</FieldGroup>

			<NavButtons onBack={onBack} onNext={onNext} canProceed={!!canProceed} />

			<DuplicateMatchDialog
				match={activeMatch}
				gender={gender}
				onContinue={(m) => onConfirmedMatch?.(m)}
				onDismiss={() => setMatchDismissed(true)}
			/>
		</FormStep>
	);
}
