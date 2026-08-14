import type { UpdateAthleteRequest } from "@/api/athletes";
import { CheckboxField, Field, SelectField } from "@/components/form";
import { DetailSection } from "@/features/admin/shared/DetailSection";
import { t } from "@/i18n";
import { formatSchoolYear } from "@/utils/schoolYear";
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

const SCHOOL_YEAR_OPTIONS = [
	{ value: "VERDES", label: "Verdes" },
	{ value: "LARANJAS", label: "Laranjas" },
	{ value: "AMARELOS", label: "Amarelos" },
	{ value: "AZUIS", label: "Azuis" },
	{ value: "VERMELHOS", label: "Vermelhos" },
	{ value: "ANO_1", label: "1.º Ano" },
	{ value: "ANO_2", label: "2.º Ano" },
	{ value: "ANO_3", label: "3.º Ano" },
	{ value: "ANO_4", label: "4.º Ano" },
	{ value: "ANO_5", label: "5.º Ano" },
	{ value: "ANO_6", label: "6.º Ano" },
	{ value: "ANO_7", label: "7.º Ano" },
	{ value: "ANO_8", label: "8.º Ano" },
	{ value: "ANO_9", label: "9.º Ano" },
	{ value: "ANO_10", label: "10.º Ano" },
	{ value: "ANO_11", label: "11.º Ano" },
	{ value: "ANO_12", label: "12.º Ano" },
	{ value: "ANO_FAC_1", label: "1.º Ano Faculdade" },
];

interface AthleteFormProps {
	form: UpdateAthleteRequest;
	editing: boolean;
	onChange: (form: UpdateAthleteRequest) => void;
}

export function AthleteForm({ form, editing, onChange }: Readonly<AthleteFormProps>) {
	const parent = form.parent ?? {
		name: "",
		email: "",
		phone: null,
		nif: null,
		cc: null,
		ccValidity: null,
		relation: "PAI",
		whatsAppConsent: false,
	};

	function set(patch: Partial<UpdateAthleteRequest>) {
		onChange({ ...form, ...patch });
	}
	function setParent(patch: Partial<UpdateAthleteRequest["parent"]>) {
		onChange({ ...form, parent: { ...parent, ...patch } });
	}

	return (
		<>
			<DetailSection title={t("admin.athletes.form.personalData")}>
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<Field
						label="Nome"
						value={form.name}
						required
						editing={editing}
						onChange={(v) => set({ name: v })}
					/>
					<Field
						label="Data de nascimento"
						value={form.birthDate}
						type="date"
						required
						editing={editing}
						max={yesterdayIso()}
						onChange={(v) => set({ birthDate: v })}
					/>
					<SelectField
						label="Género"
						value={form.gender}
						options={[
							{ value: "M", label: "Masculino" },
							{ value: "F", label: "Feminino" },
						]}
						required
						editing={editing}
						onChange={(v) => set({ gender: v })}
					/>
					<SelectField
						label="Ano escolar"
						value={form.schoolYear ?? ""}
						options={SCHOOL_YEAR_OPTIONS}
						nullable
						nullLabel={t("admin.athletes.form.noSchoolYear")}
						displayValue={formatSchoolYear(form.schoolYear)}
						editing={editing}
						onChange={(v) => set({ schoolYear: v || null })}
					/>
					<Field
						label="Contacto"
						value={form.phone ?? ""}
						editing={editing}
						onChange={(v) => set({ phone: v || null })}
						maxLength={9}
						digitsOnly
						validate={validatePhone}
						errorMessage={msg.invalidPhone}
					/>
					<Field
						label="NIF"
						value={form.nif ?? ""}
						editing={editing}
						onChange={(v) => set({ nif: v || null })}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage={msg.invalidNif}
					/>
					<Field
						label="CC"
						value={form.cc ?? ""}
						editing={editing}
						onChange={(v) => set({ cc: v || null })}
						maxLength={13}
						validate={validateCc}
						errorMessage={msg.invalidCc}
					/>
					<Field
						label="Validade CC"
						value={form.ccValidity ?? ""}
						type="date"
						editing={editing}
						onChange={(v) => set({ ccValidity: v || null })}
					/>
					<Field
						label="NISS"
						value={form.niss ?? ""}
						editing={editing}
						onChange={(v) => set({ niss: v || null })}
						maxLength={11}
						digitsOnly
						validate={validateNiss}
						errorMessage={msg.invalidNiss}
					/>
					<Field
						label="N.º Utente"
						value={form.healthNumber ?? ""}
						editing={editing}
						onChange={(v) => set({ healthNumber: v || null })}
						maxLength={9}
						digitsOnly
						validate={validateHealthNumber}
						errorMessage={msg.invalidHealthNumber}
					/>
					<Field
						label="Morada"
						value={form.address ?? ""}
						editing={editing}
						onChange={(v) => set({ address: v || null })}
					/>
					<Field
						label="Código postal"
						value={form.zipCode ?? ""}
						editing={editing}
						onChange={(v) => set({ zipCode: v || null })}
						maxLength={8}
						validate={validateZipCode}
						errorMessage={msg.invalidZipCode}
					/>
					<Field
						label="Localidade"
						value={form.city ?? ""}
						editing={editing}
						onChange={(v) => set({ city: v || null })}
					/>
					<Field
						label="Altura (cm)"
						value={form.height != null ? String(form.height) : ""}
						type="number"
						editing={editing}
						onChange={(v) => set({ height: v ? Number(v) : null })}
					/>
					<Field
						label="Peso (kg)"
						value={form.weight != null ? String(form.weight) : ""}
						type="number"
						editing={editing}
						onChange={(v) => set({ weight: v ? Number(v) : null })}
					/>
					<CheckboxField
						label={t("admin.athletes.form.caldinhasStudent")}
						checked={form.isCaldinhasStudent}
						editing={editing}
						onChange={(v) => set({ isCaldinhasStudent: v })}
					/>
				</div>
			</DetailSection>

			<DetailSection title={t("admin.athletes.form.parent")}>
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<Field
						label="Nome"
						value={parent.name}
						required
						editing={editing}
						onChange={(v) => setParent({ name: v })}
					/>
					<Field
						label="Email"
						value={parent.email}
						type="email"
						required
						editing={editing}
						onChange={(v) => setParent({ email: v })}
						validate={validateEmail}
						errorMessage={msg.invalidEmail}
					/>
					<Field
						label="Contacto"
						value={parent.phone ?? ""}
						editing={editing}
						onChange={(v) => setParent({ phone: v })}
						maxLength={9}
						digitsOnly
						validate={validatePhone}
						errorMessage={msg.invalidPhone}
					/>
					<Field
						label="NIF"
						value={parent.nif ?? ""}
						editing={editing}
						onChange={(v) => setParent({ nif: v || null })}
						maxLength={9}
						digitsOnly
						validate={validateNif}
						errorMessage={msg.invalidNif}
					/>
					<Field
						label="CC"
						value={parent.cc ?? ""}
						editing={editing}
						onChange={(v) => setParent({ cc: v || null })}
						maxLength={13}
						validate={validateCc}
						errorMessage={msg.invalidCc}
					/>
					<Field
						label="Validade CC"
						value={parent.ccValidity ?? ""}
						type="date"
						editing={editing}
						onChange={(v) => setParent({ ccValidity: v || null })}
					/>
					<SelectField
						label="Relação"
						value={parent.relation}
						options={[
							{ value: "PAI", label: "Pai" },
							{ value: "MAE", label: "Mãe" },
							{ value: "TUTOR", label: "Tutor" },
							{ value: "OUTRO", label: "Outro" },
						]}
						required
						editing={editing}
						onChange={(v) => setParent({ relation: v })}
					/>
					<CheckboxField
						label={t("admin.athletes.form.whatsAppConsent")}
						checked={parent.whatsAppConsent}
						editing={editing}
						onChange={(v) => setParent({ whatsAppConsent: v })}
					/>
				</div>
			</DetailSection>
		</>
	);
}
