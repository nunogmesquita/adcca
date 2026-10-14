import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";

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
	CognitoUser: class {},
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
