import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./AuthContext";

const cognito = vi.hoisted(() => {
	const session = {
		isValid: () => true,
		getIdToken: () => ({
			decodePayload: () => ({
				email: "rita@adcca.pt",
				given_name: "Rita",
				"cognito:groups": ["COACH"],
			}),
			getJwtToken: () => "id-token",
		}),
		getRefreshToken: () => ({ getToken: () => "refresh-token" }),
	};
	return {
		session,
		challenge: {
			userAttributes: { email: "rita@adcca.pt", email_verified: "true", flag: true } as unknown,
			required: ["given_name", "family_name"] as unknown,
		},
		completed: vi.fn(),
	};
});

vi.mock("amazon-cognito-identity-js", () => ({
	CognitoUserPool: class {
		getCurrentUser() {
			return null;
		}
	},
	CognitoUser: class {
		authenticateUser(
			_details: unknown,
			callbacks: { newPasswordRequired: (attrs: unknown, required: unknown) => void },
		) {
			callbacks.newPasswordRequired(cognito.challenge.userAttributes, cognito.challenge.required);
		}

		completeNewPasswordChallenge(
			password: string,
			attributes: unknown,
			callbacks: { onSuccess: (s: typeof cognito.session) => void },
		) {
			cognito.completed(password, attributes);
			callbacks.onSuccess(cognito.session);
		}
	},
	AuthenticationDetails: class {},
}));

function Probe() {
	const { user, loading, login, newPasswordChallenge, completeNewPassword } = useAuth();
	if (loading) return <p>loading</p>;
	return (
		<div>
			<p>{user ? `signed in as ${user.email}` : "signed out"}</p>
			<p>{`required: ${newPasswordChallenge?.requiredAttributes.join(",") ?? "none"}`}</p>
			<p>{`known: ${JSON.stringify(newPasswordChallenge?.known ?? null)}`}</p>
			<button type="button" onClick={() => login("rita@adcca.pt", "temp")}>
				login
			</button>
			<button
				type="button"
				onClick={() =>
					completeNewPassword("nova-palavra-passe", { given_name: "Rita", family_name: "Costa" })
				}
			>
				complete
			</button>
			<button type="button" onClick={() => completeNewPassword("nova-palavra-passe")}>
				complete without names
			</button>
		</div>
	);
}

async function show() {
	render(
		<AuthProvider>
			<Probe />
		</AuthProvider>,
	);
	await screen.findByText("signed out");
}

beforeEach(() => {
	cognito.completed.mockClear();
	cognito.challenge.userAttributes = { email: "rita@adcca.pt", email_verified: "true", flag: true };
	cognito.challenge.required = ["given_name", "family_name"];
});

afterEach(() => {
	cleanup();
});

describe("AuthProvider first sign-in", () => {
	it("keeps what Cognito still requires and the string attributes it already knows", async () => {
		await show();

		await act(async () => screen.getByRole("button", { name: "login" }).click());

		expect(screen.getByText("required: given_name,family_name")).toBeInTheDocument();
		expect(
			screen.getByText('known: {"email":"rita@adcca.pt","email_verified":"true"}'),
		).toBeInTheDocument();
	});

	it("sends the attributes with the new password, then clears the challenge", async () => {
		await show();
		await act(async () => screen.getByRole("button", { name: "login" }).click());

		await act(async () => screen.getByRole("button", { name: "complete" }).click());

		expect(cognito.completed).toHaveBeenCalledWith("nova-palavra-passe", {
			given_name: "Rita",
			family_name: "Costa",
		});
		expect(await screen.findByText("signed in as rita@adcca.pt")).toBeInTheDocument();
		expect(screen.getByText("required: none")).toBeInTheDocument();
	});

	it("sends no attributes when none are given", async () => {
		await show();
		await act(async () => screen.getByRole("button", { name: "login" }).click());

		await act(async () => screen.getByRole("button", { name: "complete without names" }).click());

		expect(cognito.completed).toHaveBeenCalledWith("nova-palavra-passe", {});
	});

	it("copes with a challenge that names nothing", async () => {
		cognito.challenge.userAttributes = null;
		cognito.challenge.required = undefined;
		await show();

		await act(async () => screen.getByRole("button", { name: "login" }).click());

		expect(screen.getByText(/^required:\s*$/)).toBeInTheDocument();
		expect(screen.getByText("known: {}")).toBeInTheDocument();
	});
});
