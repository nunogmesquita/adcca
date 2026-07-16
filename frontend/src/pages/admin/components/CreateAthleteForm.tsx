import { useState } from "react";
import { createAthlete } from "../../../api/admin";
import { CheckboxField, Field, Section, SelectField } from "../../../components/form";
import { RELATIONS, SCHOOL_YEARS } from "../../../data/constants";
import {
	validationMessages as msg,
	validateCc,
	validateEmail,
	validateHealthNumber,
	validateNif,
	validateNiss,
	validatePhone,
	validateZipCode,
} from "../../../utils/validation";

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
		if (phone && !validatePhone(phone)) return true;
		if (nif && !validateNif(nif)) return true;
		if (cc && !validateCc(cc)) return true;
		if (niss && !validateNiss(niss)) return true;
		if (healthNumber && !validateHealthNumber(healthNumber)) return true;
		if (zipCode && !validateZipCode(zipCode)) return true;
		if (parentEmail && !validateEmail(parentEmail)) return true;
		if (parentPhone && !validatePhone(parentPhone)) return true;
		if (parentNif && !validateNif(parentNif)) return true;
		return false;
	}

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (hasValidationErrors()) {
			setError(msg.formHasErrors);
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
						<Field label="Nome" value={name} onChange={setName} required />
						<Field
							label="Data de nascimento"
							value={birthDate}
							type="date"
							onChange={setBirthDate}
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
							checked={isCaldinhasStudent}
							onChange={setIsCaldinhasStudent}
						/>
					</div>
				</Section>

				<Section title="Encarregado de Educação">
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
