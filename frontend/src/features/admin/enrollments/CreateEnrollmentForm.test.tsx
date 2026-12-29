import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateEnrollmentForm } from "./CreateEnrollmentForm";

const api = vi.hoisted(() => ({
	createAdminEnrollment: vi.fn(),
	fetchLevelsBySport: vi.fn(),
	fetchSports: vi.fn(),
}));

vi.mock("@/api/activities", () => api);
vi.mock("@/api/enrollments", () => api);
vi.mock("@/hooks/useActivityGroups", () => ({
	useActivityGroups: () => ({
		activities: [{ sport: "Futsal", level: "Petizes", birthYears: [2016], schoolYears: [] }],
	}),
}));

/** The form's section with this heading: the athlete and the guardian have the same labels. */
function section(title: string) {
	return within(screen.getByRole("heading", { name: title }).parentElement as HTMLElement);
}

describe("CreateEnrollmentForm", () => {
	afterEach(cleanup);

	beforeEach(() => {
		vi.clearAllMocks();
		api.fetchSports.mockResolvedValue(["Futsal"]);
		api.fetchLevelsBySport.mockResolvedValue(["Petizes"]);
		api.createAdminEnrollment.mockResolvedValue({});
	});

	// What is sent replaces the record of a guardian already on file, so nothing may be assumed.
	it("asks how the guardian is related instead of assuming the father", () => {
		render(
			<MemoryRouter>
				<CreateEnrollmentForm season="2026/2027" onSave={vi.fn()} onCancel={vi.fn()} />
			</MemoryRouter>,
		);

		const relation = section("Encarregado de educação").getByLabelText(/^Parentesco/);
		expect(relation).toHaveValue("");
		expect(relation).toBeRequired();
	});

	it("sends the validity of the new athlete's card", async () => {
		const user = userEvent.setup();
		const onSave = vi.fn();
		render(
			<MemoryRouter>
				<CreateEnrollmentForm season="2026/2027" onSave={onSave} onCancel={vi.fn()} />
			</MemoryRouter>,
		);

		const athlete = section("Atleta");
		await user.type(athlete.getByLabelText(/^Nome/), "Ana Costa");
		fireEvent.change(athlete.getByLabelText(/^Data de nascimento/), {
			target: { value: "2016-03-04" },
		});
		await user.selectOptions(athlete.getByLabelText(/^Género/), "F");
		fireEvent.change(athlete.getByLabelText("Validade do documento"), {
			target: { value: "2031-05-20" },
		});
		const parent = section("Encarregado de educação");
		await user.type(parent.getByLabelText(/^Nome/), "Rui Costa");
		await user.type(parent.getByLabelText(/^Email/), "rui@example.com");
		await user.type(parent.getByLabelText(/^Telemóvel/), "912345678");
		await user.selectOptions(parent.getByLabelText(/^Parentesco/), "PAI");
		await user.selectOptions(await screen.findByLabelText(/^Modalidade/), "Futsal");
		await screen.findByRole("option", { name: "Petizes" });
		await user.selectOptions(screen.getByLabelText(/^Escalão/), "Petizes");
		await user.click(screen.getByRole("button", { name: "Criar inscrição" }));

		await waitFor(() => expect(onSave).toHaveBeenCalled());
		const [request] = api.createAdminEnrollment.mock.calls[0] ?? [];
		expect(request.athlete).toMatchObject({ name: "Ana Costa", ccValidity: "2031-05-20" });
	});
});
