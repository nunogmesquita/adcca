import { useEffect, useState } from "react";
import {
	Field,
	FieldGroup,
	FormStep,
	GenderField,
	IdDocumentFields,
	NavButtons,
	NifField,
	PhoneField,
	YesNoField,
	ZipCodeField,
} from "@/components/form";
import { useAthleteMatchCheck } from "@/hooks/useAthleteMatchCheck";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import { type IdDocumentValue, idDocumentCheck } from "@/utils/idDocuments";
import { formProblem, validateNif, validatePhone, validateZipCode } from "@/utils/validation";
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
		value.isCaldinhasStudent !== null &&
		value.isEducatorChild !== null &&
		formProblem(
			[value.name, gender],
			[
				[value.nif, validateNif],
				idDocumentCheck(value, documentOnFile),
				[value.zipCode, validateZipCode],
				[value.phone, validatePhone],
			],
		) === null;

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
				<NifField
					value={value.nif}
					onChange={(nif) => onChange({ nif })}
					hint={t("enrollment.hints.nif")}
					autoComplete="off"
				/>
				<IdDocumentFields
					name="athlete-document"
					value={value}
					onChange={onChange}
					original={documentOnFile}
					typeClassName="sm:col-span-2"
				/>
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
				<ZipCodeField
					value={value.zipCode}
					onChange={(zipCode) => onChange({ zipCode })}
					hint={t("enrollment.hints.zipCode")}
				/>
				<Field
					label={t("enrollment.stepAthlete.city")}
					value={value.city}
					onChange={(city) => onChange({ city })}
					maxLength={60}
					autoComplete="address-level2"
				/>
				<PhoneField
					label={t(`gendered.${genderKey(gender)}.phone`)}
					value={value.phone}
					onChange={(phone) => onChange({ phone })}
					hint={t("enrollment.hints.mobile")}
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
