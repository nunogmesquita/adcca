import type { InjuredInput, OpenInjury } from "@/api/coachPhysical";

/** The longest note the server takes. */
export const NOTE_MAX = 500;

/** The injured box while it is edited. */
export interface InjuredDraft {
	readonly injured: boolean;
	readonly note: string;
}

export function injuredDraft(injury: OpenInjury | null): InjuredDraft {
	return { injured: injury !== null, note: injury?.note ?? "" };
}

/** Whether saving the box would change what is on record; a note alone, unticked, is nothing. */
export function injuredChanged(draft: InjuredDraft, injury: OpenInjury | null): boolean {
	if (draft.injured !== (injury !== null)) return true;
	return draft.injured && draft.note.trim() !== (injury?.note ?? "");
}

export function injuredInput(draft: InjuredDraft): InjuredInput {
	return { injured: draft.injured, note: draft.note.trim() || null };
}
