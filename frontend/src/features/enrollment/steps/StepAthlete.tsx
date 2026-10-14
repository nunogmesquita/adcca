import { useEffect, useState } from "react";
import type { ActivityGroupResponse, AthleteMatchResponse } from "@/api/client.ts";
import { CcValidityWarning, NavButtons } from "@/components/form";
import { SCHOOL_YEARS } from "@/data/constants.ts";
import { useAthleteMatchCheck } from "@/hooks/useAthleteMatchCheck";
import { t } from "@/i18n";
import { parseLocalDate } from "@/utils/dateUtils";
import { validateCc, validateNif, yesterdayIso } from "@/utils/validation";
import { DuplicateMatchDialog } from "../components/DuplicateMatchDialog";
import { Field } from "../components/Field";
import { ToggleBtn } from "../components/ToggleBtn";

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

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("enrollment.stepAthlete.title")}
			</h2>
			<p className="text-sm text-text-light">{t("enrollment.stepAthlete.subtitle")}</p>

			<div className="space-y-4">
				<Field label={t("enrollment.stepAthlete.fullName")} required>
					<input
						type="text"
						value={name}
						onChange={(e) => setName(e.target.value)}
						placeholder={t("enrollment.stepAthlete.fullName")}
						className="form-input"
					/>
				</Field>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label={t("enrollment.stepAthlete.birthDate")} required>
						<input
							type="date"
							value={birthDate}
							max={yesterdayIso()}
							onChange={(e) => setBirthDate(e.target.value)}
							className="form-input"
						/>
						{birthDate && !hasMatchingActivities && (
							<span className="mt-1 block text-xs text-red-500">
								{t("enrollment.stepAthlete.noBirthYearActivities")}
							</span>
						)}
					</Field>
					<Field label={t("enrollment.stepAthlete.gender")} required>
						<select
							value={gender}
							onChange={(e) => setGender(e.target.value)}
							className="form-input"
						>
							<option value="">{t("enrollment.stepAthlete.genderPlaceholder")}</option>
							<option value="M">{t("enrollment.stepAthlete.genderMale")}</option>
							<option value="F">{t("enrollment.stepAthlete.genderFemale")}</option>
						</select>
					</Field>
				</div>

				<Field label={t("enrollment.stepAthlete.schoolYear")} required>
					<select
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
				</Field>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
					<Field label={t("enrollment.stepAthlete.nif")}>
						<input
							type="text"
							value={nif}
							onChange={(e) => setNif(e.target.value.replace(/\D/g, ""))}
							placeholder="123456789"
							maxLength={9}
							className={`form-input ${nif && !nifValid ? "border-red-400" : ""}`}
						/>
						{nif && !nifValid && (
							<span className="mt-1 block text-xs text-red-500">
								{t("enrollment.validation.invalidNif")}
							</span>
						)}
					</Field>
					<Field label={t("enrollment.stepAthlete.cc")}>
						<input
							type="text"
							value={cc}
							onChange={(e) => setCc(e.target.value)}
							placeholder="12345678 9XX0"
							maxLength={14}
							className={`form-input ${cc && !ccValid ? "border-red-400" : ""}`}
						/>
						{cc && !ccValid && (
							<span className="mt-1 block text-xs text-red-500">
								{t("enrollment.validation.invalidCc")}
							</span>
						)}
					</Field>
					<Field label={t("enrollment.stepAthlete.ccValidity")}>
						<input
							type="date"
							value={ccValidity}
							onChange={(e) => setCcValidity(e.target.value)}
							className="form-input"
						/>
						<CcValidityWarning ccValidity={ccValidity} />
					</Field>
				</div>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label={t("enrollment.stepAthlete.niss")}>
						<input
							type="text"
							value={niss}
							onChange={(e) => setNiss(e.target.value.replace(/\D/g, ""))}
							placeholder="12345678901"
							maxLength={11}
							className={`form-input ${niss && !nissValid ? "border-red-400" : ""}`}
						/>
						{niss && !nissValid && (
							<span className="mt-1 block text-xs text-red-500">
								{t("enrollment.validation.invalidNiss")}
							</span>
						)}
					</Field>
					<Field label={t("enrollment.stepAthlete.utente")}>
						<input
							type="text"
							value={utente}
							onChange={(e) => setUtente(e.target.value.replace(/\D/g, ""))}
							placeholder="123456789"
							maxLength={9}
							className={`form-input ${utente && !utenteValid ? "border-red-400" : ""}`}
						/>
						{utente && !utenteValid && (
							<span className="mt-1 block text-xs text-red-500">
								{t("enrollment.validation.invalidUtente")}
							</span>
						)}
					</Field>
				</div>
				<Field label={t("enrollment.stepAthlete.address")}>
					<input
						type="text"
						value={address}
						onChange={(e) => setAddress(e.target.value)}
						placeholder={t("enrollment.stepAthlete.addressPlaceholder")}
						maxLength={80}
						className="form-input"
					/>
				</Field>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label={t("enrollment.stepAthlete.zipCode")}>
						<input
							type="text"
							value={zipCode}
							onChange={(e) => setZipCode(e.target.value)}
							placeholder={t("enrollment.stepAthlete.zipCodePlaceholder")}
							maxLength={8}
							className={`form-input ${zipCode && !/^\d{4}-\d{3}$/.test(zipCode) ? "border-red-400" : ""}`}
						/>
						{zipCode && !/^\d{4}-\d{3}$/.test(zipCode) && (
							<span className="mt-1 block text-xs text-red-500">
								{t("enrollment.validation.invalidZipCode")}
							</span>
						)}
					</Field>
					<Field label={t("enrollment.stepAthlete.city")}>
						<input
							type="text"
							value={city}
							onChange={(e) => setCity(e.target.value)}
							placeholder={t("enrollment.stepAthlete.cityPlaceholder")}
							maxLength={60}
							className="form-input"
						/>
					</Field>
				</div>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
					<Field label={t("enrollment.stepAthlete.phone")}>
						<input
							type="tel"
							value={athletePhone}
							onChange={(e) => setAthletePhone(e.target.value.replace(/\D/g, ""))}
							placeholder="912345678"
							maxLength={9}
							className={`form-input ${athletePhone && !/^9\d{8}$/.test(athletePhone) ? "border-red-400" : ""}`}
						/>
						{athletePhone && !/^9\d{8}$/.test(athletePhone) && (
							<span className="mt-1 block text-xs text-red-500">
								{t("enrollment.validation.invalidPhone")}
							</span>
						)}
					</Field>
					<Field label={t("enrollment.stepAthlete.height")}>
						<input
							type="number"
							value={height}
							onChange={(e) => setHeight(e.target.value)}
							placeholder="130"
							className="form-input"
						/>
					</Field>
					<Field label={t("enrollment.stepAthlete.weight")}>
						<input
							type="number"
							value={weight}
							onChange={(e) => setWeight(e.target.value)}
							placeholder="35"
							className="form-input"
						/>
					</Field>
				</div>

				<div>
					<p className="mb-2 text-sm font-medium text-gray-800">
						{t("enrollment.stepAthlete.colegioQuestion")}{" "}
						<span className="text-primary">{t("common.required")}</span>
					</p>
					<div className="flex gap-3">
						<ToggleBtn
							selected={isColegioStudent === true}
							onClick={() => setIsColegioStudent(true)}
						>
							{t("common.yes")}
						</ToggleBtn>
						<ToggleBtn
							selected={isColegioStudent === false}
							onClick={() => setIsColegioStudent(false)}
						>
							{t("common.no")}
						</ToggleBtn>
					</div>
				</div>
			</div>
			<NavButtons onBack={onBack} onNext={onNext} canProceed={!!canProceed} />

			<DuplicateMatchDialog
				match={activeMatch}
				onContinue={(m) => onConfirmedMatch?.(m)}
				onDismiss={() => setMatchDismissed(true)}
			/>
		</div>
	);
}
