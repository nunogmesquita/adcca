import { CheckboxField, Field, SelectField } from "@/components/form";
import { GENDERS, SCHOOL_YEARS } from "@/data/constants.ts";
import {
	validationMessages as msg,
	validateCc,
	validateHealthNumber,
	validateNif,
	validateNiss,
	validatePhone,
	yesterdayIso,
} from "@/utils/validation";

interface AthleteFieldsGridProps {
	athleteName: string;
	birthDate: string;
	gender: string;
	schoolYear: string;
	athletePhone: string;
	athleteNif: string;
	athleteCc: string;
	athleteNiss: string;
	healthNumber: string;
	address: string;
	zipCode: string;
	city: string;
	height: string;
	weight: string;
	isCaldinhasStudent: boolean;
	editing?: boolean;
	onAthleteName: (v: string) => void;
	onBirthDate: (v: string) => void;
	onGender: (v: string) => void;
	onSchoolYear: (v: string) => void;
	onAthletePhone: (v: string) => void;
	onAthleteNif: (v: string) => void;
	onAthleteCc: (v: string) => void;
	onAthleteNiss: (v: string) => void;
	onHealthNumber: (v: string) => void;
	onAddress: (v: string) => void;
	onZipCode: (v: string) => void;
	onCity: (v: string) => void;
	onHeight: (v: string) => void;
	onWeight: (v: string) => void;
	onIsCaldinhasStudent: (v: boolean) => void;
}

export function AthleteFieldsGrid({
	athleteName,
	birthDate,
	gender,
	schoolYear,
	athletePhone,
	athleteNif,
	athleteCc,
	athleteNiss,
	healthNumber,
	address,
	zipCode,
	city,
	height,
	weight,
	isCaldinhasStudent,
	editing,
	onAthleteName,
	onBirthDate,
	onGender,
	onSchoolYear,
	onAthletePhone,
	onAthleteNif,
	onAthleteCc,
	onAthleteNiss,
	onHealthNumber,
	onAddress,
	onZipCode,
	onCity,
	onHeight,
	onWeight,
	onIsCaldinhasStudent,
}: Readonly<AthleteFieldsGridProps>) {
	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
			<Field label="Nome" value={athleteName} editing={editing} onChange={onAthleteName} required />
			<Field
				label="Nascimento"
				value={birthDate}
				type="date"
				editing={editing}
				max={yesterdayIso()}
				onChange={onBirthDate}
				required
			/>
			<SelectField
				label="Género"
				value={gender}
				options={GENDERS.map((g) => ({ value: g.key, label: g.label }))}
				editing={editing}
				onChange={onGender}
				required
			/>
			<SelectField
				label="Ano escolar"
				value={schoolYear}
				options={SCHOOL_YEARS.map((sy) => ({ value: sy.key, label: sy.label }))}
				editing={editing}
				onChange={onSchoolYear}
				placeholder="Selecionar..."
			/>
			<Field
				label="Contacto"
				value={athletePhone}
				editing={editing}
				onChange={onAthletePhone}
				maxLength={9}
				digitsOnly
				validate={validatePhone}
				errorMessage={msg.invalidPhone}
			/>
			<Field
				label="NIF"
				value={athleteNif}
				editing={editing}
				onChange={onAthleteNif}
				maxLength={9}
				digitsOnly
				validate={validateNif}
				errorMessage={msg.invalidNif}
			/>
			<Field
				label="CC"
				value={athleteCc}
				editing={editing}
				onChange={onAthleteCc}
				maxLength={13}
				validate={validateCc}
				errorMessage={msg.invalidCc}
			/>
			<Field
				label="NISS"
				value={athleteNiss}
				editing={editing}
				onChange={onAthleteNiss}
				maxLength={11}
				digitsOnly
				validate={validateNiss}
				errorMessage={msg.invalidNiss}
			/>
			<Field
				label="N.º Utente"
				value={healthNumber}
				editing={editing}
				onChange={onHealthNumber}
				maxLength={9}
				digitsOnly
				validate={validateHealthNumber}
				errorMessage={msg.invalidHealthNumber}
			/>
			<Field label="Morada" value={address} editing={editing} onChange={onAddress} colSpan={2} />
			<Field
				label="Código Postal"
				value={zipCode}
				editing={editing}
				onChange={onZipCode}
				maxLength={8}
			/>
			<Field label="Localidade" value={city} editing={editing} onChange={onCity} />
			<Field
				label="Altura (cm)"
				value={height}
				type="number"
				editing={editing}
				onChange={onHeight}
			/>
			<Field label="Peso (kg)" value={weight} type="number" editing={editing} onChange={onWeight} />
			<CheckboxField
				label="Aluno das Caldinhas"
				checked={isCaldinhasStudent}
				editing={editing}
				onChange={onIsCaldinhasStudent}
			/>
		</div>
	);
}
