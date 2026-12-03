import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { validateNif } from "@/utils/validation";
import { isFeriasAge } from "./feriasAge";
import { feriasPricing } from "./feriasPricing";

/** A brother or sister signed up on the same form, with days of their own. */
export interface FeriasSiblingDraft {
	key: string;
	childName: string;
	childBirthDate: string;
	childNif: string;
	/** Only asked when the edition has an educator discount, and never of an athlete. */
	educatorChild: boolean | null;
	selectedDays: string[];
	/** The club's athlete check (NIF and birth date) found them: the server books them as the athlete. */
	isAdccaAthlete?: boolean;
}

export function newSiblingDraft(days: string[]): FeriasSiblingDraft {
	return {
		key: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
		childName: "",
		childBirthDate: "",
		childNif: "",
		educatorChild: null,
		selectedDays: [...days],
	};
}

/** Whether a sibling has everything the form needs: name, an eligible age, a valid NIF, days. */
export function siblingReady(
	draft: FeriasSiblingDraft,
	edition: FeriasDesportivasEdition,
): boolean {
	return (
		draft.childName.trim().length > 0 &&
		draft.childBirthDate.length > 0 &&
		isFeriasAge(draft.childBirthDate, edition.startDate) &&
		draft.childNif.length === 9 &&
		validateNif(draft.childNif) &&
		(edition.educatorDiscountPercent == null ||
			draft.isAdccaAthlete === true ||
			draft.educatorChild !== null) &&
		draft.selectedDays.length > 0
	);
}

/** The first child as the form has them, to tell siblings apart from them. */
export interface FirstChild {
	childName: string;
	childBirthDate: string;
	/** Empty for an existing athlete, whose NIF is on their record. */
	childNif: string;
}

function personKey(name: string, birthDate: string): string {
	const plain = name
		.normalize("NFD")
		.replace(/\p{M}+/gu, "")
		.toLowerCase()
		.trim()
		.replace(/\s+/g, " ");
	return `${plain}|${birthDate}`;
}

/**
 * The keys of the siblings that repeat a child of the form: the same NIF, or the same name and
 * birth date, as the first child or an earlier sibling. Each child must be a different one.
 */
export function repeatedSiblings(first: FirstChild, siblings: FeriasSiblingDraft[]): Set<string> {
	const nifs = new Set(first.childNif ? [first.childNif] : []);
	const people = new Set([personKey(first.childName, first.childBirthDate)]);
	const repeated = new Set<string>();
	for (const s of siblings) {
		const person = personKey(s.childName, s.childBirthDate);
		const nifTaken = s.childNif.length === 9 && nifs.has(s.childNif);
		const personTaken = s.childName.trim() !== "" && s.childBirthDate !== "" && people.has(person);
		if (nifTaken || personTaken) repeated.add(s.key);
		if (s.childNif) nifs.add(s.childNif);
		people.add(person);
	}
	return repeated;
}

/** The discount a child gets: the bigger of the sibling and educator ones, never both. */
export function bestDiscount(
	edition: FeriasDesportivasEdition,
	withSibling: boolean,
	educatorChild: boolean,
): number | null {
	const sibling = withSibling ? (edition.siblingDiscountPercent ?? 0) : 0;
	const educator = educatorChild ? (edition.educatorDiscountPercent ?? 0) : 0;
	return Math.max(sibling, educator) || null;
}

/**
 * What a sibling costs, as the server charges it: the athlete rate for an athlete (who has no
 * educator discount), and the sibling discount, or the educator one when bigger.
 */
export function siblingPricing(edition: FeriasDesportivasEdition, sibling: FeriasSiblingDraft) {
	const athlete = sibling.isAdccaAthlete === true;
	return feriasPricing(
		edition,
		sibling.selectedDays,
		athlete,
		bestDiscount(edition, true, !athlete && sibling.educatorChild === true),
	);
}
