/** The guardian of a child who isn't an athlete, as typed in the form. */
export interface CampParent {
	name: string;
	email: string;
	phone: string;
}

/** What the sign-ups for both camps (Colónias and Férias Desportivas) ask. */
export interface CampAnswers {
	/** An ADCCA athlete is picked from their parent's; any other child is typed in. */
	isAdccaAthlete: boolean;
	/** The athlete picked, if any. */
	athleteId: string | null;
	childName: string;
	childBirthDate: string;
	parent: CampParent;
	/** Empty until an edition is chosen. */
	editionId: string;
	observations: string;
}

export const EMPTY_CAMP_ANSWERS: CampAnswers = {
	isAdccaAthlete: false,
	athleteId: null,
	childName: "",
	childBirthDate: "",
	parent: { name: "", email: "", phone: "" },
	editionId: "",
	observations: "",
};

/**
 * The part of the request both camps share. An athlete is signed up by their verified parent, who
 * is on file; another child carries the parent's details, whose email the token verifies.
 */
export function campRequest({ athleteId, parent, ...answers }: CampAnswers) {
	return {
		editionId: answers.editionId,
		childName: answers.childName,
		childBirthDate: answers.childBirthDate,
		observations: answers.observations || undefined,
		...(athleteId
			? { athleteId }
			: {
					parentName: parent.name,
					parentEmail: parent.email,
					parentPhone: parent.phone || undefined,
				}),
	};
}

/** The guardian as the summary shows them; an athlete's is on file, not on the form. */
export function guardianText({ athleteId, parent }: CampAnswers): string {
	return athleteId ? "-" : `${parent.name} (${parent.email})`;
}
