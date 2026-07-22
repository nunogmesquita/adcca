import {
	AuthenticationDetails,
	CognitoUser,
	CognitoUserPool,
	type CognitoUserSession,
} from "amazon-cognito-identity-js";
import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { cognitoConfig } from "./config";

const userPool = new CognitoUserPool({
	UserPoolId: cognitoConfig.userPoolId,
	ClientId: cognitoConfig.clientId,
});

export interface AuthUser {
	email: string;
	name: string;
	groups: string[];
	isAdmin: boolean;
}

interface AuthContextValue {
	user: AuthUser | null;
	loading: boolean;
	login: (email: string, password: string) => Promise<LoginResult>;
	completeNewPassword: (newPassword: string) => Promise<void>;
	updateProfile: (attrs: { name: string }) => Promise<void>;
	changePassword: (oldPassword: string, newPassword: string) => Promise<void>;
	logout: () => void;
	getToken: () => Promise<string | null>;
}

export type LoginResult =
	| { status: "SUCCESS" }
	| { status: "NEW_PASSWORD_REQUIRED" }
	| { status: "ERROR"; message: string };

const AuthContext = createContext<AuthContextValue | null>(null);

function performUpdateAttributes(user: CognitoUser, name: string): Promise<void> {
	return new Promise((resolve, reject) => {
		user.updateAttributes([{ Name: "name", Value: name }], (err) => {
			if (err) {
				reject(new Error(err.message));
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
				reject(new Error(err.message));
				return;
			}
			resolve();
		});
	});
}

export function AuthProvider({ children }: Readonly<{ children: ReactNode }>) {
	const [user, setUser] = useState<AuthUser | null>(null);
	const [loading, setLoading] = useState(true);
	const [cognitoUser, setCognitoUser] = useState<CognitoUser | null>(null);

	const extractUser = useCallback((session: CognitoUserSession): AuthUser => {
		const idToken = session.getIdToken();
		const payload = idToken.decodePayload();
		const groups: string[] = payload["cognito:groups"] || [];
		return {
			email: payload.email || "",
			name: payload.name || payload.given_name || payload.email?.split("@")[0] || "",
			groups,
			isAdmin: groups.includes("ADMIN"),
		};
	}, []);

	// Check for existing session on mount
	useEffect(() => {
		const currentUser = userPool.getCurrentUser();
		if (currentUser) {
			currentUser.getSession((err: Error | null, session: CognitoUserSession | null) => {
				if (!err && session?.isValid()) {
					setUser(extractUser(session));
					setCognitoUser(currentUser);
				}
				setLoading(false);
			});
		} else {
			setLoading(false);
		}
	}, [extractUser]);

	const login = useCallback(
		(email: string, password: string): Promise<LoginResult> => {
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
						setUser(extractUser(session));
						setCognitoUser(authUser);
						resolve({ status: "SUCCESS" });
					},
					onFailure: (err) => {
						resolve({ status: "ERROR", message: err.message || "Erro ao iniciar sessão" });
					},
					newPasswordRequired: () => {
						setCognitoUser(authUser);
						resolve({ status: "NEW_PASSWORD_REQUIRED" });
					},
				});
			});
		},
		[extractUser],
	);

	const completeNewPassword = useCallback(
		(newPassword: string): Promise<void> => {
			return new Promise((resolve, reject) => {
				if (!cognitoUser) {
					reject(new Error("No active session"));
					return;
				}
				cognitoUser.completeNewPasswordChallenge(
					newPassword,
					{},
					{
						onSuccess: (session) => {
							setUser(extractUser(session));
							resolve();
						},
						onFailure: (err) => {
							reject(new Error(err.message || "Erro ao alterar palavra-passe"));
						},
					},
				);
			});
		},
		[cognitoUser, extractUser],
	);

	const updateProfile = useCallback(({ name }: { name: string }): Promise<void> => {
		return new Promise((resolve, reject) => {
			const currentUser = userPool.getCurrentUser();
			if (!currentUser) {
				reject(new Error("No active session"));
				return;
			}
			currentUser.getSession((err: Error | null, session: CognitoUserSession | null) => {
				if (err || !session?.isValid()) {
					reject(new Error("Sessão inválida"));
					return;
				}
				performUpdateAttributes(currentUser, name)
					.then(() => {
						setUser((prev) => (prev ? { ...prev, name } : prev));
						resolve();
					})
					.catch(reject);
			});
		});
	}, []);

	const changePassword = useCallback((oldPassword: string, newPassword: string): Promise<void> => {
		return new Promise((resolve, reject) => {
			const currentUser = userPool.getCurrentUser();
			if (!currentUser) {
				reject(new Error("No active session"));
				return;
			}
			currentUser.getSession((err: Error | null, session: CognitoUserSession | null) => {
				if (err || !session?.isValid()) {
					reject(new Error("Sessão inválida"));
					return;
				}
				performChangePassword(currentUser, oldPassword, newPassword).then(resolve).catch(reject);
			});
		});
	}, []);

	const logout = useCallback(() => {
		const currentUser = userPool.getCurrentUser();
		if (currentUser) {
			currentUser.signOut();
		}
		setUser(null);
		setCognitoUser(null);
	}, []);

	const getToken = useCallback((): Promise<string | null> => {
		return new Promise((resolve) => {
			const currentUser = userPool.getCurrentUser();
			if (!currentUser) {
				resolve(null);
				return;
			}
			currentUser.getSession((err: Error | null, session: CognitoUserSession | null) => {
				if (err || !session?.isValid()) {
					resolve(null);
					return;
				}
				resolve(session.getIdToken().getJwtToken());
			});
		});
	}, []);

	const value = useMemo(
		() => ({
			user,
			loading,
			login,
			completeNewPassword,
			updateProfile,
			changePassword,
			logout,
			getToken,
		}),
		[user, loading, login, completeNewPassword, updateProfile, changePassword, logout, getToken],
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
