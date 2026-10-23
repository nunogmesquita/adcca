import { useState } from "react";
import { hasParentVerificationFor } from "@/api/parentVerification";

/**
 * Public sign-ups are only accepted for a parent email the submitter proved they control. This runs
 * [submit] at once when the session already holds a verification for [email]; otherwise it opens
 * the verification step (see VerifyEmailDialog), which submits once the code is confirmed. The
 * submission then sends the stored token. A null [email] means the form was already verified
 * earlier (an existing athlete picked after verification), so it submits directly.
 */
export function useVerifiedSubmit(email: string | null, submit: () => void) {
	const [verifying, setVerifying] = useState(false);

	function requestSubmit() {
		if (email === null || hasParentVerificationFor(email)) submit();
		else setVerifying(true);
	}

	return {
		requestSubmit,
		dialog: {
			open: verifying,
			email: (email ?? "").trim().toLowerCase(),
			onVerified: () => {
				setVerifying(false);
				submit();
			},
			onClose: () => setVerifying(false),
		},
	};
}
