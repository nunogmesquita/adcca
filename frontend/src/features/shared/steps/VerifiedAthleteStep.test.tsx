import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VerifiedAthleteStep } from "./VerifiedAthleteStep";

const ana = { id: "a", name: "Ana", birthDate: "2014-01-01", gender: "F" };
const rui = { id: "r", name: "Rui", birthDate: "2012-05-05", gender: "M", archived: true };

vi.mock("@/api/client", () => ({
	requestVerificationCode: vi.fn(),
	confirmVerificationCode: vi.fn(),
	fetchMyAthletes: vi.fn(async () => [ana, rui]),
}));
vi.mock("@/api/parentVerification", () => ({
	getParentVerificationToken: () => "tok",
	setParentVerificationToken: vi.fn(),
	clearParentVerificationToken: vi.fn(),
}));

afterEach(cleanup);

function show(over: Partial<React.ComponentProps<typeof VerifiedAthleteStep>> = {}) {
	render(
		<MemoryRouter>
			<VerifiedAthleteStep onSelect={vi.fn()} back="/inscricoes" {...over} />
		</MemoryRouter>,
	);
}

describe("VerifiedAthleteStep", () => {
	it("hands over the athlete picked from the parent's own, without the archived ones", async () => {
		const onSelect = vi.fn();
		show({ onSelect });

		await userEvent.click(await screen.findByRole("button", { name: /Ana/ }));

		expect(onSelect).toHaveBeenCalledWith(ana);
		expect(screen.queryByText("Rui")).toBeNull();
	});

	it("offers archived athletes to a renewal, under its own heading", async () => {
		show({ withArchived: true, title: "Renovação", subtitle: "Escolha quem renova" });

		expect(await screen.findByText("Rui")).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Renovação" })).toBeInTheDocument();
	});

	it("goes back to a page or to a step", async () => {
		show();
		expect(await screen.findByRole("link", { name: "Voltar" })).toHaveAttribute(
			"href",
			"/inscricoes",
		);
		cleanup();

		const back = vi.fn();
		show({ back });
		await userEvent.click(screen.getByRole("button", { name: "Voltar" }));
		expect(back).toHaveBeenCalledOnce();
	});

	it("says why an athlete can't go on, and keeps the parent here", async () => {
		const onSelect = vi.fn();
		show({ onSelect, refuse: () => "Fora das idades" });

		await userEvent.click(await screen.findByRole("button", { name: /Ana/ }));

		expect(screen.getByRole("alert")).toHaveTextContent("Fora das idades");
		expect(onSelect).not.toHaveBeenCalled();
	});
});
