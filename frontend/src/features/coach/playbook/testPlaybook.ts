import type { MoveSummary } from "@/api/coachMoves";
import type { Playbook } from "@/api/coachPlaybook";

/** A small caderno for tests: two chapters, a two-step move in the second. */
export const testMove = (over: Partial<MoveSummary> = {}): MoveSummary => ({
	id: "m1",
	title: "Jogo direto no pivô",
	moment: "ORGANIZACAO_OFENSIVA",
	tactic: "GR+3x1",
	keyPoints: ["GR procura o pivô"],
	frames: [
		{ view: "FULL", note: "Posição inicial", items: [] },
		{ view: "FULL", note: "Passe longo", items: [] },
	],
	principles: [],
	imageUrl: null,
	authorName: "Nuno",
	authorId: "c1",
	forkedFromId: null,
	updatedAt: "2026-11-03T10:00:00Z",
	...over,
});

export const testPlaybook = (over: Partial<Playbook> = {}): Playbook => ({
	exists: true,
	version: 3,
	teamName: "Iniciados A",
	season: "2026/2027",
	title: "Caderno tático 2026/2027",
	chapters: [
		{
			id: "identidade",
			title: "Identidade e estratégia",
			subtitle: null,
			principles: ["Mandar no jogo"],
			body: null,
			moves: [],
		},
		{
			id: "saida",
			title: "Saída de bola e saída de pressão",
			subtitle: "Sair a jogar desde o guarda-redes",
			principles: [],
			body: null,
			moves: [testMove(), testMove({ id: "m2", title: "Saída sem pressão", frames: [] })],
		},
	],
	...over,
});
