import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	AuthProvider,
	type PasswordResetConfirmResult,
	type PasswordResetRequestResult,
	useAuth,
} from "./AuthContext";

/** The answers of the Cognito library this panel waits for. */
interface Callbacks {
	onSuccess(session?: unknown): void;
	onFailure(error: Error): void;
	inputVerificationCode(data: unknown): void;
}

const cognito = vi.hoisted(() => ({
	/** Error code Cognito answers with for each call; null means success. */
	forgotError: null as string | null,
	confirmError: null as string | null,
	signInError: null as string | null,
	globalSignOutError: false,
	usernames: [] as string[],
	confirmed: vi.fn(),
	calls: [] as string[],
}));

vi.mock("amazon-cognito-identity-js", () => ({
	CognitoUserPool: class {
		getCurrentUser() {
			return null;
		}
	},
	CognitoUser: class {
		constructor(opts: { Username: string }) {
			cognito.usernames.push(opts.Username);
		}

		forgotPassword(cb: Callbacks) {
			cognito.calls.push("forgotPassword");
			if (cognito.forgotError)
				cb.onFailure(Object.assign(new Error("x"), { code: cognito.forgotError }));
			else cb.inputVerificationCode({});
		}

		confirmPassword(code: string, password: string, cb: Callbacks) {
			cognito.calls.push("confirmPassword");
			cognito.confirmed(code, password);
			if (cognito.confirmError)
				cb.onFailure(Object.assign(new Error("x"), { code: cognito.confirmError }));
			else cb.onSuccess();
		}

		authenticateUser(_details: unknown, cb: Callbacks) {
			cognito.calls.push("authenticateUser");
			if (cognito.signInError)
				cb.onFailure(Object.assign(new Error("x"), { code: cognito.signInError }));
			else cb.onSuccess({});
		}

		globalSignOut(cb: Callbacks) {
			cognito.calls.push("globalSignOut");
			if (cognito.globalSignOutError) cb.onFailure(new Error("x"));
			else cb.onSuccess();
		}

		signOut() {
			cognito.calls.push("signOut");
		}
	},
	AuthenticationDetails: class {},
}));

let api: ReturnType<typeof useAuth>;

function Capture() {
	api = useAuth();
	return null;
}

beforeEach(() => {
	cognito.forgotError = null;
	cognito.confirmError = null;
	cognito.signInError = null;
	cognito.globalSignOutError = false;
	cognito.usernames = [];
	cognito.calls = [];
	cognito.confirmed.mockClear();
	render(
		<AuthProvider>
			<Capture />
		</AuthProvider>,
	);
});

afterEach(() => {
	cleanup();
});

async function request(email = " Rita@ADCCA.pt "): Promise<PasswordResetRequestResult> {
	let result!: PasswordResetRequestResult;
	await act(async () => {
		result = await api.requestPasswordReset(email);
	});
	return result;
}

async function confirm(): Promise<PasswordResetConfirmResult> {
	let result!: PasswordResetConfirmResult;
	await act(async () => {
		result = await api.confirmPasswordReset(" Rita@ADCCA.pt ", " 123456 ", "nova-palavra-passe");
	});
	return result;
}

describe("requestPasswordReset", () => {
	it("asks Cognito for a code for the trimmed, lowercased email", async () => {
		expect(await request()).toEqual({ status: "SENT" });
		expect(cognito.usernames).toEqual(["rita@adcca.pt"]);
		expect(cognito.calls).toEqual(["forgotPassword"]);
	});

	it.each([
		"UserNotFoundException",
		"NotAuthorizedException",
		"InvalidParameterException",
		"CodeDeliveryFailureException",
	])("answers as if sent when Cognito says %s, so no account is revealed", async (code) => {
		cognito.forgotError = code;
		expect(await request()).toEqual({ status: "SENT" });
	});

	it("reports being rate limited", async () => {
		cognito.forgotError = "LimitExceededException";
		expect(await request()).toEqual({ status: "RATE_LIMITED" });
	});

	it("reports anything else, such as no network, as an error", async () => {
		cognito.forgotError = "NetworkError";
		expect(await request()).toEqual({ status: "ERROR" });
	});
});

describe("confirmPasswordReset", () => {
	it("sets the password with the trimmed code, then ends every session and forgets the sign-in", async () => {
		expect(await confirm()).toEqual({ status: "SUCCESS" });
		expect(cognito.confirmed).toHaveBeenCalledWith("123456", "nova-palavra-passe");
		expect(cognito.calls).toEqual([
			"confirmPassword",
			"authenticateUser",
			"globalSignOut",
			"signOut",
		]);
	});

	it.each([
		["CodeMismatchException", "CODE_INVALID"],
		["ExpiredCodeException", "CODE_EXPIRED"],
		["LimitExceededException", "RATE_LIMITED"],
		["TooManyFailedAttemptsException", "RATE_LIMITED"],
		["InvalidPasswordException", "WEAK_PASSWORD"],
		["SomethingElse", "ERROR"],
	])("maps %s to %s and signs nobody out", async (code, status) => {
		cognito.confirmError = code;
		expect(await confirm()).toEqual({ status });
		expect(cognito.calls).toEqual(["confirmPassword"]);
	});

	it("is still a success when the follow-up sign-in fails: the password is changed", async () => {
		cognito.signInError = "NetworkError";
		expect(await confirm()).toEqual({ status: "SUCCESS" });
		expect(cognito.calls).toEqual(["confirmPassword", "authenticateUser", "signOut"]);
	});

	it("is still a success when the global sign-out fails", async () => {
		cognito.globalSignOutError = true;
		expect(await confirm()).toEqual({ status: "SUCCESS" });
		expect(cognito.calls.at(-1)).toBe("signOut");
	});
});
