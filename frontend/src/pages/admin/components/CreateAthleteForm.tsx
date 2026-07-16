import { useState } from "react";
import { createAthlete } from "../../../api/admin";
import { validateCc, validateNif } from "../../enrollment/enrollment.utils";

const SCHOOL_YEARS = [
	{ key: "VERDINHOS", label: "Verdinhos" },
	{ key: "VERDES", label: "Verdes" },
	{ key: "LARANJAS", label: "Laranjas" },
	{ key: "AMARELOS", label: "Amarelos" },
	{ key: "AZUIS", label: "Azuis" },
	{ key: "VERMELHOS", label: "Vermelhos" },
	{ key: "ANO_1", label: "1.º Ano" },
	{ key: "ANO_2", label: "2.º Ano" },
	{ key: "ANO_3", label: "3.º Ano" },
	{ key: "ANO_4", label: "4.º Ano" },
	{ key: "ANO_5", label: "5.º Ano" },
	{ key: "ANO_6", label: "6.º Ano" },
	{ key: "ANO_7", label: "7.º Ano" },
	{ key: "ANO_8", label: "8.º Ano" },
	{ key: "ANO_9", label: "9.º Ano" },
	{ key: "ANO_10", label: "10.º Ano" },
	{ key: "ANO_11", label: "11.º Ano" },
	{ key: "ANO_12", label: "12.º Ano" },
	{ key: "ANO_FAC_1", label: "1.º Ano Faculdade" },
];

const RELATIONS = [
	{ key: "PAI", label: "Pai" },
	{ key: "MAE", label: "Mãe" },
	{ key: "TUTOR", label: "Tutor/a legal" },
	{ key: "OUTRO", label: "Outro" },
];

interface CreateAthleteFormProps {
	onSave: (id: string) => void;
	onCancel: () => void;
}

export function CreateAthleteForm({ onSave, onCancel }: CreateAthleteFormProps) {
	// Athlete
	const [name, setName] = useState("");
	const [birthDate, setBirthDate] = useState("");
	const [gender, setGender] = useState("");
	const [schoolYear, setSchoolYear] = useState("");
	const [phone, setPhone] = useState("");
	const [nif, setNif] = useState("");
	const [cc, setCc] = useState("");
	const [ccValidity, setCcValidity] = useState("");
	const [niss, setNiss] = useState("");
	const [healthNumber, setHealthNumber] = useState("");
	const [address, setAddress] = useState("");
	const [zipCode, setZipCode] = useState("");
	const [city, setCity] = useState("");
	const [height, setHeight] = useState("");
	const [weight, setWeight] = useState("");
	const [isCaldinhasStudent, setIsCaldinhasStudent] = useState(false);

	// Parent
	const [parentName, setParentName] = useState("");
	const [parentEmail, setParentEmail] = useState("");
	const [parentPhone, setParentPhone] = useState("");
	const [parentNif, setParentNif] = useState("");
	const [parentCc, setParentCc] = useState("");
	const [relation, setRelation] = useState("PAI");
	const [whatsAppConsent, setWhatsAppConsent] = useState(false);

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function hasValidationErrors(): boolean {
		if (phone && !/^9\d{8}$/.test(phone)) return true;
		if (nif && !validateNif(nif)) return true;
		if (cc && !validateCc(cc)) return true;
		if (niss && !/^\d{11}$/.test(niss)) return true;
		if (healthNumber && !/^\d{9}$/.test(healthNumber)) return true;
		if (zipCode && !/^\d{4}-\d{3}$/.test(zipCode)) return true;
		if (parentEmail && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(parentEmail))
			return true;
		if (parentPhone && !/^9\d{8}$/.test(parentPhone)) return true;
		if (parentNif && !validateNif(parentNif)) return true;
		return false;
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (hasValidationErrors()) {
			setError("Existem campos com erros de validação.");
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
				isCaldinhasStudent,
				parent: {
					name: parentName,
					email: parentEmail,
					phone: parentPhone || null,
					nif: parentNif || null,
					cc: parentCc || null,
					relation,
					whatsAppConsent,
				},
			});
			onSave(athlete.id);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao criar atleta");
		} finally {
			setLoading(false);
		}
	}

	return (
		<div className="max-w-4xl">
			<div className="flex items-center justify-between mb-6">
				<button
					type="button"
					onClick={onCancel}
					className="text-sm text-primary hover:underline cursor-pointer"
				>
					← Voltar aos atletas
				</button>
			</div>

			<div className="mb-6">
				<h1 className="font-heading text-2xl font-semibold text-gray-800">Novo atleta</h1>
			</div>

			{error && (
				<div className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
					{error}
				</div>
			)}

			<form onSubmit={handleSubmit} className="space-y-8">
				<Section title="Atleta">
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
						<Field label="Nome *" value={name} onChange={setName} required />
						<Field
							label="Data de nascimento *"
							value={birthDate}
							type="date"
							onChange={setBirthDate}
							required
						/>
						<SelectField
							label="Género *"
							value={gender}
							options={[
								{ value: "M", label: "Masculino" },
								{ value: "F", label: "Feminino" },
							]}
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
							value={phone}
							onChange={setPhone}
							maxLength={9}
							validate={(v) => /^9\d{8}$/.test(v)}
							errorMessage="Contacto inválido (9 dígitos, começando por 9)"
						/>
						<Field
							label="NIF"
							value={nif}
							onChange={setNif}
							maxLength={9}
							validate={validateNif}
							errorMessage="NIF inválido"
						/>
						<Field
							label="CC"
							value={cc}
							onChange={setCc}
							maxLength={13}
							validate={validateCc}
							errorMessage="N.º CC inválido"
						/>
						<Field label="Validade CC" value={ccValidity} type="date" onChange={setCcValidity} />
						<Field
							label="NISS"
							value={niss}
							onChange={setNiss}
							maxLength={11}
							validate={(v) => /^\d{11}$/.test(v)}
							errorMessage="NISS inválido (11 dígitos)"
						/>
						<Field
							label="N.º Utente"
							value={healthNumber}
							onChange={setHealthNumber}
							maxLength={9}
							validate={(v) => /^\d{9}$/.test(v)}
							errorMessage="N.º Utente inválido (9 dígitos)"
						/>
						<Field label="Morada" value={address} onChange={setAddress} colSpan={2} />
						<Field
							label="Código postal"
							value={zipCode}
							onChange={setZipCode}
							maxLength={8}
							validate={(v) => /^\d{4}-\d{3}$/.test(v)}
							errorMessage="Código postal inválido (formato: 0000-000)"
						/>
						<Field label="Localidade" value={city} onChange={setCity} />
						<Field label="Altura (cm)" value={height} type="number" onChange={setHeight} />
						<Field label="Peso (kg)" value={weight} type="number" onChange={setWeight} />
						<CheckboxField
							label="Aluno das Caldinhas"
							checked={isCaldinhasStudent}
							onChange={setIsCaldinhasStudent}
						/>
					</div>
				</Section>

				<Section title="Encarregado de Educação">
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
						<Field label="Nome *" value={parentName} onChange={setParentName} required />
						<Field
							label="Email *"
							value={parentEmail}
							type="email"
							onChange={setParentEmail}
							validate={(v) => /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(v)}
							errorMessage="Email inválido"
							required
						/>
						<Field
							label="Contacto"
							value={parentPhone}
							onChange={setParentPhone}
							maxLength={9}
							validate={(v) => /^9\d{8}$/.test(v)}
							errorMessage="Contacto inválido (9 dígitos, começando por 9)"
						/>
						<SelectField
							label="Relação *"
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
							validate={validateNif}
							errorMessage="NIF inválido"
						/>
						<Field label="CC" value={parentCc} onChange={setParentCc} maxLength={13} />
						<CheckboxField
							label="Consentimento WhatsApp"
							checked={whatsAppConsent}
							onChange={setWhatsAppConsent}
						/>
					</div>
				</Section>

				<div className="flex gap-3">
					<button
						type="submit"
						disabled={loading}
						className="rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
					>
						{loading ? "A guardar..." : "Criar atleta"}
					</button>
					<button
						type="button"
						onClick={onCancel}
						className="rounded-lg border border-border px-5 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
					>
						Cancelar
					</button>
				</div>
			</form>
		</div>
	);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<div className="mb-2">
			<h2 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b border-border">
				{title}
			</h2>
			{children}
		</div>
	);
}

function Field({
	label,
	value,
	type = "text",
	onChange,
	maxLength,
	validate,
	errorMessage,
	required,
	colSpan,
}: {
	label: string;
	value: string;
	type?: string;
	onChange: (v: string) => void;
	maxLength?: number;
	validate?: (v: string) => boolean;
	errorMessage?: string;
	required?: boolean;
	colSpan?: number;
}) {
	const showError = value && validate && !validate(value);
	return (
		<div className={colSpan === 2 ? "sm:col-span-2" : ""}>
			<label className="text-xs font-medium text-text-light mb-1 block">
				{label}
				<input
					type={type}
					value={value}
					onChange={(e) => onChange(e.target.value)}
					maxLength={maxLength}
					required={required}
					className={`mt-1 w-full rounded border bg-white px-3 py-1.5 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none ${showError ? "border-red-400" : "border-border"}`}
				/>
			</label>
			{showError && errorMessage && (
				<span className="mt-1 block text-xs text-red-500">{errorMessage}</span>
			)}
		</div>
	);
}

function SelectField({
	label,
	value,
	options,
	onChange,
	placeholder,
	required,
}: {
	label: string;
	value: string;
	options: { value: string; label: string }[];
	onChange: (v: string) => void;
	placeholder?: string;
	required?: boolean;
}) {
	return (
		<div>
			<label className="text-xs font-medium text-text-light mb-1 block">
				{label}
				<select
					value={value}
					onChange={(e) => onChange(e.target.value)}
					required={required}
					className="mt-1 w-full rounded border border-border bg-white px-3 py-1.5 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none"
				>
					{placeholder && <option value="">{placeholder}</option>}
					{options.map((o) => (
						<option key={o.value} value={o.value}>
							{o.label}
						</option>
					))}
				</select>
			</label>
		</div>
	);
}

function CheckboxField({
	label,
	checked,
	onChange,
}: {
	label: string;
	checked: boolean;
	onChange: (v: boolean) => void;
}) {
	return (
		<div className="flex items-center gap-2 pt-5">
			<label className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer">
				<input
					type="checkbox"
					checked={checked}
					onChange={(e) => onChange(e.target.checked)}
					className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
				/>
				{label}
			</label>
		</div>
	);
}
