import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";
import { holdForGame, IDLE_TIMEOUT_MS, LAST_ACTIVITY_KEY, recordActivity } from "./idleSession";
import { LAST_USER_KEY } from "./lastUser";
import { LOGOUT_BROADCAST_KEY } from "./logoutBroadcast";
import { SessionExpiredError } from "./sessionExpired";

const cognito = vi.hoisted(() => {
	const session = {
		isValid: () => true,
		getIdToken: () => ({
			decodePayload: () => ({
				email: "admin@adcca.pt",
				name: "Admin",
				"cognito:groups": ["ADMIN"],
			}),
			getJwtToken: () => "id-token",
		}),
		getRefreshToken: () => ({ getToken: () => "refresh-token" }),
	};
	const currentUser = {
		getSession: vi.fn((cb: (err: Error | null, s: typeof session | null) => void) =>
			cb(null, session),
		),
		signOut: vi.fn(),
	};
	return { session, currentUser, signedIn: { value: true } };
});

vi.mock("amazon-cognito-identity-js", () => ({
	CognitoUserPool: class {
		getCurrentUser() {
			return cognito.signedIn.value ? cognito.currentUser : null;
		}
	},
	CognitoUser: class {
		authenticateUser(
			_details: unknown,
			callbacks: { onSuccess: (s: typeof cognito.session) => void },
		) {
			callbacks.onSuccess(cognito.session);
		}
	},
	AuthenticationDetails: class {},
}));

function Probe() {
	const { user, loading, logout, signedOut } = useAuth();
	if (loading) return <p>loading</p>;
	return (
		<div>
			<p>{user ? `signed in as ${user.email}` : "signed out"}</p>
			{signedOut && <p>session ended here</p>}
			<button type="button" onClick={() => logout()}>
				logout
			</button>
		</div>
	);
}

function renderProvider() {
	return render(
		<AuthProvider>
			<Probe />
		</AuthProvider>,
	);
}

describe("AuthProvider logout", () => {
	beforeEach(() => {
		cognito.signedIn.value = true;
		cognito.currentUser.signOut.mockClear();
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
	});

	it("clears the local session before the revocation answers, then revokes the refresh token", async () => {
		let answerRevoke: (r: Response) => void = () => {};
		const fetchMock = vi.fn(
			() =>
				new Promise<Response>((resolve) => {
					answerRevoke = resolve;
				}),
		);
		vi.stubGlobal("fetch", fetchMock);
		renderProvider();
		expect(await screen.findByText("signed in as admin@adcca.pt")).toBeInTheDocument();
		expect(screen.queryByText("session ended here")).not.toBeInTheDocument();

		act(() => screen.getByText("logout").click());

		expect(screen.getByText("signed out")).toBeInTheDocument();
		expect(screen.getByText("session ended here")).toBeInTheDocument();
		expect(cognito.currentUser.signOut).toHaveBeenCalledWith();
		expect(fetchMock).toHaveBeenCalledOnce();
		const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		expect(init.headers).toMatchObject({
			"X-Amz-Target": "AWSCognitoIdentityProviderService.RevokeToken",
		});
		expect(JSON.parse(init.body as string)).toMatchObject({ Token: "refresh-token" });
		answerRevoke(new Response("{}"));
	});

	it("still signs out locally when the revocation fails", async () => {
		vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
		renderProvider();
		await screen.findByText("signed in as admin@adcca.pt");

		await act(async () => screen.getByText("logout").click());

		expect(screen.getByText("signed out")).toBeInTheDocument();
		expect(cognito.currentUser.signOut).toHaveBeenCalledOnce();
	});
});

describe("AuthProvider getToken", () => {
	let getToken: () => Promise<string | null> = async () => null;

	// biome-ignore lint/correctness/noComponentHookFactories: a probe that captures the hook's value for the test
	function TokenProbe() {
		getToken = useAuth().getToken;
		return null;
	}

	beforeEach(() => {
		cognito.signedIn.value = true;
		render(
			<AuthProvider>
				<TokenProbe />
			</AuthProvider>,
		);
	});

	afterEach(() => {
		cleanup();
		cognito.currentUser.getSession.mockImplementation((cb) => cb(null, cognito.session));
	});

	function failRefresh(err: Error) {
		cognito.currentUser.getSession.mockImplementation((cb) => cb(err, null));
	}

	it("returns the ID token of a live session", async () => {
		await expect(getToken()).resolves.toBe("id-token");
	});

	it("reports an expired or revoked refresh token as SessionExpiredError", async () => {
		failRefresh(
			Object.assign(new Error("Refresh Token has expired"), { code: "NotAuthorizedException" }),
		);
		await expect(getToken()).rejects.toBeInstanceOf(SessionExpiredError);
	});

	it("reports missing local tokens as SessionExpiredError", async () => {
		failRefresh(new Error("Local storage is missing an ID Token, Please authenticate"));
		await expect(getToken()).rejects.toBeInstanceOf(SessionExpiredError);
	});

	it("passes a network failure through, so being offline keeps the session", async () => {
		const offline = Object.assign(new Error("Network error"), { code: "NetworkError" });
		failRefresh(offline);
		await expect(getToken()).rejects.toBe(offline);
	});
});

describe("AuthProvider idle clock", () => {
	beforeEach(() => {
		cognito.currentUser.signOut.mockClear();
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));
	});

	afterEach(() => {
		cleanup();
		localStorage.clear();
		vi.unstubAllGlobals();
	});

	it("ends a stored session that went idle past the timeout (browser closed, laptop asleep)", async () => {
		cognito.signedIn.value = true;
		recordActivity(Date.now() - IDLE_TIMEOUT_MS - 1);

		renderProvider();

		expect(await screen.findByText("signed out")).toBeInTheDocument();
		expect(cognito.currentUser.signOut).toHaveBeenCalledOnce();
		expect(fetch).toHaveBeenCalledOnce();
	});

	it("restores a stored session that is still within the timeout", async () => {
		cognito.signedIn.value = true;
		recordActivity(Date.now() - IDLE_TIMEOUT_MS / 2);

		renderProvider();

		expect(await screen.findByText("signed in as admin@adcca.pt")).toBeInTheDocument();
	});

	it("restarts the idle clock on sign-in, so an old timestamp cannot sign out a fresh login", async () => {
		cognito.signedIn.value = false;
		recordActivity(Date.now() - 24 * 3_600_000);
		let login: (email: string, password: string) => Promise<unknown> = async () => undefined;
		// biome-ignore lint/correctness/noComponentHookFactories: a probe that captures the hook's value for the test
		function LoginProbe() {
			login = useAuth().login;
			return null;
		}
		render(
			<AuthProvider>
				<LoginProbe />
			</AuthProvider>,
		);

		const before = Date.now();
		await act(() => login("admin@adcca.pt", "password"));

		expect(Number(localStorage.getItem(LAST_ACTIVITY_KEY))).toBeGreaterThanOrEqual(before);
	});
});

describe("AuthProvider sign-in over a dead stored session", () => {
	afterEach(() => {
		cognito.currentUser.getSession.mockImplementation((cb) => cb(null, cognito.session));
		cognito.currentUser.signOut.mockClear();
		cognito.signedIn.value = true;
		cleanup();
		localStorage.clear();
	});

	it("signs in only after the stored session was checked and dropped, so the check cannot wipe it", async () => {
		cognito.signedIn.value = true;
		// The library retries refreshing a dead session for seconds, then clears the stored tokens.
		let finishCheck: () => void = () => {};
		cognito.currentUser.getSession.mockImplementation((cb) => {
			finishCheck = () =>
				cb(Object.assign(new Error("expired"), { code: "NotAuthorizedException" }), null);
		});
		let login: (email: string, password: string) => Promise<unknown> = async () => undefined;
		// biome-ignore lint/correctness/noComponentHookFactories: a probe that captures the hook's value for the test
		function LoginProbe() {
			login = useAuth().login;
			return <Probe />;
		}
		render(
			<AuthProvider>
				<LoginProbe />
			</AuthProvider>,
		);

		let signedIn = false;
		const attempt = login("admin@adcca.pt", "password").then(() => {
			signedIn = true;
		});
		await Promise.resolve();
		expect(signedIn).toBe(false);

		await act(async () => {
			finishCheck();
			await attempt;
		});

		expect(signedIn).toBe(true);
		expect(cognito.currentUser.signOut).toHaveBeenCalled();
		expect(screen.getByText("signed in as admin@adcca.pt")).toBeInTheDocument();
	});
});

describe("AuthProvider across tabs", () => {
	beforeEach(() => {
		cognito.signedIn.value = true;
		cognito.currentUser.signOut.mockClear();
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));
	});

	afterEach(() => {
		cleanup();
		localStorage.clear();
		vi.unstubAllGlobals();
	});

	function otherTabSignsOut(value: string) {
		act(() => {
			window.dispatchEvent(
				new StorageEvent("storage", { key: LOGOUT_BROADCAST_KEY, newValue: value }),
			);
		});
	}

	it("tells the other tabs when this one signs out", async () => {
		renderProvider();
		await screen.findByText("signed in as admin@adcca.pt");

		act(() => screen.getByText("logout").click());

		expect(JSON.parse(localStorage.getItem(LOGOUT_BROADCAST_KEY) ?? "{}")).toMatchObject({
			reason: null,
		});
	});

	it("signs out when another tab signs out by hand, without revoking again", async () => {
		const replace = vi.fn();
		vi.stubGlobal("location", { ...window.location, replace });
		renderProvider();
		await screen.findByText("signed in as admin@adcca.pt");

		otherTabSignsOut(JSON.stringify({ reason: null, at: Date.now() }));

		expect(screen.getByText("signed out")).toBeInTheDocument();
		expect(screen.getByText("session ended here")).toBeInTheDocument();
		expect(cognito.currentUser.signOut).toHaveBeenCalledOnce();
		expect(fetch).not.toHaveBeenCalled();
		expect(replace).not.toHaveBeenCalled();
	});

	it("follows another tab's idle sign-out to the login page with the reason", async () => {
		const replace = vi.fn();
		vi.stubGlobal("location", { ...window.location, replace });
		renderProvider();
		await screen.findByText("signed in as admin@adcca.pt");

		otherTabSignsOut(JSON.stringify({ reason: "inatividade", at: Date.now() }));

		expect(screen.getByText("signed out")).toBeInTheDocument();
		expect(replace).toHaveBeenCalledWith("/login?motivo=inatividade");
	});

	it("ignores unrelated storage changes", async () => {
		renderProvider();
		await screen.findByText("signed in as admin@adcca.pt");

		act(() => {
			window.dispatchEvent(new StorageEvent("storage", { key: LAST_ACTIVITY_KEY, newValue: "1" }));
		});

		expect(screen.getByText("signed in as admin@adcca.pt")).toBeInTheDocument();
	});
});

describe("AuthProvider on a reload with expired tokens", () => {
	const savedUser = {
		email: "coach@adcca.pt",
		name: "Rita",
		groups: ["COACH"],
		isAdmin: false,
		isCoach: true,
		sessionEndsAt: null,
	};

	beforeEach(() => {
		cognito.signedIn.value = true;
		localStorage.clear();
		localStorage.setItem(LAST_USER_KEY, JSON.stringify(savedUser));
		recordActivity(Date.now());
	});

	afterEach(() => {
		cognito.currentUser.getSession.mockImplementation((cb) => cb(null, cognito.session));
		cleanup();
		localStorage.clear();
		vi.unstubAllGlobals();
	});

	function refreshFailsWith(code?: string) {
		cognito.currentUser.getSession.mockImplementation((cb) =>
			cb(Object.assign(new Error("failed"), { code }), null),
		);
	}

	it("stays as the last user when there is no network", () => {
		refreshFailsWith("NetworkError");
		renderProvider();
		expect(screen.getByText("signed in as coach@adcca.pt")).toBeInTheDocument();
	});

	it("signs out when the session really is over", () => {
		refreshFailsWith("NotAuthorizedException");
		renderProvider();
		expect(screen.getByText("signed out")).toBeInTheDocument();
	});

	it("signs out when the refresh token is gone", () => {
		refreshFailsWith(undefined);
		renderProvider();
		expect(screen.getByText("signed out")).toBeInTheDocument();
	});

	it("goes to the login page when nobody was remembered", () => {
		localStorage.removeItem(LAST_USER_KEY);
		refreshFailsWith("NetworkError");
		renderProvider();
		expect(screen.getByText("signed out")).toBeInTheDocument();
	});

	it("still ends a session left idle, unless a game holds it", () => {
		recordActivity(Date.now() - IDLE_TIMEOUT_MS);
		refreshFailsWith("NetworkError");
		const { unmount } = renderProvider();
		expect(screen.getByText("signed out")).toBeInTheDocument();
		unmount();

		localStorage.setItem(LAST_USER_KEY, JSON.stringify(savedUser));
		holdForGame(Date.now());
		renderProvider();
		expect(screen.getByText("signed in as coach@adcca.pt")).toBeInTheDocument();
	});

	it("forgets the last user on sign-out", () => {
		// Sign-out revokes the refresh token at Cognito in the background.
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));
		renderProvider();
		act(() => screen.getByRole("button", { name: "logout" }).click());
		expect(localStorage.getItem(LAST_USER_KEY)).toBeNull();
	});
});
