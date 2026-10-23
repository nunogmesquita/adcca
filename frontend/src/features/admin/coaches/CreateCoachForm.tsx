import type React from "react";
import { useState } from "react";
import { createCoach } from "@/api/admin.ts";
import type { CoachKind } from "@/api/coaches";
import { STAFF_ROLES, type StaffFunctionEntry } from "@/api/coachTeams";
import type { DocumentType } from "@/api/documents";
import {
	CoachKindField,
	CoachLicenseFields,
	type CoachLicenseValue,
	Field,
	FormSection,
} from "@/components/form";
import { StaffFunctionPicker, staffFunctionsProblem } from "@/components/form/StaffFunctionPicker";
import { Alert } from "@/components/ui";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";
import { hasLicences } from "@/utils/sportRules";
import {
	IBAN_MAX_LENGTH,
	isValidPtIban,
	validationMessages as msg,
	normalizeIban,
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

import {
	COACH_DOCUMENT_SLOTS,
	LICENCE_DOCUMENTS,
	StagedDocuments,
	type StagedFiles,
} from "./components/StagedDocuments";
import { uploadStagedDocuments } from "./uploadStagedDocuments";

interface CreateCoachFormProps {
	/** The coach and all the chosen documents were saved. */
	onCreated: () => void;
	/** The coach exists but some documents failed: the admin continues on its page. */
	onOpenCoach: (id: string) => void;
	onCancel: () => void;
}

const NO_LICENCE: CoachLicenseValue = { tptdNumber: "", tptdGrade: "", uefaGrade: "" };

function withoutLicenceDocuments(files: StagedFiles): StagedFiles {
	return Object.fromEntries(
		Object.entries(files).filter(([docType]) => !LICENCE_DOCUMENTS.has(docType as DocumentType)),
	);
}

export function CreateCoachForm({
	onCreated,
	onOpenCoach,
	onCancel,
}: Readonly<CreateCoachFormProps>) {
	const [fullName, setFullName] = useState("");
	const [kind, setKind] = useState<CoachKind>("COACH");
	const [staffRoles, setStaffRoles] = useState<StaffFunctionEntry[]>([]);
	const [license, setLicense] = useState<CoachLicenseValue>(NO_LICENCE);
	const [birthDate, setBirthDate] = useState("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");
	const [nif, setNif] = useState("");
	const [cc, setCc] = useState("");
	const [iban, setIban] = useState("");
	const [selectedSports, setSelectedSports] = useState<string[]>([]);
	const [monthlyPayment, setMonthlyPayment] = useState("");
	const [files, setFiles] = useState<StagedFiles>({});
	const [created, setCreated] = useState<{ id: string; failed: string[] } | null>(null);
	const licences = hasLicences(kind, selectedSports);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function forgetLicences() {
		// Nothing is saved yet, so dropping eligibility simply forgets the licence data.
		setLicense(NO_LICENCE);
		setFiles(withoutLicenceDocuments(files));
	}

	function changeKind(next: CoachKind) {
		setKind(next);
		if (!hasLicences(next, selectedSports)) forgetLicences();
	}

	function toggleSport(s: string) {
		const next = selectedSports.includes(s)
			? selectedSports.filter((x) => x !== s)
			: [...selectedSports, s];
		setSelectedSports(next);
		if (!hasLicences(kind, next)) forgetLicences();
	}

	function hasValidationErrors(): boolean {
		if (phone && !validatePhone(phone)) return true;
		if (email && !validateEmail(email)) return true;
		if (nif && !validateNif(nif)) return true;
		if (iban && !isValidPtIban(iban)) return true;
		if (kind === "STAFF" && staffFunctionsProblem(staffRoles)) return true;
		return false;
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		// The coach exists but some files did not go up: the button now opens them instead.
		if (created) {
			onOpenCoach(created.id);
			return;
		}
		if (hasValidationErrors()) {
			setError(msg.formHasErrors);
			return;
		}
		setLoading(true);
		setError(null);
		try {
			const coach = await createCoach({
				fullName,
				kind,
				staffRoles: kind === "STAFF" ? staffRoles : undefined,
				birthDate: birthDate || undefined,
				sports: selectedSports,
				phone: phone || undefined,
				email: email || undefined,
				nif: nif || undefined,
				cc: cc || undefined,
				iban: iban ? normalizeIban(iban) : undefined,
				tptdNumber: license.tptdNumber || undefined,
				tptdGrade: license.tptdGrade || undefined,
				uefaGrade: license.uefaGrade || undefined,
				monthlyPayment: monthlyPayment ? Number(monthlyPayment) : null,
			});
			const failed =
				Object.keys(files).length > 0 ? await uploadStagedDocuments(coach.id, files) : [];
			if (failed.length === 0) {
				onCreated();
			} else {
				const labels = COACH_DOCUMENT_SLOTS.filter((slot) => failed.includes(slot.docType)).map(
					(slot) => slot.label(),
				);
				setCreated({ id: coach.id, failed: labels });
			}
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
			submitLabel={
				created ? t("admin.coaches.staged.openCoach") : t("admin.coaches.form.createBtn")
			}
			loading={loading}
			error={error}
			maxWidth="max-w-2xl"
		>
			{created && (
				<Alert tone="warning" className="mb-6">
					{t("admin.coaches.staged.partialFailure", { documents: created.failed.join(", ") })}
				</Alert>
			)}
			<fieldset disabled={created !== null} className={created ? "opacity-60" : ""}>
				<FormSection title={t("admin.coaches.form.sectionPersonal")}>
					<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
						<Field
							label={t("admin.coaches.form.labelFullName")}
							value={fullName}
							onChange={setFullName}
							required
							maxLength={255}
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
							label={t("admin.coaches.form.labelIban")}
							value={iban}
							onChange={setIban}
							maxLength={IBAN_MAX_LENGTH}
							validate={isValidPtIban}
							errorMessage={t("admin.coaches.form.errorInvalidIban")}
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
					<CoachKindField value={kind} onChange={changeKind} />
					{kind === "STAFF" && (
						<div className="mt-4">
							<StaffFunctionPicker
								value={staffRoles}
								onChange={setStaffRoles}
								options={STAFF_ROLES}
								legend={t("admin.coaches.staffRoles.title")}
								hint={t("admin.coaches.staffRoles.hint")}
							/>
						</div>
					)}
				</FormSection>

				{licences && (
					<FormSection title={t("admin.coaches.sections.license")}>
						<CoachLicenseFields value={license} onChange={setLicense} />
					</FormSection>
				)}

				<FormSection title={t("admin.coaches.sections.documents")}>
					<StagedDocuments
						files={files}
						onChange={setFiles}
						disabled={created !== null}
						licences={licences}
					/>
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
			</fieldset>
		</AdminEntityForm>
	);
}
