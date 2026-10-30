import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmVerificationCode, fetchMyAthletes, requestVerificationCode } from "@/api/client";
import { ApiError } from "@/api/http";
import {
	clearParentVerificationToken,
	getParentVerificationToken,
	setParentVerificationToken,
} from "@/api/parentVerification";
import { ParentVerificationGate } from "./ParentVerificationGate";

vi.mock("@/api/client", () => ({
	requestVerificationCode: vi.fn(),
	confirmVerificationCode: vi.fn(),
	fetchMyAthletes: vi.fn(),
}));

vi.mock("@/api/parentVerification", () => ({
	setParentVerificationToken: vi.fn(),
	getParentVerificationToken: vi.fn(),
	clearParentVerificationToken: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	vi.mocked(getParentVerificationToken).mockReset();
});

const LOCKED =
	"Demasiadas tentativas. Por segurança, este email está bloqueado até às 15:00. Tente novamente depois ou contacte info@adcca.pt.";

describe("ParentVerificationGate", () => {
	it("skips the code for a parent who comes back with a valid token", async () => {
		const athletes = [{ id: "a", name: "Ana", birthDate: "2014-01-01" }];
		vi.mocked(getParentVerificationToken).mockReturnValueOnce("tok");
		vi.mocked(fetchMyAthletes).mockResolvedValue(athletes);
		const onVerified = vi.fn();

		render(<ParentVerificationGate onVerified={onVerified} />);

		expect(screen.queryByLabelText("Email")).toBeNull();
		await waitFor(() => expect(onVerified).toHaveBeenCalledWith("tok", athletes));
		expect(requestVerificationCode).not.toHaveBeenCalled();
	});

	it("asks for the email again when the stored token is refused", async () => {
		vi.mocked(getParentVerificationToken).mockReturnValueOnce("expired");
		vi.mocked(fetchMyAthletes).mockRejectedValue(new ApiError("Sem acesso", 401));

		render(<ParentVerificationGate onVerified={vi.fn()} />);

		expect(await screen.findByLabelText("Email")).toBeInTheDocument();
		expect(clearParentVerificationToken).toHaveBeenCalledOnce();
	});

	it("does not skip a code the form asked for itself", () => {
		vi.mocked(getParentVerificationToken).mockReturnValueOnce("tok");

		render(<ParentVerificationGate fixedEmail="maria@test.com" onVerified={vi.fn()} />);

		expect(screen.getByLabelText("Email")).toHaveValue("maria@test.com");
		expect(fetchMyAthletes).not.toHaveBeenCalled();
	});

	it("lets the parent type an email, then lists their athletes once verified", async () => {
		vi.mocked(requestVerificationCode).mockResolvedValue(undefined);
		vi.mocked(confirmVerificationCode).mockResolvedValue({ token: "tok", expiresInMinutes: 20 });
		vi.mocked(fetchMyAthletes).mockResolvedValue([
			{ id: "a1", name: "Ana", birthDate: "2016-01-01" },
		]);
		const onVerified = vi.fn();
		const user = userEvent.setup();
		render(<ParentVerificationGate onVerified={onVerified} />);

		await user.type(screen.getByLabelText("Email"), "maria@test.com");
		await user.click(screen.getByText("Enviar código"));
		await user.type(await screen.findByLabelText("Código de verificação"), "123456");
		await user.click(screen.getByText("Confirmar"));

		await waitFor(() =>
			expect(onVerified).toHaveBeenCalledWith("tok", [
				{ id: "a1", name: "Ana", birthDate: "2016-01-01" },
			]),
		);
		expect(setParentVerificationToken).toHaveBeenCalledWith("tok", 20);
	});

	it("verifies a fixed email read-only, resends on request and skips the athlete list", async () => {
		vi.mocked(requestVerificationCode).mockResolvedValue(undefined);
		vi.mocked(confirmVerificationCode).mockResolvedValue({ token: "tok", expiresInMinutes: 20 });
		const onVerified = vi.fn();
		const user = userEvent.setup();
		render(
			<ParentVerificationGate
				onVerified={onVerified}
				fixedEmail="maria@test.com"
				loadAthletes={false}
			/>,
		);

		const input = screen.getByLabelText("Email");
		expect(input).toHaveValue("maria@test.com");
		expect(input).toHaveAttribute("readonly");
		await user.click(screen.getByText("Enviar código"));
		await user.click(await screen.findByText("Reenviar código"));
		expect(requestVerificationCode).toHaveBeenNthCalledWith(2, "maria@test.com");
		expect(screen.queryByText("Usar outro email")).not.toBeInTheDocument();

		await user.type(screen.getByLabelText("Código de verificação"), "123456");
		await user.click(screen.getByText("Confirmar"));

		await waitFor(() => expect(onVerified).toHaveBeenCalledWith("tok", []));
		expect(confirmVerificationCode).toHaveBeenCalledWith("maria@test.com", "123456");
		expect(fetchMyAthletes).not.toHaveBeenCalled();
	});

	it("shows the server's lock message when the email is locked", async () => {
		vi.mocked(requestVerificationCode).mockRejectedValue(new ApiError(LOCKED, 429));
		const user = userEvent.setup();
		render(<ParentVerificationGate onVerified={vi.fn()} fixedEmail="maria@test.com" />);

		await user.click(screen.getByText("Enviar código"));

		expect(await screen.findByRole("alert")).toHaveTextContent(LOCKED);
	});

	it("shows the lock message when a wrong code locks the email", async () => {
		vi.mocked(requestVerificationCode).mockResolvedValue(undefined);
		vi.mocked(confirmVerificationCode).mockRejectedValue(new ApiError(LOCKED, 429));
		const user = userEvent.setup();
		render(<ParentVerificationGate onVerified={vi.fn()} fixedEmail="maria@test.com" />);

		await user.click(screen.getByText("Enviar código"));
		await user.type(await screen.findByLabelText("Código de verificação"), "000000");
		await user.click(screen.getByText("Confirmar"));

		expect(await screen.findByRole("alert")).toHaveTextContent(LOCKED);
	});
});
