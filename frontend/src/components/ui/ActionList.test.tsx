import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ActionList } from "./ActionList";

describe("ActionList", () => {
	it("runs the action picked, and not one that is off", async () => {
		const edit = vi.fn();
		const remove = vi.fn();
		render(
			<ActionList
				actions={[
					{ key: "edit", label: "Editar", icon: "edit", onSelect: edit },
					{ key: "delete", label: "Eliminar", variant: "danger", disabled: true, onSelect: remove },
				]}
			/>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Editar" }));
		expect(edit).toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		expect(remove).not.toHaveBeenCalled();
	});
});
