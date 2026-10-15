import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { ModalidadeCard } from "./ModalidadeCard";

afterEach(() => {
	cleanup();
});

const content = {
	title: "Futsal",
	badge: "Competição",
	genders: "Masculino / Misto",
	description: "Escola de futsal.",
	location: "Pavilhão",
	conquests: ["Campeão Distrital de Juniores (2024/2025)"],
	notes: ["Federado na AF Braga."],
};

function renderCard(image?: string) {
	return render(
		<MemoryRouter>
			<ModalidadeCard
				content={content}
				image={image}
				icon="sports_soccer"
				schedulesTo="/horarios?modalidade=Futsal"
			/>
		</MemoryRouter>,
	);
}

describe("ModalidadeCard", () => {
	it("shows the sport and links to its schedules", () => {
		renderCard("/images/futsal/futsal6.jpeg");

		expect(screen.getByRole("heading", { name: "Futsal" })).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Horários de Futsal" })).toHaveAttribute(
			"href",
			"/horarios?modalidade=Futsal",
		);
	});

	it("keeps achievements and notes behind a disclosure", async () => {
		const user = userEvent.setup();
		renderCard();

		const conquest = screen.getByText("Campeão Distrital de Juniores (2024/2025)");
		expect(conquest).not.toBeVisible();

		await user.click(screen.getByText("Conquistas e notas"));
		expect(conquest).toBeVisible();
	});

	it("shows the sport's icon instead of a photo when there is none", () => {
		const { container } = renderCard();

		expect(container.querySelector("img")).toBeNull();
		expect(screen.getByText("sports_soccer")).toBeInTheDocument();
	});
});
