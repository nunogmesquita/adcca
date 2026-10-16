import type React from "react";
import { useState } from "react";
import { createCoach } from "@/api/admin.ts";
import type { CoachKind } from "@/api/coaches";
import { CoachLicenseFields, type CoachLicenseValue, Field, FormSection } from "@/components/form";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";
import {
	validationMessages as msg,
	validateEmail,
	validateNif,
	validatePhone,
} from "@/utils/validation";

const SPORTS = [
	{ key: "futsal", label: t("common.sports.futsal") },
	{ key: "volleyball", label: t("common.sports.volleyball") },
	{ key: "chess", label: t("common.sports.chess") },
	{ key: "dance", label: t("common.sports.dance") },
	{ key: "hoopi", label: t("common.sports.hoopi") },
	{ key: "prolongamento", label: t("common.sports.prolongamento") },
];

interface CreateCoachFormProps {
	onSave: (id: string) => void;
	onCancel: () => void;
}

export function CreateCoachForm({ onSave, onCancel }: Readonly<CreateCoachFormProps>) {
	const [givenName, setGivenName] = useState("");
	const [familyName, setFamilyName] = useState("");
	const [kind, setKind] = useState<CoachKind>("COACH");
	const [license, setLicense] = useState<CoachLicenseValue>({
		tptdNumber: "",
		tptdValidUntil: "",
		uefaGrade: "",
		uefaValidUntil: "",
	});
	const [birthDate, setBirthDate] = useState("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");
	const [nif, setNif] = useState("");
	const [cc, setCc] = useState("");
	const [selectedSports, setSelectedSports] = useState<string[]>([]);
	const [monthlyPayment, setMonthlyPayment] = useState("");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function toggleSport(s: string) {
		setSelectedSports((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
	}

	function hasValidationErrors(): boolean {
		if (phone && !validatePhone(phone)) return true;
		if (email && !validateEmail(email)) return true;
		if (nif && !validateNif(nif)) return true;
		return false;
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (hasValidationErrors()) {
			setError(msg.formHasErrors);
			return;
		}
		setLoading(true);
		setError(null);
		try {
			const coach = await createCoach({
				givenName,
				familyName: familyName || undefined,
				kind,
				birthDate: birthDate || undefined,
				sports: selectedSports,
				phone: phone || undefined,
				email: email || undefined,
				nif: nif || undefined,
				cc: cc || undefined,
				tptdNumber: license.tptdNumber || undefined,
				tptdValidUntil: license.tptdValidUntil || undefined,
				uefaGrade: license.uefaGrade || undefined,
				uefaValidUntil: license.uefaValidUntil || undefined,
				monthlyPayment: monthlyPayment ? Number(monthlyPayment) : null,
			});
			onSave(coach.id);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("admin.coaches.form.errorCreate"));
		} finally {
			setLoading(false);
		}
	}

	return (
		<AdminEntityForm
			title={t("admin.coaches.form.title")}
			backLabel={t("admin.coaches.backToList")}
			onBack={onCancel}
			onSubmit={handleSubmit}
			submitLabel={t("admin.coaches.form.createBtn")}
			loading={loading}
			error={error}
			maxWidth="max-w-2xl"
		>
			<FormSection title={t("admin.coaches.form.sectionPersonal")}>
				<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
					<Field
						label={t("admin.coaches.form.labelGivenName")}
						value={givenName}
						onChange={setGivenName}
						required
						maxLength={100}
					/>
					<Field
						label={t("admin.coaches.form.labelFamilyName")}
						value={familyName}
						onChange={setFamilyName}
						maxLength={100}
					/>
					<Field
						label={t("admin.coaches.form.labelBirthDate")}
						value={birthDate}
						type="date"
						onChange={setBirthDate}
					/>
					<Field
						label={t("admin.coaches.form.labelPhone")}
						value={phone}
						onChange={setPhone}
						maxLength={9}
						digitsOnly
						validate={validatePhone}
						errorMessage={msg.invalidPhone}
					/>
					<Field
						label={t("admin.coaches.form.labelEmail")}
						value={email}
						type="email"
						onChange={setEmail}
						validate={validateEmail}
						errorMessage={msg.invalidEmail}
					/>
					<Field
						label={t("admin.coaches.form.labelNif")}
						value={nif}
						onChange={setNif}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage={msg.invalidNif}
					/>
					<Field
						label={t("admin.coaches.form.labelCc")}
						value={cc}
						onChange={setCc}
						maxLength={14}
					/>
					<Field
						label={t("admin.coaches.form.labelMonthlyPayment")}
						value={monthlyPayment}
						type="number"
						onChange={setMonthlyPayment}
					/>
				</div>
			</FormSection>

			<FormSection title={t("admin.coaches.form.labelKind")}>
				<div className="flex flex-wrap gap-4">
					{(
						[
							["COACH", t("admin.coaches.form.kindCoach")],
							["STAFF", t("admin.coaches.form.kindStaff")],
						] as const
					).map(([value, label]) => (
						<label
							key={value}
							className="flex cursor-pointer items-center gap-2 text-sm text-on-surface"
						>
							<input
								type="radio"
								name="coach-kind"
								value={value}
								checked={kind === value}
								onChange={() => setKind(value)}
							/>
							{label}
						</label>
					))}
				</div>
			</FormSection>

			<FormSection title={t("admin.coaches.sections.license")}>
				<CoachLicenseFields value={license} onChange={setLicense} />
			</FormSection>

			<FormSection title={t("admin.coaches.form.sportsLabel")}>
				<div className="flex flex-wrap gap-2">
					{SPORTS.map((s) => (
						<button
							key={s.key}
							type="button"
							onClick={() => toggleSport(s.label)}
							className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer transition ${
								selectedSports.includes(s.label)
									? "border-primary bg-primary/10 text-primary"
									: "border-border text-text-light hover:bg-bg-light"
							}`}
						>
							{s.label}
						</button>
					))}
				</div>
			</FormSection>
		</AdminEntityForm>
	);
}
