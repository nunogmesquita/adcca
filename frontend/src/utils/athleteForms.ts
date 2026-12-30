import type { AthleteDetail } from "@/api/athletes";

/** What an athlete's record fills in of the Modelo 2; the season, level and shirt are the page's. */
export function modelo2Fields(athlete: AthleteDetail) {
	const { parent } = athlete;
	return {
		athleteName: athlete.name,
		birthDate: athlete.birthDate,
		gender: athlete.gender,
		cc: athlete.cc,
		idDocumentType: athlete.idDocumentType,
		phone: athlete.phone,
		parentName: parent.name,
		parentPhone: parent.phone,
		parentEmail: parent.email,
		parentCc: parent.cc,
		parentCcValidity: parent.ccValidity,
	};
}

/** What an athlete's record fills in of the exame médico; the sport and level are the page's. */
export function exameMedicoFields(athlete: AthleteDetail) {
	return {
		athleteName: athlete.name,
		birthDate: athlete.birthDate,
		cc: athlete.cc,
		address: athlete.address,
		zipCode: athlete.zipCode,
		city: athlete.city,
		phone: athlete.phone,
		parentPhone: athlete.parent.phone,
	};
}
