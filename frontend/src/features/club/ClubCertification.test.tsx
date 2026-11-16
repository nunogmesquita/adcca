import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ClubCertification } from "./ClubCertification";

describe("ClubCertification", () => {
	it("shows the FPF seal, the three stars and what they mean", () => {
		render(<ClubCertification />);
		expect(
			screen.getByRole("img", { name: "Selo de Entidade Formadora Certificada pela FPF" }),
		).toHaveAttribute("src", "/images/certificacao-fpf.webp");
		expect(screen.getByRole("img", { name: "3 estrelas" })).toBeInTheDocument();
		expect(screen.getByText("Entidade Formadora Certificada")).toBeInTheDocument();
	});
});
