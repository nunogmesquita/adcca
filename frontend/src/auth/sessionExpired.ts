import { t } from "@/i18n";
/** The signed-in session is over and cannot be refreshed: the user has to sign in again. */
export class SessionExpiredError extends Error {
	constructor() {
		super(t("common.sessionExpired"));
		this.name = "SessionExpiredError";
	}
}
