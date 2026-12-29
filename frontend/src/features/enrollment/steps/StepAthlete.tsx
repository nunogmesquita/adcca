import { useEffect, useState } from "react";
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
import { type IdDocumentValue, validateIdDocument } from "@/utils/idDocuments";
import { normalizePhone, validateNif, validatePhone, validateZipCode } from "@/utils/validation";
import { DuplicateMatchDialog } from "../components/DuplicateMatchDialog";
import type { AthleteAnswers } from "../enrollmentAnswers";

interface StepAthleteProps {
	/** The birth date was asked on the activities step; here it only helps spot an athlete on file. */
	value: AthleteAnswers;
	onChange: (change: Partial<AthleteAnswers>) => void;
	/** The document on file (renewal): an unchanged CC is not held to the check digit. */
	documentOnFile: IdDocumentValue | null;
	onBack: () => void;
	onNext: () => void;
	/**
	 * Called when the parent confirms a detected duplicate (CONFIDENT match) and chooses to
	 * continue reusing the existing record. Absent on the renewal flow (where the athlete is
	 * already known), which also disables the match check.
	 */
	onConfirmedMatch?: () => void;
}

export function StepAthlete({
	value,
	onChange,
	documentOnFile,
	onBack,
	onNext,
	onConfirmedMatch,
}: Readonly<StepAthleteProps>) {
	const { gender } = value;
	const [matchDismissed, setMatchDismissed] = useState(false);
	const detectedMatch = useAthleteMatchCheck(value, onConfirmedMatch != null);
	// Once dismissed, stay quiet while the inputs keep matching (avoids re-nagging on each keypress);
	// re-arm only when the inputs stop matching. The public check carries no athlete id to key on.
	useEffect(() => {
		if (!detectedMatch) setMatchDismissed(false);
	}, [detectedMatch]);
	const activeMatch = detectedMatch && !matchDismissed ? detectedMatch : null;

	const canProceed =
		value.name.trim() !== "" &&
		gender !== "" &&
		value.isCaldinhasStudent !== null &&
		value.isEducatorChild !== null &&
		(!value.nif || validateNif(value.nif)) &&
		(!value.cc || validateIdDocument(value.idDocumentType, value.cc, documentOnFile)) &&
		(!value.zipCode || validateZipCode(value.zipCode)) &&
		(!value.phone || validatePhone(value.phone));

	return (
		<FormStep
			title={t(`gendered.${genderKey(gender)}.dataTitle`)}
			subtitle={t("enrollment.stepAthlete.subtitle")}
		>
			<FieldGroup legend={t("enrollment.stepAthlete.groupIdentity")} className="sm:grid-cols-2">
				<Field
					label={t("enrollment.stepAthlete.fullName")}
					value={value.name}
					onChange={(name) => onChange({ name })}
					autoComplete="off"
					required
					colSpan={2}
				/>
				<GenderField value={gender} onChange={(g) => onChange({ gender: g })} required />
				<YesNoField
					question={t(`gendered.${genderKey(gender)}.colegioQuestion`)}
					name="colegio-student"
					value={value.isCaldinhasStudent}
					onChange={(isCaldinhasStudent) => onChange({ isCaldinhasStudent })}
					className="sm:col-span-2"
				/>
				<YesNoField
					question={t(`gendered.${genderKey(gender)}.educatorQuestion`)}
					name="educator-child"
					value={value.isEducatorChild}
					onChange={(isEducatorChild) => onChange({ isEducatorChild })}
					className="sm:col-span-2"
				/>
			</FieldGroup>

			<FieldGroup legend={t("enrollment.stepAthlete.groupDocuments")} className="sm:grid-cols-2">
				<Field
					label={t("enrollment.stepAthlete.nif")}
					value={value.nif}
					onChange={(nif) => onChange({ nif })}
					hint={t("enrollment.hints.nif")}
					validate={validateNif}
					errorMessage={t("enrollment.validation.invalidNif")}
					digitsOnly
					maxLength={9}
					autoComplete="off"
				/>
				<IdDocumentFields
					name="athlete-document"
					type={value.idDocumentType}
					number={value.cc}
					onTypeChange={(idDocumentType) => onChange({ idDocumentType })}
					onNumberChange={(cc) => onChange({ cc })}
					original={documentOnFile}
					typeClassName="sm:col-span-2"
				/>
				<FormField label={t("components.idDocument.validityLabel")} optional>
					{(control) => (
						<>
							<DateInput
								{...control}
								value={value.ccValidity}
								onChange={(e) => onChange({ ccValidity: e.target.value })}
								className="form-input"
							/>
							<CcValidityWarning ccValidity={value.ccValidity} />
						</>
					)}
				</FormField>
			</FieldGroup>

			<FieldGroup legend={t("enrollment.stepAthlete.groupAddress")} className="sm:grid-cols-2">
				<Field
					label={t("enrollment.stepAthlete.address")}
					value={value.address}
					onChange={(address) => onChange({ address })}
					maxLength={80}
					autoComplete="street-address"
					colSpan={2}
				/>
				<Field
					label={t("enrollment.stepAthlete.zipCode")}
					value={value.zipCode}
					onChange={(zipCode) => onChange({ zipCode })}
					hint={t("enrollment.hints.zipCode")}
					validate={validateZipCode}
					errorMessage={t("enrollment.validation.invalidZipCode")}
					zipCode
				/>
				<Field
					label={t("enrollment.stepAthlete.city")}
					value={value.city}
					onChange={(city) => onChange({ city })}
					maxLength={60}
					autoComplete="address-level2"
				/>
				<Field
					label={t(`gendered.${genderKey(gender)}.phone`)}
					type="tel"
					value={value.phone}
					onChange={(phone) => onChange({ phone })}
					inputFilter={normalizePhone}
					hint={t("enrollment.hints.mobile")}
					validate={validatePhone}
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
					value={value.height}
					onChange={(height) => onChange({ height })}
				/>
				<Field
					label={t("enrollment.stepAthlete.weight")}
					type="number"
					inputMode="decimal"
					value={value.weight}
					onChange={(weight) => onChange({ weight })}
				/>
			</FieldGroup>

			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />

			<DuplicateMatchDialog
				match={activeMatch}
				gender={gender}
				onContinue={() => onConfirmedMatch?.()}
				onDismiss={() => setMatchDismissed(true)}
			/>
		</FormStep>
	);
}
