import type React from "react";
import { useState } from "react";
import { createAthlete } from "@/api/admin.ts";
import type { ParentSearchResult } from "@/api/parents";
import {
	CheckboxField,
	Field,
	FormSection,
	ParentTypeahead,
	SelectField,
} from "@/components/form";
import { RELATIONS, SCHOOL_YEARS } from "@/data/constants.ts";
import { AdminEntityForm } from "@/features/admin/shared/AdminEntityForm";
import { useAthleteForm } from "@/hooks/useAthleteForm.ts";
import { t } from "@/i18n";
import {
	validationMessages as msg,
	validateCc,
	validateEmail,
	validateHealthNumber,
	validateNif,
	validateNiss,
	validatePhone,
	validateZipCode,
	yesterdayIso,
} from "@/utils/validation";

type ParentMode = "create" | "link";

interface CreateAthleteFormProps {
	onSave: (id: string) => void;
	onCancel: () => void;
}

export function CreateAthleteForm({ onSave, onCancel }: Readonly<CreateAthleteFormProps>) {
	const {
		name,
		setName,
		birthDate,
		setBirthDate,
		gender,
		setGender,
		schoolYear,
		setSchoolYear,
		phone,
		setPhone,
		nif,
		setNif,
		cc,
		setCc,
		ccValidity,
		setCcValidity,
		niss,
		setNiss,
		healthNumber,
		setHealthNumber,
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
		isCaldinhasStudent,
		setIsCaldinhasStudent,
	} = useAthleteForm();

	// Parent mode
	const [parentMode, setParentMode] = useState<ParentMode>("create");
	const [selectedParent, setSelectedParent] = useState<ParentSearchResult | null>(null);

	// Parent (create mode)
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");
	const [parentNif, setParentNif] = useState("");
	const [parentCc, setParentCc] = useState("");
	const [parentCcValidity, setParentCcValidity] = useState("");
	const [relation, setRelation] = useState("PAI");
	const [whatsAppConsent, setWhatsAppConsent] = useState(false);

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function hasValidationErrors(): boolean {
		const checks: [string, (v: string) => boolean][] = [
			[phone, validatePhone],
			[nif, validateNif],
			[cc, validateCc],
			[niss, validateNiss],
			[healthNumber, validateHealthNumber],
			[zipCode, validateZipCode],
		];

		// Only validate parent fields in create mode
		if (parentMode === "create") {
			checks.push(
				[parentEmail, validateEmail],
				[parentPhone, validatePhone],
				[parentNif, validateNif],
			);
		}

		return checks.some(([value, validate]) => value && !validate(value));
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (hasValidationErrors()) {
			setError(msg.formHasErrors);
			return;
		}

		// Validate parent selection in link mode
		if (parentMode === "link" && !selectedParent) {
			setError(t("admin.athletes.form.parentRequired"));
			return;
		}

		setLoading(true);
		setError(null);
		try {
			const athlete = await createAthlete({
				name,
				birthDate,
				gender,
				schoolYear: schoolYear || null,
				nif: nif || null,
				cc: cc || null,
				ccValidity: ccValidity || null,
				niss: niss || null,
				healthNumber: healthNumber || null,
				address: address || null,
				zipCode: zipCode || null,
				city: city || null,
				phone: phone || null,
				height: height ? Number(height) : null,
				weight: weight ? Number(weight) : null,
				isCaldinhasStudent: isCaldinhasStudent ?? false,
				parentId: parentMode === "link" ? selectedParent?.id : undefined,
				parent:
					parentMode === "create"
						? {
								name: parentName,
								email: parentEmail,
								phone: parentPhone || null,
								nif: parentNif || null,
								cc: parentCc || null,
								ccValidity: parentCcValidity || null,
								relation,
								whatsAppConsent,
							}
						: undefined,
			});
			onSave(athlete.id);
		} catch (err) {
			setError(
				err instanceof Error ? err.message : t("common.errorGeneric", { action: "criar atleta" }),
			);
		} finally {
			setLoading(false);
		}
	}

	function handleParentModeChange(mode: ParentMode) {
		setParentMode(mode);
		if (mode === "create") {
			setSelectedParent(null);
		}
	}

	const relationLabel = RELATIONS.find((r) => r.key === selectedParent?.relation)?.label ?? "";

	return (
		<AdminEntityForm
			title={t("admin.athletes.form.title")}
			backLabel={t("admin.athletes.backToList")}
			onBack={onCancel}
			onSubmit={handleSubmit}
			submitLabel={t("admin.athletes.form.createBtn")}
			loading={loading}
			error={error}
		>
			<FormSection title="Atleta">
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<Field label="Nome" value={name} onChange={setName} required />
					<Field
						label="Data de nascimento"
						value={birthDate}
						type="date"
						onChange={setBirthDate}
						max={yesterdayIso()}
						required
					/>
					<SelectField
						label="Género"
						value={gender}
						options={[
							{ value: "M", label: "Masculino" },
							{ value: "F", label: "Feminino" },
						]}
						onChange={setGender}
						placeholder="Selecionar..."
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
						value={phone}
						onChange={setPhone}
						maxLength={9}
						digitsOnly
						validate={validatePhone}
						errorMessage={msg.invalidPhone}
					/>
					<Field
						label="NIF"
						value={nif}
						onChange={setNif}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage={msg.invalidNif}
					/>
					<Field
						label="CC"
						value={cc}
						onChange={setCc}
						maxLength={13}
						validate={validateCc}
						errorMessage={msg.invalidCc}
					/>
					<Field label="Validade CC" value={ccValidity} type="date" onChange={setCcValidity} />
					<Field
						label="NISS"
						value={niss}
						onChange={setNiss}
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
					<Field
						label="Código postal"
						value={zipCode}
						onChange={setZipCode}
						maxLength={8}
						validate={validateZipCode}
						errorMessage={msg.invalidZipCode}
					/>
					<Field label="Localidade" value={city} onChange={setCity} />
					<Field label="Altura (cm)" value={height} type="number" onChange={setHeight} />
					<Field label="Peso (kg)" value={weight} type="number" onChange={setWeight} />
					<CheckboxField
						label="Aluno das Caldinhas"
						checked={isCaldinhasStudent ?? false}
						onChange={setIsCaldinhasStudent}
					/>
				</div>
			</FormSection>

			<FormSection title="Encarregado de Educação">
				{/* Mode toggle */}
				<div className="mb-4 flex gap-2">
					<button
						type="button"
						onClick={() => handleParentModeChange("create")}
						className={`rounded-lg px-3 py-1.5 text-sm font-medium transition cursor-pointer ${
							parentMode === "create"
								? "bg-primary text-white"
								: "bg-bg-light text-text-light hover:bg-gray-200"
						}`}
					>
						{t("admin.athletes.form.parentCreate")}
					</button>
					<button
						type="button"
						onClick={() => handleParentModeChange("link")}
						className={`rounded-lg px-3 py-1.5 text-sm font-medium transition cursor-pointer ${
							parentMode === "link"
								? "bg-primary text-white"
								: "bg-bg-light text-text-light hover:bg-gray-200"
						}`}
					>
						{t("admin.athletes.form.parentLink")}
					</button>
				</div>

				{parentMode === "create" && (
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
						<Field label="Nome" value={parentName} onChange={setParentName} required />
						<Field
							label="Email"
							value={parentEmail}
							type="email"
							onChange={setParentEmail}
							validate={validateEmail}
							errorMessage={msg.invalidEmail}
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
						/>
						<SelectField
							label="Relação"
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
						<Field label="CC" value={parentCc} onChange={setParentCc} maxLength={13} />
						<Field
							label="Validade CC"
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
				)}

				{parentMode === "link" && (
					<div className="space-y-4">
						<ParentTypeahead
							onSelect={setSelectedParent}
							value={selectedParent}
							onClear={() => setSelectedParent(null)}
						/>

						{selectedParent && (
							<div className="rounded-lg border border-border bg-bg-light p-4">
								<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
									<div>
										<span className="text-text-light">Nome:</span>{" "}
										<span className="font-medium">{selectedParent.name}</span>
									</div>
									<div>
										<span className="text-text-light">Email:</span>{" "}
										<span className="font-medium">{selectedParent.email}</span>
									</div>
									{selectedParent.phone && (
										<div>
											<span className="text-text-light">Contacto:</span>{" "}
											<span className="font-medium">{selectedParent.phone}</span>
										</div>
									)}
									<div>
										<span className="text-text-light">Relação:</span>{" "}
										<span className="font-medium">{relationLabel}</span>
									</div>
									{selectedParent.athleteNames.length > 0 && (
										<div className="sm:col-span-2">
											<span className="text-text-light">Atletas:</span>{" "}
											<span className="font-medium">
												{selectedParent.athleteNames.join(", ")}
											</span>
										</div>
									)}
								</div>
								<a
									href={`/admin/encarregados-educacao/${selectedParent.id}`}
									target="_blank"
									rel="noopener noreferrer"
									className="mt-3 inline-block text-xs text-primary hover:underline"
								>
									{t("admin.athletes.form.viewParentDetail")}
								</a>
							</div>
						)}
					</div>
				)}
			</FormSection>
		</AdminEntityForm>
	);
}
