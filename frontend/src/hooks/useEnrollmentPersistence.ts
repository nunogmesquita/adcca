import { useCallback, useEffect, useRef, useState } from "react";
import type { AthleteFormState } from "@/hooks/useAthleteForm";
import { purgeLegacyDraft } from "@/hooks/useFormPersistence";
import type { IdDocumentType } from "@/utils/idDocuments";

const DEBOUNCE_MS = 500;

// Drafts carry NIF/CC, so they live in sessionStorage (see useFormPersistence).

export interface EnrollmentPersistedState {
	step: string;
	athlete: AthleteFormState;
	parent: {
		name: string;
		email: string;
		phone: string;
		nif: string;
		cc: string;
		ccValidity: string;
		/** Absent in drafts saved before the document type was asked. */
		idDocumentType?: IdDocumentType;
		relation: string;
		whatsApp: boolean | null;
	};
	selections: { sport: string; level: string }[];
	hasSibling: boolean | null;
	siblingName: string;
	isCoachChild: boolean | null;
	consentCancel: boolean;
	consentData: boolean;
	consentImage: boolean;
	observations: string;
}

interface UseEnrollmentPersistenceOptions {
	storageKey: string;
	/** Current form snapshot to persist */
	getSnapshot: () => EnrollmentPersistedState;
	/** Restore form from persisted snapshot */
	restoreSnapshot: (data: EnrollmentPersistedState) => void;
	/** Only persist once enabled is true (default: true) */
	enabled?: boolean;
}

/**
 * Handles draft persistence (sessionStorage) for enrollment forms.
 * - Hydrates once on mount
 * - Debounced write on every snapshot change
 * - clearPersistedState on submit success
 */
export function useEnrollmentPersistence({
	storageKey,
	getSnapshot,
	restoreSnapshot,
	enabled = true,
}: UseEnrollmentPersistenceOptions) {
	const [hydrated, setHydrated] = useState(false);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const snapshotRef = useRef(getSnapshot);
	const initialEnabledRef = useRef(enabled);
	snapshotRef.current = getSnapshot;

	// Hydrate on mount (once) — skip if enabled starts as false
	useEffect(() => {
		purgeLegacyDraft(storageKey);
		if (!initialEnabledRef.current) {
			setHydrated(true);
			return;
		}

		try {
			const stored = sessionStorage.getItem(storageKey);
			if (stored) {
				const parsed = JSON.parse(stored) as EnrollmentPersistedState;
				restoreSnapshot(parsed);
			}
		} catch {
			sessionStorage.removeItem(storageKey);
		}
		setHydrated(true);
	}, [storageKey, restoreSnapshot]);

	// Debounced persist after hydration — only when enabled
	useEffect(() => {
		if (!hydrated || !enabled) return;

		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
		}

		timerRef.current = setTimeout(() => {
			try {
				const snapshot = snapshotRef.current();
				sessionStorage.setItem(storageKey, JSON.stringify(snapshot));
			} catch {
				// Storage full — silently ignore
			}
		}, DEBOUNCE_MS);

		return () => {
			if (timerRef.current !== null) {
				clearTimeout(timerRef.current);
			}
		};
	});

	const clearPersistedState = useCallback(() => {
		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
			timerRef.current = null;
		}
		sessionStorage.removeItem(storageKey);
	}, [storageKey]);

	return { clearPersistedState, hydrated };
}
