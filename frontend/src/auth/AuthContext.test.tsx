import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";
import { IDLE_TIMEOUT_MS, LAST_ACTIVITY_KEY, recordActivity } from "./idleSession";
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
	const { user, loading, logout } = useAuth();
	if (loading) return <p>loading</p>;
	return (
		<div>
			<p>{user ? `signed in as ${user.email}` : "signed out"}</p>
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

		act(() => screen.getByText("logout").click());

		expect(screen.getByText("signed out")).toBeInTheDocument();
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
