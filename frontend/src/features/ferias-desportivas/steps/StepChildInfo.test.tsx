import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StepChildInfo } from "./StepChildInfo";

const api = vi.hoisted(() => ({ matchAthlete: vi.fn() }));
vi.mock("@/api/client", () => api);

beforeEach(() => {
	api.matchAthlete.mockReset();
	api.matchAthlete.mockResolvedValue({
		tier: "NONE",
		hasPriorEnrollment: false,
		alreadyEnrolledThisSeason: false,
	});
});

afterEach(() => {
	cleanup();
});

type Props = React.ComponentProps<typeof StepChildInfo>;

function renderStep(value: Partial<Props["value"]> = {}, props: Partial<Props> = {}) {
	return render(
		<StepChildInfo
			value={{
				childName: "",
				childBirthDate: "",
				childNif: "",
				educatorChild: null,
				...value,
			}}
			onChange={vi.fn()}
			edition={{ startDate: "2026-07-01", educatorDiscountPercent: null }}
			onUseAthlete={vi.fn()}
			onBack={vi.fn()}
			onNext={vi.fn()}
			{...props}
		/>,
	);
}

describe("StepChildInfo", () => {
	it("should render step title", () => {
		renderStep();
		expect(screen.getByText("Dados da criança")).toBeInTheDocument();
	});

	it("should disable continue when fields empty", () => {
		renderStep();
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("should stay incomplete without a valid NIF", () => {
		renderStep({ childName: "João", childBirthDate: "2015-03-10", childNif: "123456780" });
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
		expect(screen.getByText("NIF inválido")).toBeInTheDocument();
	});

	it("should enable continue when name, date and NIF filled", () => {
		renderStep({ childName: "João", childBirthDate: "2015-03-10", childNif: "123456789" });
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"true",
		);
	});

	it("stops a child who turns 5 in the edition's year", () => {
		renderStep({ childName: "João", childBirthDate: "2021-01-01", childNif: "123456789" });
		expect(
			screen.getByText(
				"As Férias Desportivas destinam-se a crianças dos 6 (1.º ano) aos 13 anos (7.º ano).",
			),
		).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
	});

	it("asks the educator question only when the edition has that discount", async () => {
		const child = { childName: "João", childBirthDate: "2015-03-10", childNif: "123456789" };
		renderStep(child);
		expect(screen.queryByRole("group", { name: /educador/ })).toBeNull();
		cleanup();

		const onChange = vi.fn();
		renderStep(child, {
			onChange,
			edition: { startDate: "2026-07-01", educatorDiscountPercent: 20 },
		});
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
		await userEvent.click(screen.getByRole("radio", { name: "Sim" }));
		expect(onChange).toHaveBeenCalledWith({ educatorChild: true });
	});

	it("points to the athlete path when the NIF belongs to an ADCCA athlete", async () => {
		api.matchAthlete.mockResolvedValue({
			tier: "CONFIDENT",
			hasPriorEnrollment: true,
			alreadyEnrolledThisSeason: true,
		});
		const onUseAthlete = vi.fn();
		renderStep(
			{ childName: "Rui", childBirthDate: "2016-05-05", childNif: "123456789" },
			{ onUseAthlete },
		);

		expect(
			await screen.findByText(/corresponde a um atleta da ADCCA/, {}, { timeout: 2000 }),
		).toBeTruthy();
		expect(api.matchAthlete).toHaveBeenCalledWith(
			expect.objectContaining({ nif: "123456789", name: undefined, birthDate: "2016-05-05" }),
			expect.anything(),
		);
		// The submit would refuse this NIF on the new-child path, so the step stops here.
		expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
			"data-complete",
			"false",
		);
		await userEvent.click(screen.getByRole("button", { name: "Inscrever como atleta ADCCA" }));
		expect(onUseAthlete).toHaveBeenCalledOnce();
	});

	it("says nothing when the NIF is nobody's", async () => {
		api.matchAthlete.mockResolvedValue({
			tier: "NONE",
			hasPriorEnrollment: false,
			alreadyEnrolledThisSeason: false,
		});
		renderStep({ childBirthDate: "2016-05-05", childNif: "123456789" });
		await new Promise((r) => setTimeout(r, 700));
		expect(api.matchAthlete).toHaveBeenCalled();
		expect(screen.queryByText(/corresponde a um atleta da ADCCA/)).toBeNull();
	});
});
