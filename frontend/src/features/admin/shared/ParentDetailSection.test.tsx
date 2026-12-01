import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ParentDetailSection } from "./ParentDetailSection";

afterEach(cleanup);

describe("ParentDetailSection", () => {
	it("shows the EE's name and email under their labels", () => {
		render(
			<ParentDetailSection
				title="Encarregado de educação"
				nameLabel="Nome"
				emailLabel="Email"
				name="Ana Silva"
				email="ana@example.com"
			/>,
		);

		expect(screen.getByText("Encarregado de educação")).toBeInTheDocument();
		expect(screen.getByText("Ana Silva")).toBeInTheDocument();
		expect(screen.getByText("ana@example.com")).toBeInTheDocument();
	});
});
