import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { EggHunt } from "./EggHunt";

describe("EggHunt", () => {
	afterEach(cleanup);

	it("counts found eggs and congratulates on the third", () => {
		render(<EggHunt />);
		const eggs = () => screen.queryAllByRole("button", { name: "Ovo escondido" });
		expect(eggs()).toHaveLength(3);
		expect(screen.getByRole("status")).toBeEmptyDOMElement();

		fireEvent.click(eggs()[0] as HTMLElement);
		expect(eggs()).toHaveLength(2);
		expect(screen.getByRole("status")).toHaveTextContent("1 de 3 ovos encontrados");

		fireEvent.click(eggs()[0] as HTMLElement);
		fireEvent.click(eggs()[0] as HTMLElement);
		expect(eggs()).toHaveLength(0);
		expect(screen.getByRole("status")).toHaveTextContent("Encontrou os 3 ovos. Boa Páscoa!");
	});
});
