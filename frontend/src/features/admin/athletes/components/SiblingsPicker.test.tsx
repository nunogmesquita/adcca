import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SiblingsPicker } from "./SiblingsPicker";

const api = vi.hoisted(() => ({ searchAthletesAdmin: vi.fn() }));
vi.mock("@/api/athletes", () => api);

afterEach(cleanup);

const vicente = {
	id: "s1",
	name: "Vicente Ramos",
	birthDate: "2020-07-19",
	photoUrl: "https://files.test/vicente.jpg",
};
const ana = { id: "s2", name: "Ana Ramos", birthDate: "2018-01-02" };

describe("SiblingsPicker", () => {
	it("adds the one picked from the search", async () => {
		api.searchAthletesAdmin.mockResolvedValue([{ ...vicente, gender: "M" }]);
		const onChange = vi.fn();
		render(<SiblingsPicker value={[ana]} onChange={onChange} />);

		await userEvent.type(screen.getByPlaceholderText("Pesquisar por nome do atleta ou EE"), "vice");
		await userEvent.click(await screen.findByText("Vicente Ramos"));

		expect(onChange).toHaveBeenCalledWith([ana, vicente]);
	});

	it("shows each one with their photo, and takes one out", async () => {
		const onChange = vi.fn();
		render(<SiblingsPicker value={[vicente, ana]} onChange={onChange} />);

		const chip = screen.getByText("Vicente Ramos").closest("div")?.parentElement as HTMLElement;
		expect(chip.querySelector("img")).toHaveAttribute("src", vicente.photoUrl);
		await userEvent.click(screen.getAllByRole("button", { name: "Remover" })[0] as HTMLElement);

		expect(onChange).toHaveBeenCalledWith([ana]);
	});
});
