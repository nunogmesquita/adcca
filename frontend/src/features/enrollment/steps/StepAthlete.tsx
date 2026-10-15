import { useEffect, useState } from "react";
import type { ActivityGroupResponse, AthleteMatchResponse } from "@/api/client.ts";
import {
	CcValidityWarning,
	FieldGroup,
	FormField,
	FormStep,
	NavButtons,
	useFormStep,
} from "@/components/form";
import { ChipGroup } from "@/components/ui";
import { SCHOOL_YEARS } from "@/data/constants.ts";
import { useAthleteMatchCheck } from "@/hooks/useAthleteMatchCheck";
import { t } from "@/i18n";
import { parseLocalDate } from "@/utils/dateUtils";
import { validateCc, validateNif, yesterdayIso } from "@/utils/validation";
import { DuplicateMatchDialog } from "../components/DuplicateMatchDialog";

interface StepAthleteProps {
	name: string;
	setName: (v: string) => void;
	birthDate: string;
	setBirthDate: (v: string) => void;
	schoolYear: string;
	setSchoolYear: (v: string) => void;
	gender: string;
	setGender: (v: string) => void;
	nif: string;
	setNif: (v: string) => void;
	cc: string;
	setCc: (v: string) => void;
	ccValidity: string;
	setCcValidity: (v: string) => void;
	niss: string;
	setNiss: (v: string) => void;
	utente: string;
	setUtente: (v: string) => void;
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
	athletePhone: string;
	setAthletePhone: (v: string) => void;
	activities: ActivityGroupResponse[];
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
	setBirthDate,
	schoolYear,
	setSchoolYear,
	gender,
	setGender,
	nif,
	setNif,
	cc,
	setCc,
	ccValidity,
	setCcValidity,
	niss,
	setNiss,
	utente,
	setUtente,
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
	athletePhone,
	setAthletePhone,
	activities,
	onBack,
	onNext,
	onConfirmedMatch,
}: Readonly<StepAthleteProps>) {
	const [matchDismissed, setMatchDismissed] = useState(false);
	const detectedMatch = useAthleteMatchCheck(
		{ name, birthDate, nif, cc, niss, healthNumber: utente },
		onConfirmedMatch != null,
	);
	// Once dismissed, stay quiet while the inputs keep matching (avoids re-nagging on each keypress);
	// re-arm only when the inputs stop matching. The public check carries no athlete id to key on.
	useEffect(() => {
		if (!detectedMatch) setMatchDismissed(false);
	}, [detectedMatch]);
	const activeMatch = detectedMatch && !matchDismissed ? detectedMatch : null;

	const birthYear = birthDate ? parseLocalDate(birthDate).getFullYear() : null;
	const hasMatchingActivities = birthYear
		? activities.some((a) => a.birthYears.includes(birthYear))
		: true;
	const nifValid = !nif || validateNif(nif);
	const ccValid = !cc || validateCc(cc);
	const nissValid = !niss || niss.length === 11;
	const utenteValid = !utente || utente.length === 9;
	const canProceed =
		name.trim() &&
		birthDate &&
		schoolYear &&
		gender &&
		hasMatchingActivities &&
		isColegioStudent !== null &&
		nifValid &&
		ccValid &&
		nissValid &&
		utenteValid;

	const zipValid = !zipCode || /^\d{4}-\d{3}$/.test(zipCode);
	const phoneValid = !athletePhone || /^9\d{8}$/.test(athletePhone);
	const colegioMissing = isColegioStudent === null;

	return (
		<FormStep
			title={t("enrollment.stepAthlete.title")}
			subtitle={t("enrollment.stepAthlete.subtitle")}
		>
			<FieldGroup legend={t("enrollment.stepAthlete.groupIdentity")} className="sm:grid-cols-2">
				<FormField
					label={t("enrollment.stepAthlete.fullName")}
					missing={!name.trim()}
					className="sm:col-span-2"
				>
					{(control) => (
						<input
							{...control}
							type="text"
							autoComplete="off"
							value={name}
							onChange={(e) => setName(e.target.value)}
							className="form-input"
						/>
					)}
				</FormField>
				<FormField
					label={t("enrollment.stepAthlete.birthDate")}
					missing={!birthDate}
					error={
						birthDate && !hasMatchingActivities
							? t("enrollment.stepAthlete.noBirthYearActivities")
							: null
					}
				>
					{(control) => (
						<input
							{...control}
							type="date"
							value={birthDate}
							max={yesterdayIso()}
							onChange={(e) => setBirthDate(e.target.value)}
							className="form-input"
						/>
					)}
				</FormField>
				<FormField label={t("enrollment.stepAthlete.gender")} missing={!gender}>
					{(control) => (
						<select
							{...control}
							value={gender}
							onChange={(e) => setGender(e.target.value)}
							className="form-input"
						>
							<option value="">{t("enrollment.stepAthlete.genderPlaceholder")}</option>
							<option value="M">{t("enrollment.stepAthlete.genderMale")}</option>
							<option value="F">{t("enrollment.stepAthlete.genderFemale")}</option>
						</select>
					)}
				</FormField>
				<FormField
					label={t("enrollment.stepAthlete.schoolYear")}
					hint={t("enrollment.stepAthlete.schoolYearHint")}
					missing={!schoolYear}
					className="sm:col-span-2"
				>
					{(control) => (
						<select
							{...control}
							value={schoolYear}
							onChange={(e) => setSchoolYear(e.target.value)}
							className="form-input"
						>
							<option value="">{t("enrollment.stepAthlete.schoolYearPlaceholder")}</option>
							{SCHOOL_YEARS.map((sy) => (
								<option key={sy.key} value={sy.key}>
									{sy.label}
								</option>
							))}
						</select>
					)}
				</FormField>
				<ColegioQuestion
					value={isColegioStudent}
					onChange={setIsColegioStudent}
					missing={colegioMissing}
				/>
			</FieldGroup>

			<FieldGroup legend={t("enrollment.stepAthlete.groupDocuments")} className="sm:grid-cols-2">
				<FormField
					label={t("enrollment.stepAthlete.nif")}
					optional
					hint={t("enrollment.hints.nif")}
					error={nifValid ? null : t("enrollment.validation.invalidNif")}
				>
					{(control) => (
						<input
							{...control}
							type="text"
							inputMode="numeric"
							autoComplete="off"
							value={nif}
							onChange={(e) => setNif(e.target.value.replace(/\D/g, ""))}
							maxLength={9}
							className="form-input"
						/>
					)}
				</FormField>
				<FormField
					label={t("enrollment.stepAthlete.cc")}
					optional
					hint={t("enrollment.hints.cc")}
					error={ccValid ? null : t("enrollment.validation.invalidCc")}
				>
					{(control) => (
						<input
							{...control}
							type="text"
							autoComplete="off"
							autoCapitalize="characters"
							value={cc}
							onChange={(e) => setCc(e.target.value)}
							maxLength={14}
							className="form-input"
						/>
					)}
				</FormField>
				<FormField label={t("enrollment.stepAthlete.ccValidity")} optional>
					{(control) => (
						<>
							<input
								{...control}
								type="date"
								value={ccValidity}
								onChange={(e) => setCcValidity(e.target.value)}
								className="form-input"
							/>
							<CcValidityWarning ccValidity={ccValidity} />
						</>
					)}
				</FormField>
				<FormField
					label={t("enrollment.stepAthlete.niss")}
					optional
					hint={t("enrollment.hints.niss")}
					error={nissValid ? null : t("enrollment.validation.invalidNiss")}
				>
					{(control) => (
						<input
							{...control}
							type="text"
							inputMode="numeric"
							autoComplete="off"
							value={niss}
							onChange={(e) => setNiss(e.target.value.replace(/\D/g, ""))}
							maxLength={11}
							className="form-input"
						/>
					)}
				</FormField>
				<FormField
					label={t("enrollment.stepAthlete.utente")}
					optional
					hint={t("enrollment.hints.utente")}
					error={utenteValid ? null : t("enrollment.validation.invalidUtente")}
				>
					{(control) => (
						<input
							{...control}
							type="text"
							inputMode="numeric"
							autoComplete="off"
							value={utente}
							onChange={(e) => setUtente(e.target.value.replace(/\D/g, ""))}
							maxLength={9}
							className="form-input"
						/>
					)}
				</FormField>
			</FieldGroup>

			<FieldGroup legend={t("enrollment.stepAthlete.groupAddress")} className="sm:grid-cols-2">
				<FormField label={t("enrollment.stepAthlete.address")} optional className="sm:col-span-2">
					{(control) => (
						<input
							{...control}
							type="text"
							autoComplete="street-address"
							value={address}
							onChange={(e) => setAddress(e.target.value)}
							maxLength={80}
							className="form-input"
						/>
					)}
				</FormField>
				<FormField
					label={t("enrollment.stepAthlete.zipCode")}
					optional
					hint={t("enrollment.hints.zipCode")}
					error={zipValid ? null : t("enrollment.validation.invalidZipCode")}
				>
					{(control) => (
						<input
							{...control}
							type="text"
							inputMode="numeric"
							autoComplete="postal-code"
							value={zipCode}
							onChange={(e) => setZipCode(e.target.value)}
							maxLength={8}
							className="form-input"
						/>
					)}
				</FormField>
				<FormField label={t("enrollment.stepAthlete.city")} optional>
					{(control) => (
						<input
							{...control}
							type="text"
							autoComplete="address-level2"
							value={city}
							onChange={(e) => setCity(e.target.value)}
							maxLength={60}
							className="form-input"
						/>
					)}
				</FormField>
				<FormField
					label={t("enrollment.stepAthlete.phone")}
					optional
					hint={t("enrollment.hints.mobile")}
					error={phoneValid ? null : t("enrollment.validation.invalidPhone")}
				>
					{(control) => (
						<input
							{...control}
							type="tel"
							inputMode="tel"
							autoComplete="off"
							value={athletePhone}
							onChange={(e) => setAthletePhone(e.target.value.replace(/\D/g, ""))}
							maxLength={9}
							className="form-input"
						/>
					)}
				</FormField>
			</FieldGroup>

			<FieldGroup legend={t("enrollment.stepAthlete.groupBody")} className="grid-cols-2">
				<FormField label={t("enrollment.stepAthlete.height")} optional>
					{(control) => (
						<input
							{...control}
							type="number"
							inputMode="numeric"
							value={height}
							onChange={(e) => setHeight(e.target.value)}
							className="form-input"
						/>
					)}
				</FormField>
				<FormField label={t("enrollment.stepAthlete.weight")} optional>
					{(control) => (
						<input
							{...control}
							type="number"
							inputMode="decimal"
							value={weight}
							onChange={(e) => setWeight(e.target.value)}
							className="form-input"
						/>
					)}
				</FormField>
			</FieldGroup>

			<NavButtons onBack={onBack} onNext={onNext} canProceed={!!canProceed} />

			<DuplicateMatchDialog
				match={activeMatch}
				onContinue={(m) => onConfirmedMatch?.(m)}
				onDismiss={() => setMatchDismissed(true)}
			/>
		</FormStep>
	);
}

/** "Is the child a student at one of the Colégio's schools?" as a required Sim/Não choice. */
function ColegioQuestion({
	value,
	onChange,
	missing,
}: Readonly<{ value: boolean | null; onChange: (v: boolean) => void; missing: boolean }>) {
	const step = useFormStep();
	return (
		<ChipGroup
			legend={t("enrollment.stepAthlete.colegioQuestion")}
			name="colegio-student"
			options={[
				{ value: "yes", label: t("common.yes") },
				{ value: "no", label: t("common.no") },
			]}
			value={value === null ? null : value ? "yes" : "no"}
			onChange={(v) => onChange(v === "yes")}
			required
			error={missing && step?.showErrors ? t("components.formField.chooseOne") : null}
			className="sm:col-span-2"
		/>
	);
}
