import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NoImageConsentNotice } from "./NoImageConsentNotice";

describe("NoImageConsentNotice", () => {
	afterEach(cleanup);

	it("lists who must not appear in photos", () => {
		render(
			<NoImageConsentNotice
				people={[
					{ id: "1", name: "Rita", activities: ["Futsal Petizes"] },
					{ id: "2", name: "Tomás" },
				]}
			/>,
		);

		expect(screen.getByText("2 atleta(s) sem autorização de imagem")).toBeInTheDocument();
		expect(screen.getByText("Rita")).toBeInTheDocument();
		expect(screen.getByText("(Futsal Petizes)")).toBeInTheDocument();
	});

	it("renders nothing when everyone authorised", () => {
		const { container } = render(<NoImageConsentNotice people={[]} />);
		expect(container).toBeEmptyDOMElement();
	});
});
