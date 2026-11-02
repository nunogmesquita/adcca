import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SquadAthlete } from "@/api/coachTeams";
import { AthleteDetailModal } from "./AthleteDetailModal";

vi.mock("@/api/coachTeams", () => ({}));

const athlete: SquadAthlete = {
	athleteId: "a1",
	name: "Tomás Ferreira",
	birthDate: "2013-03-10",
	gender: "M",
	jerseyNumber: 7,
	position: null,
	photoUrl: null,
	height: 150,
	weight: 42,
	injury: null,
	physicalConsent: true,
	emd: "VALID",
};

function show(overrides: Partial<SquadAthlete> = {}) {
	const onClose = vi.fn();
	render(
		<MemoryRouter>
			<AthleteDetailModal
				sport="Futsal"
				athlete={{ ...athlete, ...overrides }}
				teamId="t1"
				onClose={onClose}
				onRosterEntrySaved={vi.fn()}
			/>
		</MemoryRouter>,
	);
	return { onClose };
}

afterEach(cleanup);

describe("AthleteDetailModal", () => {
	it("shows the athlete's sporting profile and no government ids", () => {
		show();

		expect(screen.getByText(/#7 · Masculino/)).toBeInTheDocument();
		expect(screen.getByText("10/03/2013")).toBeInTheDocument();
		expect(screen.getByText("150 cm")).toBeInTheDocument();
		expect(screen.getByText("42 kg")).toBeInTheDocument();
		expect(screen.queryByText(/SNS/)).toBeNull();
	});

	it("labels a female athlete, and an unknown gender with a dash instead of a guess", () => {
		show({ gender: "F" });
		expect(screen.getByText(/Feminino/)).toBeInTheDocument();
		cleanup();

		show({ gender: "X" });
		expect(screen.queryByText(/Feminino/)).toBeNull();
		expect(screen.queryByText(/Masculino/)).toBeNull();
	});

	it("shows availability and leads to where injuries are managed", () => {
		show({ injury: { description: "Entorse", expectedReturn: null, stage: 4 }, emd: "EXPIRED" });
		expect(screen.getByText("Etapa 4")).toBeInTheDocument();
		expect(screen.getByText("Entorse")).toBeInTheDocument();
		expect(screen.getByText("EMD caducado")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Lesões e regresso" })).toHaveAttribute(
			"href",
			"/treinador/atletas/a1/fisico",
		);
	});

	it("without consent says only that the athlete is unavailable", () => {
		show({
			physicalConsent: false,
			injury: { description: null, expectedReturn: null, stage: null },
		});
		expect(screen.getByText("Indisponível")).toBeInTheDocument();
		expect(screen.getByText(/Sem autorização do encarregado/)).toBeInTheDocument();
	});
});
