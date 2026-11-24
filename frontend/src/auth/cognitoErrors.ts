import { t } from "@/i18n";

type CognitoError = Error & { code?: string };

/**
 * What to tell a coach or admin when Cognito refuses: its messages are English and technical
 * ("Incorrect username or password.", "Password does not conform to policy"). Unknown and missing
 * users get the same text as a wrong password, so the screen never says which emails exist.
 */
export function cognitoMessage(err: CognitoError | null | undefined, fallback: string): string {
	switch (err?.code ?? err?.name) {
		case "NotAuthorizedException":
			return /attempts exceeded/i.test(err?.message ?? "")
				? t("auth.errors.tooManyAttempts")
				: t("auth.errors.wrongCredentials");
		case "UserNotFoundException":
			return t("auth.errors.wrongCredentials");
		case "UserNotConfirmedException":
			return t("auth.errors.notConfirmed");
		case "PasswordResetRequiredException":
			return t("auth.errors.resetRequired");
		case "InvalidPasswordException":
			return t("auth.errors.passwordPolicy");
		case "LimitExceededException":
		case "TooManyRequestsException":
		case "TooManyFailedAttemptsException":
			return t("auth.errors.tooManyAttempts");
		case "CodeMismatchException":
			return t("auth.errors.codeInvalid");
		case "ExpiredCodeException":
			return t("auth.errors.codeExpired");
		case "NetworkError":
			return t("common.networkError");
		default:
			return fallback;
	}
}
