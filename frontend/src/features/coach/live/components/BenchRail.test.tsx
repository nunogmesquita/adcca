import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BenchRail } from "./BenchRail";

afterEach(cleanup);

const bench = [
	{ id: "a", name: "Pedro", jerseyNumber: 5 },
	{ id: "b", name: "Bruno", jerseyNumber: 8 },
];

describe("BenchRail", () => {
	it("shows total time, or that a player hasn't been on", async () => {
		const onPick = vi.fn();
		render(<BenchRail bench={bench} played={{ b: 260 }} picked={[]} enabled onPick={onPick} />);
		expect(screen.getByRole("button", { name: /Pedro/ }).textContent).toContain("Por entrar");
		expect(screen.getByRole("button", { name: /Bruno/ }).textContent).toContain("04:20");
		await userEvent.click(screen.getByRole("button", { name: /Bruno/ }));
		expect(onPick).toHaveBeenCalledWith("b");
	});

	it("greys a hurt player out with a tag, still able to come back on", async () => {
		const onPick = vi.fn();
		render(
			<BenchRail bench={bench} played={{}} injured={["a"]} picked={[]} enabled onPick={onPick} />,
		);
		const pedro = screen.getByRole("button", { name: /Pedro/ });
		expect(pedro.textContent).toContain("Lesão");
		await userEvent.click(pedro);
		expect(onPick).toHaveBeenCalledWith("a");
	});
});
