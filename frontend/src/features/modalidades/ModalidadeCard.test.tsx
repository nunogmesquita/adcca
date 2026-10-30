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

const conquistas = { text: "3 títulos", to: "/modalidades/conquistas#futsal" };

function renderCard(image?: string, summary?: typeof conquistas, card = content) {
	return render(
		<MemoryRouter>
			<ModalidadeCard
				content={card}
				image={image}
				icon="sports_soccer"
				schedulesTo="/horarios?modalidade=Futsal"
				conquistas={summary}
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

	it("keeps a sport's items and notes behind a disclosure", async () => {
		const user = userEvent.setup();
		renderCard();

		const conquest = screen.getByText("Campeão Distrital de Juniores (2024/2025)");
		expect(conquest).not.toBeVisible();

		await user.click(screen.getByText("Sobre a modalidade"));
		expect(conquest).toBeVisible();
	});

	it("leads a sport with results to the Conquistas page instead of listing them", () => {
		const { conquests: _, ...withoutList } = content;
		renderCard(undefined, conquistas, withoutList);

		expect(screen.getByText("3 títulos")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ver conquistas" })).toHaveAttribute(
			"href",
			"/modalidades/conquistas#futsal",
		);
		expect(screen.queryByRole("heading", { name: "Conquistas" })).toBeNull();
	});

	it("has no results line for a sport with none", () => {
		renderCard();

		expect(screen.queryByRole("link", { name: "Ver conquistas" })).toBeNull();
	});

	it("shows the sport's icon instead of a photo when there is none", () => {
		const { container } = renderCard();

		expect(container.querySelector("img")).toBeNull();
		expect(screen.getByText("sports_soccer")).toBeInTheDocument();
	});
});
