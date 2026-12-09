import {
	AuthenticationDetails,
	CognitoUser,
	CognitoUserPool,
	type CognitoUserSession,
} from "amazon-cognito-identity-js";
import type { ReactNode } from "react";
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { t } from "@/i18n";
import { cognitoMessage } from "./cognitoErrors";
import { cognitoConfig } from "./config";
import { clearGameHold, idleRemainingMs, recordActivity } from "./idleSession";
import { forgetUser, readLastUser, rememberUser } from "./lastUser";
import { broadcastLogout, readLogoutBroadcast } from "./logoutBroadcast";
import { type LogoutReason, loginUrl } from "./logoutReason";
import { revokeRefreshToken } from "./revokeToken";
import { SessionExpiredError } from "./sessionExpired";

const userPool = new CognitoUserPool({
	UserPoolId: cognitoConfig.userPoolId,
	ClientId: cognitoConfig.clientId,
});

export interface AuthUser {
	email: string;
	name: string;
	groups: string[];
	isAdmin: boolean;
	isCoach: boolean;
	/** When the refresh token runs out (ms), so a new sign-in is due; null when unknown. */
	sessionEndsAt: number | null;
}

/** How long a sign-in lasts: the Cognito refresh token's validity. */
const SESSION_MS = 12 * 60 * 60_000;

/**
 * What Cognito still wants at a first sign-in besides the new password: the attributes it names
 * (the pool requires given and family name), with whatever it already knows about them.
 */
export interface NewPasswordChallenge {
	requiredAttributes: string[];
	known: Record<string, string>;
}

interface AuthContextValue {
	user: AuthUser | null;
	loading: boolean;
	login: (email: string, password: string) => Promise<LoginResult>;
	/** Set while a first sign-in is waiting for its new password. */
	newPasswordChallenge: NewPasswordChallenge | null;
	/** [attributes] must cover everything in [newPasswordChallenge].requiredAttributes. */
	completeNewPassword: (newPassword: string, attributes?: Record<string, string>) => Promise<void>;
	updateProfile: (attrs: { name: string }) => Promise<void>;
	changePassword: (oldPassword: string, newPassword: string) => Promise<void>;
	/**
	 * Asks Cognito to email a reset code. Answers the same for an unknown, disabled or not yet
	 * activated address as for a real one, so the page cannot be used to find out who has an account.
	 */
	requestPasswordReset: (email: string) => Promise<PasswordResetRequestResult>;
	/** Sets the new password with the emailed code, then ends every session of that account. */
	confirmPasswordReset: (
		email: string,
		code: string,
		newPassword: string,
	) => Promise<PasswordResetConfirmResult>;
	logout: (reason?: LogoutReason) => void;
	/**
	 * The ID token, refreshed when needed; null when nobody is signed in. Throws SessionExpiredError
	 * when the session can no longer be refreshed (12h cap reached, token revoked, user disabled).
	 */
	getToken: () => Promise<string | null>;
	/** The stored ID token if it is valid as it is, read synchronously; null otherwise. */
	readLiveToken: () => string | null;
	/**
	 * True once a session ended in this page (sign-out, here or in another tab): the panel page left
	 * behind belongs to that user, so it must not become the next sign-in's return path.
	 */
	signedOut: boolean;
}

export type LoginResult =
	| { status: "SUCCESS" }
	| { status: "NEW_PASSWORD_REQUIRED" }
	| { status: "ERROR"; message: string };

export type PasswordResetRequestResult =
	| { status: "SENT" }
	| { status: "RATE_LIMITED" }
	| { status: "ERROR" };

export type PasswordResetConfirmResult =
	| { status: "SUCCESS" }
	| { status: "CODE_INVALID" }
	| { status: "CODE_EXPIRED" }
	| { status: "RATE_LIMITED" }
	| { status: "WEAK_PASSWORD" }
	| { status: "ERROR" };

const AuthContext = createContext<AuthContextValue | null>(null);

/** The string attributes of the user Cognito sends with the challenge, e.g. a given name. */
function knownAttributes(userAttributes: unknown): Record<string, string> {
	if (!userAttributes || typeof userAttributes !== "object") return {};
	return Object.fromEntries(
		Object.entries(userAttributes).filter(
			(entry): entry is [string, string] => typeof entry[1] === "string",
		),
	);
}

function performUpdateAttributes(user: CognitoUser, name: string): Promise<void> {
	return new Promise((resolve, reject) => {
		user.updateAttributes([{ Name: "name", Value: name }], (err) => {
			if (err) {
				reject(new Error(cognitoMessage(err, t("common.requestError"))));
				return;
			}
			resolve();
		});
	});
}

function performChangePassword(
	user: CognitoUser,
	oldPassword: string,
	newPassword: string,
): Promise<void> {
	return new Promise((resolve, reject) => {
		user.changePassword(oldPassword, newPassword, (err) => {
			if (err) {
				reject(new Error(cognitoMessage(err, t("auth.changePassword.errorChange"))));
				return;
			}
			resolve();
		});
	});
}

type CognitoError = Error & { code?: string };

/** The session could not be checked (no network, say), which is not the same as it being over. */
const isTransientFailure = (err: CognitoError | null) =>
	Boolean(err?.code) && err?.code !== "NotAuthorizedException";

/**
 * Like getValidSession, but tells a dead session (SessionExpiredError) apart from a transient
 * failure: a network error is rethrown as is, so being offline does not sign the user out.
 */
function getRefreshedSession(user: CognitoUser): Promise<CognitoUserSession> {
	return new Promise((resolve, reject) => {
		user.getSession((err: CognitoError | null, session: CognitoUserSession | null) => {
			if (err && isTransientFailure(err)) {
				reject(err);
				return;
			}
			if (err || !session?.isValid()) {
				reject(new SessionExpiredError());
				return;
			}
			resolve(session);
		});
	});
}

function getValidSession(user: CognitoUser): Promise<CognitoUserSession> {
	return new Promise((resolve, reject) => {
		user.getSession((err: Error | null, session: CognitoUserSession | null) => {
			if (err || !session?.isValid()) {
				reject(new Error(t("auth.errorInvalidSession")));
				return;
			}
			resolve(session);
		});
	});
}

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Cognito answers these when the address has no usable account; the page treats them as sent. */
const NEUTRAL_RESET_ERRORS = new Set([
	"UserNotFoundException",
	"NotAuthorizedException",
	"InvalidParameterException",
	"CodeDeliveryFailureException",
]);

function performForgotPassword(email: string): Promise<PasswordResetRequestResult> {
	return new Promise((resolve) => {
		new CognitoUser({ Username: normalizeEmail(email), Pool: userPool }).forgotPassword({
			onSuccess: () => resolve({ status: "SENT" }),
			inputVerificationCode: () => resolve({ status: "SENT" }),
			onFailure: (err: CognitoError) => {
				if (err.code === "LimitExceededException") resolve({ status: "RATE_LIMITED" });
				else if (err.code && NEUTRAL_RESET_ERRORS.has(err.code)) resolve({ status: "SENT" });
				else resolve({ status: "ERROR" });
			},
		});
	});
}

function performConfirmPassword(
	email: string,
	code: string,
	newPassword: string,
): Promise<PasswordResetConfirmResult> {
	return new Promise((resolve) => {
		new CognitoUser({ Username: normalizeEmail(email), Pool: userPool }).confirmPassword(
			code.trim(),
			newPassword,
			{
				onSuccess: () => resolve({ status: "SUCCESS" }),
				onFailure: (err: CognitoError) => {
					switch (err.code) {
						case "CodeMismatchException":
							resolve({ status: "CODE_INVALID" });
							break;
						case "ExpiredCodeException":
							resolve({ status: "CODE_EXPIRED" });
							break;
						case "LimitExceededException":
						case "TooManyFailedAttemptsException":
						case "TooManyRequestsException":
							resolve({ status: "RATE_LIMITED" });
							break;
						case "InvalidPasswordException":
							resolve({ status: "WEAK_PASSWORD" });
							break;
						default:
							resolve({ status: "ERROR" });
					}
				},
			},
		);
	});
}

/**
 * Signs in with the new password only to end every session of the account (a reset does not touch
 * the refresh tokens of other devices), then forgets this sign-in. Best effort: the password is
 * already changed, so a failure here must not look like a failed reset.
 */
function endAllSessions(email: string, newPassword: string): Promise<void> {
	return new Promise((resolve) => {
		const username = normalizeEmail(email);
		const authUser = new CognitoUser({ Username: username, Pool: userPool });
		const done = () => {
			authUser.signOut();
			resolve();
		};
		authUser.authenticateUser(
			new AuthenticationDetails({ Username: username, Password: newPassword }),
			{
				onSuccess: () => authUser.globalSignOut({ onSuccess: done, onFailure: done }),
				onFailure: done,
				newPasswordRequired: done,
			},
		);
	});
}

export function AuthProvider({ children }: Readonly<{ children: ReactNode }>) {
	const [user, setUser] = useState<AuthUser | null>(null);
	const [loading, setLoading] = useState(true);
	const [signedOut, setSignedOut] = useState(false);
	const [cognitoUser, setCognitoUser] = useState<CognitoUser | null>(null);
	const [newPasswordChallenge, setNewPasswordChallenge] = useState<NewPasswordChallenge | null>(
		null,
	);
	// Latest session seen, kept so sign-out can revoke its refresh token after local storage is cleared.
	const sessionRef = useRef<CognitoUserSession | null>(null);
	// Settles once the stored session was checked on load. Checking a dead one makes the library
	// retry the refresh for some 6 s and then wipe the stored tokens: a sign-in made meanwhile would
	// be wiped with them, so login() waits for it.
	const sessionCheck = useRef<{ done: Promise<void>; settle: () => void } | null>(null);
	if (sessionCheck.current === null) {
		let settle = () => {};
		const done = new Promise<void>((resolve) => {
			settle = resolve;
		});
		sessionCheck.current = { done, settle };
	}

	const extractUser = useCallback((session: CognitoUserSession): AuthUser => {
		const idToken = session.getIdToken();
		const payload = idToken.decodePayload();
		const groups: string[] = payload["cognito:groups"] || [];
		return {
			email: payload.email || "",
			name: payload.name || payload.given_name || payload.email?.split("@")[0] || "",
			groups,
			isAdmin: groups.includes("ADMIN"),
			isCoach: groups.includes("COACH"),
			sessionEndsAt: payload.auth_time ? payload.auth_time * 1000 + SESSION_MS : null,
		};
	}, []);

	useEffect(() => {
		if (user) rememberUser(user);
	}, [user]);

	const clearLocalSession = useCallback(() => {
		sessionRef.current = null;
		clearGameHold();
		forgetUser();
		userPool.getCurrentUser()?.signOut();
		setUser(null);
		setCognitoUser(null);
		setSignedOut(true);
	}, []);

	// Local state goes first and synchronously, so a slow or offline network never leaves the user
	// half signed in; then the other tabs are told, and the refresh token is revoked in the background.
	const logout = useCallback(
		(reason?: LogoutReason) => {
			const refreshToken = sessionRef.current?.getRefreshToken().getToken();
			clearLocalSession();
			broadcastLogout(reason);
			if (refreshToken) void revokeRefreshToken(refreshToken);
		},
		[clearLocalSession],
	);

	// Sign-out in another tab: follow it. That tab already revoked the token.
	useEffect(() => {
		const onStorage = (e: StorageEvent) => {
			const broadcast = readLogoutBroadcast(e);
			if (!broadcast || !sessionRef.current) return;
			clearLocalSession();
			if (broadcast.reason) window.location.replace(loginUrl(broadcast.reason));
		};
		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, [clearLocalSession]);

	// Check for existing session on mount
	useEffect(() => {
		const currentUser = userPool.getCurrentUser();
		if (currentUser) {
			currentUser.getSession((err: CognitoError | null, session: CognitoUserSession | null) => {
				if (err && isTransientFailure(err)) {
					// No network to refresh expired tokens: stay as the last user. The queue and the saved
					// game keep working, and the first request back online settles the session either way.
					const last = readLastUser();
					if (last && idleRemainingMs(Date.now()) <= 0) {
						logout();
					} else if (last) {
						setUser(last);
						setCognitoUser(currentUser);
					}
				} else if (!err && session?.isValid()) {
					sessionRef.current = session;
					// Idle past the timeout since the last visit (browser closed, laptop asleep): end the
					// session before any signed-in UI renders.
					if (idleRemainingMs(Date.now()) <= 0) {
						logout();
					} else {
						setUser(extractUser(session));
						setCognitoUser(currentUser);
					}
				}
				setLoading(false);
				sessionCheck.current?.settle();
			});
		} else {
			setLoading(false);
			sessionCheck.current?.settle();
		}
	}, [extractUser, logout]);

	const login = useCallback(
		async (email: string, password: string): Promise<LoginResult> => {
			await sessionCheck.current?.done;
			// A stored session the check found dead: drop it so nothing of it can touch the new one.
			if (sessionRef.current === null) userPool.getCurrentUser()?.signOut();
			return new Promise((resolve) => {
				const authUser = new CognitoUser({
					Username: email.trim().toLowerCase(),
					Pool: userPool,
				});

				const authDetails = new AuthenticationDetails({
					Username: email.trim().toLowerCase(),
					Password: password,
				});

				authUser.authenticateUser(authDetails, {
					onSuccess: (session) => {
						sessionRef.current = session;
						// Fresh clock: a timestamp left from an earlier session would sign out at once.
						recordActivity(Date.now());
						setUser(extractUser(session));
						setCognitoUser(authUser);
						resolve({ status: "SUCCESS" });
					},
					onFailure: (err) => {
						resolve({ status: "ERROR", message: cognitoMessage(err, t("auth.login.errorLogin")) });
					},
					newPasswordRequired: (userAttributes, requiredAttributes) => {
						setCognitoUser(authUser);
						setNewPasswordChallenge({
							requiredAttributes: Array.isArray(requiredAttributes) ? requiredAttributes : [],
							known: knownAttributes(userAttributes),
						});
						resolve({ status: "NEW_PASSWORD_REQUIRED" });
					},
				});
			});
		},
		[extractUser],
	);

	const completeNewPassword = useCallback(
		(newPassword: string, attributes: Record<string, string> = {}): Promise<void> => {
			return new Promise((resolve, reject) => {
				if (!cognitoUser) {
					reject(new Error(t("common.sessionExpired")));
					return;
				}
				cognitoUser.completeNewPasswordChallenge(newPassword, attributes, {
					onSuccess: (session) => {
						sessionRef.current = session;
						recordActivity(Date.now());
						setNewPasswordChallenge(null);
						setUser(extractUser(session));
						resolve();
					},
					onFailure: (err) => {
						reject(new Error(cognitoMessage(err, t("auth.changePassword.errorChange"))));
					},
				});
			});
		},
		[cognitoUser, extractUser],
	);

	const updateProfile = useCallback(async ({ name }: { name: string }): Promise<void> => {
		const currentUser = userPool.getCurrentUser();
		if (!currentUser) throw new Error(t("common.sessionExpired"));
		await getValidSession(currentUser);
		await performUpdateAttributes(currentUser, name);
		setUser((prev) => (prev ? { ...prev, name } : prev));
	}, []);

	const changePassword = useCallback(
		async (oldPassword: string, newPassword: string): Promise<void> => {
			const currentUser = userPool.getCurrentUser();
			if (!currentUser) throw new Error(t("common.sessionExpired"));
			await getValidSession(currentUser);
			await performChangePassword(currentUser, oldPassword, newPassword);
		},
		[],
	);

	const requestPasswordReset = useCallback(
		(email: string): Promise<PasswordResetRequestResult> => performForgotPassword(email),
		[],
	);

	const confirmPasswordReset = useCallback(
		async (
			email: string,
			code: string,
			newPassword: string,
		): Promise<PasswordResetConfirmResult> => {
			const result = await performConfirmPassword(email, code, newPassword);
			if (result.status === "SUCCESS") await endAllSessions(email, newPassword);
			return result;
		},
		[],
	);

	/** The stored ID token when it is valid as it is (no refresh): read synchronously from storage. */
	const readLiveToken = useCallback((): string | null => {
		let token: string | null = null;
		userPool
			.getCurrentUser()
			?.getSession((err: Error | null, session: CognitoUserSession | null) => {
				if (!err && session?.isValid()) token = session.getIdToken().getJwtToken();
			});
		return token;
	}, []);

	const getToken = useCallback(async (): Promise<string | null> => {
		const currentUser = userPool.getCurrentUser();
		if (!currentUser) return null;
		const session = await getRefreshedSession(currentUser);
		sessionRef.current = session;
		return session.getIdToken().getJwtToken();
	}, []);

	const value = useMemo(
		() => ({
			user,
			loading,
			login,
			newPasswordChallenge,
			completeNewPassword,
			updateProfile,
			changePassword,
			requestPasswordReset,
			confirmPasswordReset,
			logout,
			getToken,
			readLiveToken,
			signedOut,
		}),
		[
			user,
			loading,
			login,
			newPasswordChallenge,
			completeNewPassword,
			updateProfile,
			changePassword,
			requestPasswordReset,
			confirmPasswordReset,
			logout,
			getToken,
			readLiveToken,
			signedOut,
		],
	);

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
	const context = useContext(AuthContext);
	if (!context) {
		throw new Error("useAuth must be used within an AuthProvider");
	}
	return context;
}
