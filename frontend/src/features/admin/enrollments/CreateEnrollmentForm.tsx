import type React from "react";
import { useEffect, useState } from "react";
import {
	type CreateAdminEnrollmentRequest,
	createAdminEnrollment,
	fetchSports,
} from "@/api/admin.ts";
import { CheckboxField, Field, FormSection, SelectField } from "@/components/form";
import { GENDERS, RELATIONS, SCHOOL_YEARS } from "@/data/constants.ts";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { t } from "@/i18n";
import {
	validationMessages as msg,
	validateCc,
	validateHealthNumber,
	validateNif,
	validateNiss,
	validatePhone,
} from "@/utils/validation";

interface SelectionEntry {
	id: string;
	sport: string;
	level: string;
}

interface CreateEnrollmentFormProps {
	season: string;
	onSave: () => void;
	onCancel: () => void;
}

export function CreateEnrollmentForm({
	season,
	onSave,
	onCancel,
}: Readonly<CreateEnrollmentFormProps>) {
	// Athlete fields
	const [athleteName, setAthleteName] = useState("");
	const [birthDate, setBirthDate] = useState("");
	const [gender, setGender] = useState("");
	const [schoolYear, setSchoolYear] = useState("");
	const [athleteNif, setAthleteNif] = useState("");
	const [athleteCc, setAthleteCc] = useState("");
	const [athleteNiss, setAthleteNiss] = useState("");
	const [healthNumber, setHealthNumber] = useState("");
	const [address, setAddress] = useState("");
	const [zipCode, setZipCode] = useState("");
	const [city, setCity] = useState("");
	const [athletePhone, setAthletePhone] = useState("");
	const [height, setHeight] = useState("");
	const [weight, setWeight] = useState("");
	const [isCaldinhasStudent, setIsCaldinhasStudent] = useState(false);

	// Parent fields
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");
	const [parentNif, setParentNif] = useState("");
	const [parentCc, setParentCc] = useState("");
	const [parentCcValidity, setParentCcValidity] = useState("");
	const [relation, setRelation] = useState("PAI");
	const [whatsAppConsent, setWhatsAppConsent] = useState(false);

	// Selections
	const [selections, setSelections] = useState<SelectionEntry[]>([
		{ id: crypto.randomUUID(), sport: "", level: "" },
	]);

	// Submission flags
	const [hasSibling, setHasSibling] = useState(false);
	const [isCoachChild, setIsCoachChild] = useState(false);
	const [observations, setObservations] = useState("");

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [sports, setSports] = useState<string[]>([]);

	useEffect(() => {
		fetchSports()
			.then(setSports)
			.catch(() => {});
	}, []);

	function addSelection() {
		setSelections([...selections, { id: crypto.randomUUID(), sport: "", level: "" }]);
	}

	function removeSelection(index: number) {
		if (selections.length > 1) {
			setSelections(selections.filter((_, i) => i !== index));
		}
	}

	function updateSelection(index: number, field: keyof SelectionEntry, value: string) {
		setSelections((prev) => {
			const updated = [...prev];
			const current = updated[index];
			if (current) {
				updated[index] = { ...current, [field]: value };
			}
			return updated;
		});
	}

	function hasValidationErrors(): boolean {
		const checks: [string, (v: string) => boolean][] = [
			[athletePhone, validatePhone],
			[athleteNif, validateNif],
			[athleteCc, validateCc],
			[athleteNiss, validateNiss],
			[healthNumber, validateHealthNumber],
			[parentPhone, validatePhone],
			[parentNif, validateNif],
			[parentCc, validateCc],
		];
		return checks.some(([value, validate]) => value && !validate(value));
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (hasValidationErrors()) {
			setError(msg.formHasErrors);
			return;
		}
		setLoading(true);
		setError(null);

		const request: CreateAdminEnrollmentRequest = {
			athlete: {
				name: athleteName,
				birthDate,
				gender,
				schoolYear: schoolYear || undefined,
				nif: athleteNif || undefined,
				cc: athleteCc || undefined,
				niss: athleteNiss || undefined,
				healthNumber: healthNumber || undefined,
				address: address || undefined,
				zipCode: zipCode || undefined,
				city: city || undefined,
				phone: athletePhone || undefined,
				height: height ? Number.parseInt(height, 10) : undefined,
				weight: weight ? Number.parseInt(weight, 10) : undefined,
				isCaldinhasStudent,
			},
			parent: {
				name: parentName,
				email: parentEmail,
				phone: parentPhone,
				nif: parentNif || undefined,
				cc: parentCc || undefined,
				ccValidity: parentCcValidity || undefined,
				relation,
				whatsAppConsent,
			},
			selections: selections.filter((s) => s.sport && s.level),
			hasSibling,
			isCoachChild,
			observations: observations || undefined,
		};

		try {
			await createAdminEnrollment(request, season);
			onSave();
		} catch (err) {
			setError(
				err instanceof Error
					? err.message
					: t("common.errorGeneric", { action: "criar inscrição" }),
			);
		} finally {
			setLoading(false);
		}
	}

	return (
		<AdminEntityForm
			title={t("admin.enrollments.createTitle")}
			subtitle={t("admin.activities.season", { season })}
			backLabel={t("admin.enrollments.backToEnrollments")}
			onBack={onCancel}
			onSubmit={handleSubmit}
			submitLabel={t("admin.enrollments.createLabel")}
			loading={loading}
			error={error}
		>
			{/* Athlete section */}
			<FormSection title={t("admin.enrollments.form.sectionAthlete")}>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
					<Field label="Nome" value={athleteName} onChange={setAthleteName} required />
					<Field
						label="Nascimento"
						value={birthDate}
						type="date"
						onChange={setBirthDate}
						required
					/>
					<SelectField
						label="Género"
						value={gender}
						options={GENDERS.map((g) => ({ value: g.key, label: g.label }))}
						onChange={setGender}
						required
					/>
					<SelectField
						label="Ano escolar"
						value={schoolYear}
						options={SCHOOL_YEARS.map((sy) => ({ value: sy.key, label: sy.label }))}
						onChange={setSchoolYear}
						placeholder="Selecionar..."
					/>
					<Field
						label="Contacto"
						value={athletePhone}
						onChange={setAthletePhone}
						maxLength={9}
						digitsOnly
						validate={validatePhone}
						errorMessage={msg.invalidPhone}
					/>
					<Field
						label="NIF"
						value={athleteNif}
						onChange={setAthleteNif}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage={msg.invalidNif}
					/>
					<Field
						label="CC"
						value={athleteCc}
						onChange={setAthleteCc}
						maxLength={13}
						validate={validateCc}
						errorMessage={msg.invalidCc}
					/>
					<Field
						label="NISS"
						value={athleteNiss}
						onChange={setAthleteNiss}
						maxLength={11}
						digitsOnly
						validate={validateNiss}
						errorMessage={msg.invalidNiss}
					/>
					<Field
						label="N.º Utente"
						value={healthNumber}
						onChange={setHealthNumber}
						maxLength={9}
						digitsOnly
						validate={validateHealthNumber}
						errorMessage={msg.invalidHealthNumber}
					/>
					<Field label="Morada" value={address} onChange={setAddress} colSpan={2} />
					<Field label="Código Postal" value={zipCode} onChange={setZipCode} maxLength={8} />
					<Field label="Localidade" value={city} onChange={setCity} />
					<Field label="Altura (cm)" value={height} type="number" onChange={setHeight} />
					<Field label="Peso (kg)" value={weight} type="number" onChange={setWeight} />
					<CheckboxField
						label="Aluno das Caldinhas"
						checked={isCaldinhasStudent}
						onChange={setIsCaldinhasStudent}
					/>
				</div>
			</FormSection>

			{/* Parent section */}
			<FormSection title={t("admin.enrollments.form.sectionParent")}>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
					<Field label="Nome" value={parentName} onChange={setParentName} required />
					<Field
						label="Email"
						value={parentEmail}
						type="email"
						onChange={setParentEmail}
						required
					/>
					<Field
						label="Contacto"
						value={parentPhone}
						onChange={setParentPhone}
						maxLength={9}
						digitsOnly
						validate={validatePhone}
						errorMessage={msg.invalidPhone}
						required
					/>
					<SelectField
						label="Parentesco"
						value={relation}
						options={RELATIONS.map((r) => ({ value: r.key, label: r.label }))}
						onChange={setRelation}
						required
					/>
					<Field
						label="NIF"
						value={parentNif}
						onChange={setParentNif}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage={msg.invalidNif}
					/>
					<Field
						label="CC"
						value={parentCc}
						onChange={setParentCc}
						maxLength={13}
						validate={validateCc}
						errorMessage={msg.invalidCc}
					/>
					<Field
						label="Validade do CC"
						value={parentCcValidity}
						type="date"
						onChange={setParentCcValidity}
					/>
					<CheckboxField
						label="Consentimento WhatsApp"
						checked={whatsAppConsent}
						onChange={setWhatsAppConsent}
					/>
				</div>
			</FormSection>

			{/* Selections section */}
			<FormSection title={t("admin.enrollments.form.sectionActivities")}>
				<div className="space-y-3">
					{selections.map((sel, index) => (
						<div key={sel.id} className="flex items-end gap-3">
							<div className="flex-1">
								<SelectField
									label={t("admin.enrollments.form.sportLabel")}
									value={sel.sport}
									options={sports.map((s) => ({ value: s, label: s }))}
									onChange={(v) => {
										updateSelection(index, "sport", v);
										updateSelection(index, "level", "");
									}}
									placeholder={t("common.select")}
									required
								/>
							</div>
							<div className="flex-1">
								<Field
									label={t("admin.enrollments.form.levelLabel")}
									value={sel.level}
									onChange={(v) => updateSelection(index, "level", v)}
									required
								/>
							</div>
							{selections.length > 1 && (
								<button
									type="button"
									onClick={() => removeSelection(index)}
									className="mb-0.5 rounded border border-border px-2 py-1.5 text-xs text-primary hover:bg-bg-light cursor-pointer"
									title="Remover"
								>
									✕
								</button>
							)}
						</div>
					))}
					<button
						type="button"
						onClick={addSelection}
						className="rounded border border-border px-3 py-1.5 text-xs font-medium text-text hover:bg-bg-light cursor-pointer"
					>
						{t("admin.enrollments.form.addActivity")}
					</button>
				</div>
			</FormSection>

			{/* Flags */}
			<FormSection title={t("admin.enrollments.form.sectionExtra")}>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
					<CheckboxField
						label={t("admin.enrollments.form.hasSibling")}
						checked={hasSibling}
						onChange={setHasSibling}
					/>
					<CheckboxField
						label={t("admin.enrollments.form.isCoachChild")}
						checked={isCoachChild}
						onChange={setIsCoachChild}
					/>
				</div>
				<div className="mt-4">
					<Field
						label={t("common.observations")}
						value={observations}
						onChange={setObservations}
					/>
				</div>
			</FormSection>
		</AdminEntityForm>
	);
}
