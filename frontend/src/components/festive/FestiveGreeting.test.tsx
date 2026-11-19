import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FestiveGreeting } from "./FestiveGreeting";

describe("FestiveGreeting", () => {
	afterEach(cleanup);

	it("renders nothing outside a festivity", () => {
		const { container } = render(<FestiveGreeting festivity={null} name="Ana Silva" />);
		expect(container).toBeEmptyDOMElement();
	});

	it("greets by first name at Natal and offers a slice of bolo-rei", () => {
		render(<FestiveGreeting festivity="natal" name="Ana Maria Silva" random={() => 0.9} />);
		expect(screen.getByText("Boas Festas, Ana.")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Uma fatia de bolo-rei" }));
		expect(screen.getByRole("status")).toHaveTextContent("Saiu-lhe o brinde");
	});

	it("falls back to the club line without a name, with an egg at Páscoa", () => {
		render(<FestiveGreeting festivity="pascoa" name="  " />);
		expect(screen.getByText("Boa Páscoa da família ADCCA.")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Ovo escondido" }));
		expect(screen.getByRole("status")).toHaveTextContent("Encontrou um ovo de Páscoa");
	});
});
