import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PhysicalConsentSection } from "./PhysicalConsentSection";

afterEach(cleanup);

describe("PhysicalConsentSection", () => {
	it("says there is no authorization and how to record one", () => {
		render(<PhysicalConsentSection granted={false} onChange={vi.fn()} />);
		expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "false");
		expect(screen.getByText(/se a deu em papel ou por email, registe-a aqui/)).toBeInTheDocument();
	});

	it("says it was given", () => {
		render(<PhysicalConsentSection granted onChange={vi.fn()} />);
		expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
		expect(screen.getByText(/autorizou o registo de testes físicos/)).toBeInTheDocument();
	});

	it("records the answer the admin picks", async () => {
		const onChange = vi.fn().mockResolvedValue(undefined);
		render(<PhysicalConsentSection granted={false} onChange={onChange} />);
		await userEvent.click(screen.getByRole("switch"));
		await waitFor(() => expect(onChange).toHaveBeenCalledWith(true));
	});

	it("records the parents' heights as a separate answer", async () => {
		const onChange = vi.fn();
		const onParentHeightsChange = vi.fn().mockResolvedValue(undefined);
		render(
			<PhysicalConsentSection
				granted
				onChange={onChange}
				onParentHeightsChange={onParentHeightsChange}
			/>,
		);
		expect(screen.getByText(/as alturas já guardadas são apagadas/)).toBeInTheDocument();
		await userEvent.click(
			screen.getByRole("switch", { name: "Autorização para as alturas dos pais" }),
		);
		await waitFor(() => expect(onParentHeightsChange).toHaveBeenCalledWith(true));
		expect(onChange).not.toHaveBeenCalled();
	});

	it("shows why it could not be saved", async () => {
		const onChange = vi.fn().mockRejectedValue(new Error("O atleta ainda não tem inscrições."));
		render(<PhysicalConsentSection granted={false} onChange={onChange} />);
		await userEvent.click(screen.getByRole("switch"));
		expect(await screen.findByText("O atleta ainda não tem inscrições.")).toBeInTheDocument();
	});
});
