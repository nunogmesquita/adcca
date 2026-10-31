import { describe, expect, it } from "vitest";
import { logCsv } from "./liveExport";
import { ev } from "./liveFixtures";

describe("logCsv", () => {
	it("writes one row per line, with players by name, and survives quotes", () => {
		const line = ev({
			type: "GOAL",
			team: "THEM",
			outcome: "JOGADA",
			second: 125,
			half: 2,
			athleteId: "a",
		});
		const csv = logCsv(
			[line],
			[{ id: "a", name: 'Ana "Nocas"', jerseyNumber: 7 }],
			"ADCCA",
			"Vilar",
		);
		const [header, row] = csv.split("\n");
		expect(header).toBe("Parte;Tempo;Equipa;Evento;Resultado;Jogador;Entra;Registado em");
		expect(row).toContain('"2";"2\'05";"Vilar";"Golo";"Jogada";"Ana ""Nocas""";""');
	});
});
