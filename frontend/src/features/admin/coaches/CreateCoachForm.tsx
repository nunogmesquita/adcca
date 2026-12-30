import { useEffect, useState } from "react";
import { fetchSports } from "@/api/activities";
import { type CoachKind, createCoach, type Gender } from "@/api/coaches";
import { STAFF_ROLES, type StaffFunctionEntry } from "@/api/coachTeams";
import {
	CheckboxField,
	CoachDetailsFields,
	type CoachDetailsValue,
	CoachKindField,
	CoachLicenseFields,
	type CoachLicenseValue,
	EmailField,
	Field,
	FormSection,
	NifField,
	PhoneField,
} from "@/components/form";
import { GenderField } from "@/components/form/GenderField";
import { StaffFunctionPicker, staffFunctionsProblem } from "@/components/form/StaffFunctionPicker";
import { MultiSelectChips } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { AdminEntityForm, type SavedWithout } from "@/features/admin/shared/AdminEntityForm";
import {
	type StagedFiles,
	uploadStagedDocuments,
} from "@/features/admin/shared/uploadStagedDocuments";
import { t } from "@/i18n";
import {
	coachDocumentLabel,
	coachDocumentsOf,
	LICENCE_DOCUMENTS,
	SECURITY_DOCUMENTS,
} from "@/utils/coachDocuments";
import { byPt } from "@/utils/portugueseOrder";
import { hasLicences } from "@/utils/sportRules";
import {
	formProblem,
	IBAN_MAX_LENGTH,
	isValidPtIban,
	normalizeIban,
	validateEmail,
	validateNif,
	validatePhone,
	validateZipCode,
} from "@/utils/validation";

import { StagedDocuments } from "./components/StagedDocuments";

interface CreateCoachFormProps {
	/** The coach and all the chosen documents were saved. */
	onCreated: () => void;
	/** The coach exists but some documents failed: the admin continues on its page. */
	onOpenCoach: (id: string) => void;
	onCancel: () => void;
}

const NO_LICENCE: CoachLicenseValue = {
	tptdNumber: "",
	tptdGrade: "",
	tptdValidity: "",
	uefaGrade: "",
};
const NO_DETAILS: CoachDetailsValue = { address: "", postalCode: "", city: "", profession: "" };

/** The files kept when a role goes: a document the person can no longer have is forgotten. */
function without(files: StagedFiles, documents: ReadonlySet<string>): StagedFiles {
	return Object.fromEntries(Object.entries(files).filter(([docType]) => !documents.has(docType)));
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
	const [gender, setGender] = useState<Gender | "">("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");
	const [nif, setNif] = useState("");
	const [cc, setCc] = useState("");
	const [ccValidity, setCcValidity] = useState("");
	const [iban, setIban] = useState("");
	const [details, setDetails] = useState<CoachDetailsValue>(NO_DETAILS);
	const [securityManager, setSecurityManager] = useState(false);
	const [selectedSports, setSelectedSports] = useState<string[]>([]);
	const [monthlyPayment, setMonthlyPayment] = useState("");
	const [files, setFiles] = useState<StagedFiles>({});
	const [savedWithout, setSavedWithout] = useState<SavedWithout | null>(null);
	const licences = hasLicences(kind, selectedSports);
	const documents = coachDocumentsOf({ kind, sports: selectedSports, securityManager, staffRoles });
	const [allSports, setAllSports] = useState<string[]>([]);

	// The server only accepts sports from its own list, so offer exactly that list.
	useEffect(() => {
		fetchSports()
			.then((sports) => setAllSports(sports.toSorted(byPt)))
			.catch(reportRequestFailure);
	}, []);

	function forgetLicences() {
		// Nothing is saved yet, so dropping eligibility simply forgets the licence data.
		setLicense(NO_LICENCE);
		setFiles(without(files, LICENCE_DOCUMENTS));
	}

	function changeSecurityManager(next: boolean) {
		setSecurityManager(next);
		if (!next) setFiles(without(files, SECURITY_DOCUMENTS));
	}

	function changeKind(next: CoachKind) {
		setKind(next);
		if (!hasLicences(next, selectedSports)) forgetLicences();
	}

	function changeSports(next: string[]) {
		setSelectedSports(next);
		if (!hasLicences(kind, next)) forgetLicences();
	}

	const problem = () =>
		(kind === "STAFF" ? staffFunctionsProblem(staffRoles) : null) ??
		formProblem(
			[gender],
			[
				[phone, validatePhone],
				[email, validateEmail],
				[nif, validateNif],
				[iban, isValidPtIban],
				[details.postalCode, validateZipCode],
			],
		);

	async function create() {
		const coach = await createCoach({
			fullName,
			kind,
			staffRoles: kind === "STAFF" ? staffRoles : undefined,
			birthDate: birthDate || undefined,
			gender: gender || "M",
			sports: selectedSports,
			phone: phone || undefined,
			email: email || undefined,
			nif: nif || undefined,
			cc: cc || undefined,
			ccValidity: ccValidity || undefined,
			iban: iban ? normalizeIban(iban) : undefined,
			address: details.address || undefined,
			postalCode: details.postalCode || undefined,
			city: details.city || undefined,
			profession: details.profession || undefined,
			securityManager,
			tptdNumber: license.tptdNumber || undefined,
			tptdGrade: license.tptdGrade || undefined,
			tptdValidity: license.tptdValidity || undefined,
			uefaGrade: license.uefaGrade || undefined,
			monthlyPayment: monthlyPayment ? Number(monthlyPayment) : null,
		});
		// A Cédula Profissional staged before the Fisioterapeuta role was dropped is not sent.
		const toUpload = documents.includes("PHYSIO_LICENCE")
			? files
			: without(files, new Set(["PHYSIO_LICENCE"]));
		const failed =
			Object.keys(toUpload).length > 0
				? await uploadStagedDocuments("COACH", coach.id, toUpload)
				: [];
		if (failed.length === 0) return onCreated();
		setSavedWithout({
			files: documents.filter((d) => failed.includes(d)).map(coachDocumentLabel),
			open: () => onOpenCoach(coach.id),
		});
	}

	return (
		<AdminEntityForm
			title={t("admin.coaches.form.title")}
			backLabel={t("admin.coaches.backToList")}
			onBack={onCancel}
			check={problem}
			onSubmit={create}
			submitLabel={t("admin.coaches.form.createBtn")}
			submitError={t("admin.coaches.form.errorCreate")}
			savedWithout={savedWithout}
			maxWidth="max-w-2xl"
		>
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
					<GenderField value={gender} onChange={setGender} required />
					<PhoneField value={phone} onChange={setPhone} />
					<EmailField value={email} onChange={setEmail} />
					<NifField value={nif} onChange={setNif} />
					<Field
						label={t("admin.coaches.form.labelCc")}
						value={cc}
						onChange={setCc}
						maxLength={14}
					/>
					<Field
						label={t("admin.coaches.form.labelCcValidity")}
						value={ccValidity}
						type="date"
						onChange={setCcValidity}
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
					<CoachDetailsFields value={details} onChange={setDetails} />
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
				<CheckboxField
					label={t("admin.coaches.securityManager.label")}
					info={{
						title: t("admin.coaches.securityManager.label"),
						text: t("admin.coaches.securityManager.info"),
					}}
					checked={securityManager}
					onChange={changeSecurityManager}
				/>
			</FormSection>

			{licences && (
				<FormSection title={t("admin.coaches.sections.license")}>
					<CoachLicenseFields value={license} onChange={setLicense} />
				</FormSection>
			)}

			<FormSection title={t("admin.coaches.sections.documents")}>
				<StagedDocuments
					documents={documents}
					files={files}
					onChange={setFiles}
					disabled={savedWithout !== null}
				/>
			</FormSection>

			<FormSection title={t("admin.coaches.form.sportsLabel")}>
				<MultiSelectChips options={allSports} selected={selectedSports} onChange={changeSports} />
			</FormSection>
		</AdminEntityForm>
	);
}
