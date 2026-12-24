import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyList } from "./CopyList";

afterEach(cleanup);

describe("CopyList", () => {
	it("copies each value without its spaces, or the text given for it", async () => {
		const user = userEvent.setup();
		const writeText = vi.spyOn(navigator.clipboard, "writeText");
		render(
			<CopyList
				rows={[
					{ label: "Referência", value: "123 456 789" },
					{ label: "Valor", value: "22,00 €", copy: "22,00" },
				]}
			/>,
		);

		await user.click(screen.getByRole("button", { name: "Copiar referência" }));
		expect(writeText).toHaveBeenLastCalledWith("123456789");
		expect(screen.getByText("Copiado", { selector: "[role=status]" })).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Copiar valor" }));
		expect(writeText).toHaveBeenLastCalledWith("22,00");
	});
});
