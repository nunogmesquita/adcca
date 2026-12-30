import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useActivityForm } from "./useActivityForm";

const api = vi.hoisted(() => ({
	fetchSports: vi.fn().mockResolvedValue(["Futsal"]),
	fetchLocations: vi.fn().mockResolvedValue(["Pavilhão"]),
	fetchPrograms: vi.fn().mockResolvedValue(["Regular"]),
	createSport: vi.fn(),
	fetchCoaches: vi.fn().mockResolvedValue([]),
	createCoach: vi.fn(),
	fetchKitGroups: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/api/activities", () => api);
vi.mock("@/api/coaches", () => api);
vi.mock("@/api/equipment", () => api);

it("creates a sport and picks it, without the level of the one before", async () => {
	api.createSport.mockResolvedValue("Andebol");
	const { result } = renderHook(() => useActivityForm({ sport: "Futsal", level: "Iniciados" }));
	act(() => result.current.loadLists());
	await waitFor(() => expect(result.current.lists.sports).toEqual(["Futsal"]));

	await act(() => result.current.addSport("andebol"));

	expect(result.current.lists.sports).toEqual(["Futsal", "Andebol"]);
	expect(result.current.values).toMatchObject({ sport: "Andebol", level: "" });
});

it("creates a coach of the activity's sport and picks them", async () => {
	api.createCoach.mockResolvedValue({ id: "c9", name: "Nova Pessoa" });
	const { result } = renderHook(() => useActivityForm({ sport: "Futsal" }));

	await act(() => result.current.addCoach("Nova Pessoa", "F"));

	expect(api.createCoach).toHaveBeenCalledWith({
		fullName: "Nova Pessoa",
		gender: "F",
		sports: ["Futsal"],
	});
	expect(result.current.values.coachId).toBe("c9");
});
