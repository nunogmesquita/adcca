import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { OpponentClub } from "@/api/opponentClubs";
import { ClubCombobox } from "./ClubCombobox";

const club = (name: string): OpponentClub =>
	({ id: name, name, initials: name.slice(0, 2), crestUrl: null, games: 0 }) as OpponentClub;

const CLUBS = [club("ACR Soutelo"), club("FC Marinhas")];

function Harness({ onChange }: { onChange: (v: string) => void }) {
	const [value, setValue] = useState("");
	return (
		<ClubCombobox
			clubs={CLUBS}
			label="Adversário 1"
			value={value}
			onChange={(v) => {
				setValue(v);
				onChange(v);
			}}
		/>
	);
}

describe("ClubCombobox", () => {
	afterEach(cleanup);

	it("lists the matching clubs under the field and picks one", async () => {
		const onChange = vi.fn();
		render(<Harness onChange={onChange} />);
		await userEvent.type(screen.getByRole("combobox", { name: "Adversário 1" }), "sout");
		const options = screen.getAllByRole("option");
		expect(options).toHaveLength(2);
		expect(options[0]).toHaveTextContent("ACR Soutelo");
		expect(options[1]).toHaveTextContent("Novo clube: sout");
		await userEvent.pointer({
			keys: "[MouseLeft>]",
			target: screen.getByRole("option", { name: /ACR Soutelo/ }),
		});
		expect(onChange).toHaveBeenLastCalledWith("ACR Soutelo");
		expect(screen.queryByRole("listbox")).toBeNull();
	});

	it("offers a name nobody has yet as a new club, and picks with the keyboard", async () => {
		const onChange = vi.fn();
		render(<Harness onChange={onChange} />);
		const input = screen.getByRole("combobox", { name: "Adversário 1" });
		await userEvent.type(input, "GD Fontelo");
		expect(screen.getByRole("option", { name: "Novo clube: GD Fontelo" })).toBeInTheDocument();
		await userEvent.keyboard("{ArrowDown}{Enter}");
		expect(onChange).toHaveBeenLastCalledWith("GD Fontelo");
	});

	it("does not offer an existing club again as new", async () => {
		render(<Harness onChange={vi.fn()} />);
		await userEvent.type(screen.getByRole("combobox", { name: "Adversário 1" }), "fc marinhas");
		expect(screen.queryByRole("option", { name: /Novo clube/ })).toBeNull();
	});
});
