/** The drafts older versions of the sign-up forms left on the device, with the family's NIF and CC. */
const SIGN_UP_DRAFTS = "enrollment:";

/** Deletes them, whichever form they came from; the forms keep nothing in the browser any more. */
export function purgeSavedDrafts() {
	try {
		for (const key of Object.keys(localStorage)) {
			if (key.startsWith(SIGN_UP_DRAFTS)) localStorage.removeItem(key);
		}
	} catch {
		// Storage blocked: nothing to delete.
	}
}
