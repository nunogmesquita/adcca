import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	type AthleteActivities,
	type AthleteActivity,
	addAthleteActivity,
	changeAthleteActivity,
	fetchActivityChoices,
	previewActivityChange,
} from "@/api/athleteActivities";
import { ApiError } from "@/api/http";
import { ActivityDialog } from "./ActivityDialog";
import { activities, activity, changePreview, choice, choices, MARTIM } from "./activityFixtures";

vi.mock("@/api/athleteActivities", async (original) => ({
	...(await original<typeof import("@/api/athleteActivities")>()),
	addAthleteActivity: vi.fn(),
	changeAthleteActivity: vi.fn(),
	fetchActivityChoices: vi.fn(),
	previewActivityChange: vi.fn(),
}));

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-15T12:00:00") });
	vi.mocked(fetchActivityChoices).mockResolvedValue(choices());
	vi.mocked(previewActivityChange).mockResolvedValue(changePreview());
	vi.mocked(addAthleteActivity).mockResolvedValue();
	vi.mocked(changeAthleteActivity).mockResolvedValue();
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.clearAllMocks();
});

function show(editing: AthleteActivity | null, current: AthleteActivities = activities()) {
	const onSaved = vi.fn();
	render(
		<ActivityDialog
			athlete={MARTIM}
			current={current}
			editing={editing}
			onClose={vi.fn()}
			onSaved={onSaved}
		/>,
	);
	return onSaved;
}

// A required field's name ends in its asterisk.
const select = (name: string) => screen.findByRole("combobox", { name: new RegExp(`^${name}\\b`) });
const pick = async (name: string, option: string) =>
	userEvent.selectOptions(await select(name), option);
const ticked = () =>
	screen
		.getAllByRole("checkbox")
		.filter((box) => (box as HTMLInputElement).checked)
		.map((box) => box.closest("label")?.textContent);
/** "O que muda", as label: value. */
async function changes() {
	const box = await screen.findByRole("region", { name: "O que muda" });
	const terms = within(box).getAllByRole("term");
	const values = within(box).getAllByRole("definition");
	return Object.fromEntries(
		terms.map((term, i) => [term.textContent, values[i]?.textContent?.replace(/\s/g, " ")]),
	);
}

describe("ActivityDialog, adding", () => {
	it("goes to the athlete's own level and its team, and says what it costs before adding", async () => {
		// Given
		vi.mocked(previewActivityChange).mockResolvedValue(
			changePreview({
				cost: {
					monthlyAfter: 45,
					billedFrom: "2026-12",
					firstMonth: { month: "2026-12", amount: 10, percentage: 50 },
					invoicedToday: true,
				},
			}),
		);
		const onSaved = show(null);

		// When
		await pick("Modalidade", "Voleibol");

		// Then
		expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
			"Martim Faria · Época 2026/2027",
		);
		expect(await select("Escalão")).toHaveValue("voleibol-infantis");
		expect(ticked()).toEqual(["Voleibol Infantis"]);
		expect(await changes()).toEqual({
			Mensalidade: "25,00 € → 45,00 €",
			"Este mês": "10,00 € (metade do mês), numa fatura enviada hoje",
			"Seguro e taxa": "Nada a acrescentar",
			Email: "A encarregada de educação é avisada",
		});

		// When
		await userEvent.click(screen.getByRole("button", { name: "Adicionar atividade" }));

		// Then
		await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
		expect(addAthleteActivity).toHaveBeenCalledWith("ath-1", {
			activityId: "voleibol-infantis",
			teamIds: ["team-voleibol"],
			waitlisted: false,
			paperConsents: false,
		});
	});

	it("asks for nothing but a sport and a level at first", async () => {
		show(null);

		await select("Modalidade");
		expect(screen.queryByRole("region", { name: "O que muda" })).not.toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Adicionar atividade" })).toBeDisabled();
		expect(screen.queryByRole("combobox", { name: /^Época/ })).not.toBeInTheDocument();
		expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
	});

	it("puts the athlete on the waiting list of a full activity, without a team", async () => {
		// Given
		vi.mocked(fetchActivityChoices).mockResolvedValue(
			choices({
				activities: [
					choice(),
					choice({ activityId: "v", sport: "Voleibol", enrolled: false, places: "WAITLIST" }),
				],
			}),
		);
		vi.mocked(previewActivityChange).mockResolvedValue(
			changePreview({ waitlisted: true, cost: { monthlyAfter: 25 } }),
		);
		show(null);

		// When
		await pick("Modalidade", "Voleibol");

		// Then
		expect(
			await screen.findByText(
				"Não há vagas em Voleibol · Infantis. O Martim fica em lista de espera e entra quando houver uma. Nessa altura, a encarregada de educação recebe um email.",
			),
		).toBeInTheDocument();
		expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
		expect(await changes()).toMatchObject({ Mensalidade: "25,00 €, sem alteração por agora" });

		// When
		await userEvent.click(screen.getByRole("button", { name: "Adicionar atividade" }));

		// Then
		expect(addAthleteActivity).toHaveBeenCalledWith(
			"ath-1",
			expect.objectContaining({ teamIds: [], waitlisted: true }),
		);
	});

	it("asks for the consents on paper only when there are none on record", async () => {
		// Given
		show(null, activities([activity()], { consentsOnFile: false }));
		await pick("Modalidade", "Voleibol");
		await changes();
		const tick = screen.getByRole("checkbox", { name: "Autorizações assinadas em papel" });
		expect(tick).toBeRequired();
		expect(
			screen.getByText("A encarregada de educação ainda não aceitou as declarações da inscrição."),
		).toBeInTheDocument();

		// When
		await userEvent.click(tick);
		await userEvent.click(screen.getByRole("button", { name: "Adicionar atividade" }));

		// Then
		expect(addAthleteActivity).toHaveBeenCalledWith(
			"ath-1",
			expect.objectContaining({ paperConsents: true }),
		);
	});

	it("offers a later season once there is one, and starts over when it changes", async () => {
		show(null, activities([activity()], { seasons: ["2026/2027", "2027/2028"] }));
		await pick("Modalidade", "Voleibol");

		await pick("Época", "2027/2028");

		await waitFor(() =>
			expect(fetchActivityChoices).toHaveBeenLastCalledWith("ath-1", "2027/2028"),
		);
		expect(await select("Modalidade")).toHaveValue("");
		expect(await select("Escalão")).toBeDisabled();
	});

	it("says a first team is created where there is none", async () => {
		vi.mocked(fetchActivityChoices).mockResolvedValue({
			activities: [choice({ activityId: "x", sport: "Xadrez", enrolled: false, hasTeams: false })],
			teams: [],
		});
		show(null);

		await pick("Modalidade", "Xadrez");

		expect(
			await screen.findByText(
				"Ainda não há equipas neste escalão. A primeira, Infantis, é criada agora.",
			),
		).toBeInTheDocument();
	});

	it("says so when nothing is open to the athlete's age", async () => {
		vi.mocked(fetchActivityChoices).mockResolvedValue({ activities: [], teams: [] });
		show(null);

		expect(
			await screen.findByText("Não há atividades nesta época para esta idade."),
		).toBeInTheDocument();
	});
});

describe("ActivityDialog, editing", () => {
	it("changes the level with the team it leaves, the price from the next invoice and no email", async () => {
		// Given
		vi.mocked(previewActivityChange).mockResolvedValue(
			changePreview({ cost: { alreadyBilledMonth: "2026-12" } }),
		);
		const onSaved = show(activity());
		expect(await select("Escalão")).toHaveValue("futsal-infantis");
		expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();

		// When
		await pick("Escalão", "Iniciados (joga acima)");

		// Then
		expect(ticked()).toEqual(["Iniciados"]);
		expect(await changes()).toEqual({
			Mensalidade: "25,00 € → 30,00 €, a partir da fatura de janeiro",
			Dezembro: "A fatura já emitida fica como está",
			Equipas: "Sai de Infantis A e perde o nº 7",
			Email: "Não é enviado",
		});

		// When
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		// Then
		await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
		expect(previewActivityChange).toHaveBeenCalledWith("ath-1", "futsal-iniciados", "enr-futsal");
		expect(changeAthleteActivity).toHaveBeenCalledWith("ath-1", "enr-futsal", {
			activityId: "futsal-iniciados",
			teamIds: ["team-iniciados"],
			waitlisted: false,
		});
	});

	it("changes only the teams, any number of them, without asking the server what it does", async () => {
		show(activity());

		await userEvent.click(await screen.findByRole("checkbox", { name: "Infantis A" }));
		await userEvent.click(screen.getByRole("checkbox", { name: "Infantis B" }));
		await userEvent.click(screen.getByRole("checkbox", { name: "Iniciados" }));

		expect(await changes()).toEqual({
			Mensalidade: "Sem alteração",
			Equipas: "Entra em Infantis BEntra em IniciadosSai de Infantis A e perde o nº 7",
			Email: "Não é enviado",
		});
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(changeAthleteActivity).toHaveBeenCalledWith("ath-1", "enr-futsal", {
			activityId: "futsal-infantis",
			teamIds: ["team-infantis-b", "team-iniciados"],
			waitlisted: false,
		});
		expect(previewActivityChange).not.toHaveBeenCalled();
	});

	it("keeps the current activity while the new one is full", async () => {
		// Given
		vi.mocked(fetchActivityChoices).mockResolvedValue(
			choices({
				activities: [
					choice(),
					choice({ activityId: "full", level: "Iniciados", enrolled: false, places: "WAITLIST" }),
				],
			}),
		);
		vi.mocked(previewActivityChange).mockResolvedValue(
			changePreview({
				waitlisted: true,
				cost: { monthlyAfter: 25 },
				keeps: [{ sport: "Futsal", level: "Infantis" }],
			}),
		);
		show(activity());

		// When
		await pick("Escalão", "Iniciados (lista de espera)");

		// Then
		expect(
			await screen.findByText(
				"Não há vagas em Futsal · Iniciados. O Martim fica em lista de espera e mantém Futsal · Infantis até haver uma. A troca é então automática, e a encarregada de educação recebe um email.",
			),
		).toBeInTheDocument();
		expect(await changes()).toEqual({
			Mensalidade: "25,00 €, sem alteração por agora",
			Equipas: "Fica em Infantis A até haver vaga",
			Email: "Não é enviado agora",
		});
	});

	it("drops the effects of an activity once another is picked", async () => {
		show(activity());
		await pick("Escalão", "Iniciados (joga acima)");
		await changes();

		await pick("Escalão", "Infantis");

		expect(screen.queryByRole("region", { name: "O que muda" })).not.toBeInTheDocument();
		expect(ticked()).toEqual(["Infantis A"]);
		expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
	});

	it("shows the places again when they changed since the dialog opened", async () => {
		// Given
		vi.mocked(changeAthleteActivity).mockRejectedValue(
			new ApiError("As vagas em Futsal Iniciados mudaram.", 409, "PLACES_CHANGED"),
		);
		const onSaved = show(activity());
		await pick("Escalão", "Iniciados (joga acima)");
		await changes();
		vi.mocked(previewActivityChange).mockResolvedValue(
			changePreview({ waitlisted: true, keeps: [{ sport: "Futsal", level: "Infantis" }] }),
		);

		// When
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		// Then
		expect(await screen.findByText("As vagas em Futsal Iniciados mudaram.")).toBeInTheDocument();
		expect(await screen.findByText(/fica em lista de espera e mantém/)).toBeInTheDocument();
		expect(onSaved).not.toHaveBeenCalled();
	});
});

describe("ActivityDialog, the cost", () => {
	async function costOf(
		cost: Parameters<typeof changePreview>[0] extends infer P | undefined
			? P extends { cost?: infer C }
				? C
				: never
			: never,
		editing: AthleteActivity | null = null,
	) {
		vi.mocked(previewActivityChange).mockResolvedValue(changePreview({ cost }));
		show(editing);
		if (editing) await pick("Escalão", "Iniciados (joga acima)");
		else await pick("Modalidade", "Voleibol");
		return changes();
	}

	it("says when the first month is the next one", async () => {
		expect(
			await costOf({
				firstMonth: { month: "2027-01", amount: 20, percentage: 100 },
				initialFees: 15,
			}),
		).toMatchObject({
			Mensalidade: "25,00 € → 30,00 €, a partir da fatura de janeiro",
			"Seguro e taxa": "15,00 €, na próxima fatura",
		});
	});

	it("puts the season's fees on the first month's invoice", async () => {
		expect(
			await costOf({
				firstMonth: { month: "2026-12", amount: 20, percentage: 100 },
				initialFees: 15,
			}),
		).toMatchObject({
			"Este mês": "20,00 € (mês completo), na fatura de dezembro",
			"Seguro e taxa": "15,00 €, na mesma fatura",
		});
	});

	it("says whose fixed fee stays", async () => {
		expect(await costOf({ monthlyAfter: 25, fixedFee: "ATHLETE" })).toMatchObject({
			Mensalidade: "25,00 €, valor fixado para o atleta",
		});
		cleanup();
		expect(
			await costOf({ monthlyAfter: 25, fixedFee: "ACTIVITY", billedFrom: null }, activity()),
		).toMatchObject({ Mensalidade: "25,00 €, valor fixado para esta atividade" });
	});

	it("says when nothing is billed: fees suspended, or a season with no month left", async () => {
		expect(await costOf({ suspended: true, billedFrom: null })).toMatchObject({
			Suspensão: "As mensalidades estão suspensas: por agora, nada é cobrado",
		});
		cleanup();
		expect(await costOf({ billedFrom: null })).toMatchObject({
			Faturas: "Esta época já não tem mensalidades por faturar",
		});
	});

	it("starts from nothing for a first activity", async () => {
		expect(await costOf({ monthlyBefore: 0, monthlyAfter: 25 })).toMatchObject({
			Mensalidade: "25,00 €, a partir da fatura de janeiro",
		});
	});
});
