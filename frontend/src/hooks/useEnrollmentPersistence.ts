import { useCallback, useEffect, useRef, useState } from "react";
import type { AthleteFormState } from "@/hooks/useAthleteForm";

const DEBOUNCE_MS = 500;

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
}

/**
 * Handles localStorage persistence for enrollment forms.
 * - Hydrates once on mount
 * - Debounced write on every snapshot change
 * - clearPersistedState on submit success
 */
export function useEnrollmentPersistence({
	storageKey,
	getSnapshot,
	restoreSnapshot,
}: UseEnrollmentPersistenceOptions) {
	const [hydrated, setHydrated] = useState(false);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const snapshotRef = useRef(getSnapshot);
	snapshotRef.current = getSnapshot;

	// Hydrate on mount (once)
	useEffect(() => {
		try {
			const stored = localStorage.getItem(storageKey);
			if (stored) {
				const parsed = JSON.parse(stored) as EnrollmentPersistedState;
				restoreSnapshot(parsed);
			}
		} catch {
			localStorage.removeItem(storageKey);
		}
		setHydrated(true);
		// Only run on mount
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// Debounced persist after hydration
	useEffect(() => {
		if (!hydrated) return;

		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
		}

		timerRef.current = setTimeout(() => {
			try {
				const snapshot = snapshotRef.current();
				localStorage.setItem(storageKey, JSON.stringify(snapshot));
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
		localStorage.removeItem(storageKey);
	}, [storageKey]);

	return { clearPersistedState, hydrated };
}
