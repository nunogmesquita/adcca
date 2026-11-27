import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { validateNif } from "@/utils/validation";
import { isFeriasAge } from "./feriasAge";

/** A brother or sister signed up on the same form, with days of their own. */
export interface FeriasSiblingDraft {
	key: string;
	childName: string;
	childBirthDate: string;
	childNif: string;
	/** Only asked when the edition has an educator discount. */
	educatorChild: boolean | null;
	selectedDays: string[];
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
		(edition.educatorDiscountPercent == null || draft.educatorChild !== null) &&
		draft.selectedDays.length > 0
	);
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
