/** How a built-in test is run, in the coach's words. */
export interface TestInfo {
	readonly purpose: string;
	readonly steps: readonly string[];
	readonly material: string;
}

const sprint = (metres: number): TestInfo => ({
	purpose: `A velocidade a partir de parado, em ${metres} metros.`,
	steps: [
		`Marque a partida e a chegada, a ${metres} m uma da outra, com espaço para travar depois.`,
		"O atleta parte parado, com o pé da frente atrás da linha, quando quiser.",
		"Conte desde o primeiro movimento até o peito passar a chegada.",
		"Faça duas ou três tentativas, com 2 a 3 minutos de descanso, e registe a melhor.",
	],
	material: "Fita métrica, cones e cronómetro. Filmar com o telemóvel dá tempos mais certos.",
});

const turn = (side: "esquerda" | "direita" | null): TestInfo => ({
	purpose: side
		? `Travar, virar para a ${side} e voltar a acelerar. Compare com o outro lado.`
		: "Travar, virar e voltar a acelerar.",
	steps: [
		"Marque a partida, uma linha aos 10 m e a linha de viragem aos 15 m.",
		side
			? `O atleta corre os 15 m, pisa a linha, vira 180 graus para a ${side} e volta.`
			: "O atleta corre os 15 m, pisa a linha, vira 180 graus e volta.",
		"Conte só da passagem pelos 10 m até voltar a passar por eles: 5 m para lá e 5 m para cá.",
		"Faça duas ou três tentativas, com 2 a 3 minutos de descanso, e registe a melhor.",
	],
	material: "Fita métrica, cones e cronómetro. Filmar com o telemóvel dá tempos mais certos.",
});

const sprints = (record: string): TestInfo => ({
	purpose: "A capacidade de repetir corridas rápidas com pouco descanso, como num jogo.",
	steps: [
		"Marque 20 m, com espaço para travar nos dois extremos.",
		"O atleta faz seis corridas de 20 m, sempre no máximo.",
		"Descanse 20 segundos entre corridas, sempre o mesmo tempo para todos.",
		record,
	],
	material: "Fita métrica, cones e dois cronómetros, um para a corrida e outro para o descanso.",
});

const throwing = (distance: string): TestInfo => ({
	purpose: `A precisão do lançamento com a mão, ${distance}.`,
	steps: [
		`Marque o ponto de lançamento e um alvo ${distance}, do mesmo tamanho para todos.`,
		"O guarda-redes lança com a mão, como faria num jogo.",
		"Faça dez lançamentos e registe quantos acertam no alvo.",
	],
	material: "Dez bolas, fita métrica e um alvo, por exemplo um arco no chão.",
});

const TESTS: Readonly<Record<string, TestInfo>> = {
	ALTURA: {
		purpose: "O crescimento do atleta.",
		steps: [
			"O atleta fica descalço, de costas para a parede, com os calcanhares juntos.",
			"Olha em frente, com os braços ao lado do corpo.",
			"Encoste uma régua ou um esquadro ao topo da cabeça e meça até ao chão.",
			"Meça sempre à mesma hora do dia.",
		],
		material: "Estadiómetro, ou fita métrica presa à parede e esquadro.",
	},
	PESO: {
		purpose: "O peso, para acompanhar o crescimento junto com a altura.",
		steps: [
			"Ponha a balança num chão duro e plano.",
			"O atleta sobe descalço e com roupa leve.",
			"Espere que o valor pare e registe.",
			"Pese num sítio reservado e não diga o valor em voz alta.",
		],
		material: "Balança.",
	},
	SPRINT_5: sprint(5),
	SPRINT_10: sprint(10),
	SPRINT_20: sprint(20),
	SPRINT_40: sprint(40),
	T505: turn(null),
	T505_ESQ: turn("esquerda"),
	T505_DIR: turn("direita"),
	SALTO_HORIZONTAL: {
		purpose: "A potência das pernas.",
		steps: [
			"Marque uma linha de partida e estenda a fita métrica no chão.",
			"O atleta salta com os dois pés juntos, com balanço dos braços, e cai com os dois pés.",
			"Meça da linha até ao calcanhar mais próximo.",
			"Faça duas tentativas e registe a melhor. Se cair para trás, repete.",
		],
		material: "Fita métrica e fita adesiva para a linha.",
	},
	CMJ: {
		purpose: "A potência das pernas num salto para cima.",
		steps: [
			"O atleta fica de pé, com as mãos na cintura durante todo o salto.",
			"Dobra os joelhos e salta logo a seguir, o mais alto que conseguir.",
			"Cai no mesmo sítio, com as pernas esticadas no primeiro contacto.",
			"Faça três tentativas e registe a melhor.",
		],
		material: "Tapete de contacto ou aplicação de telemóvel que meça saltos.",
	},
	RSA_MELHOR: sprints("Registe o tempo da corrida mais rápida."),
	RSA_MEDIA: sprints("Registe a média dos seis tempos."),
	YOYO_IR1: {
		purpose: "A resistência em esforços repetidos, com pausas curtas.",
		steps: [
			"Marque 20 m para a corrida e, atrás da partida, mais 5 m para a recuperação.",
			"O atleta corre 20 m para lá e 20 m para cá, ao ritmo dos sinais do áudio.",
			"Depois de cada ida e volta, recupera 10 segundos a andar os 5 m e a voltar.",
			"Acaba à segunda vez que não chega a tempo. Registe os metros corridos, 40 por cada ida e volta.",
		],
		material: "Cones, fita métrica, coluna de som e o áudio oficial do Yo-Yo IR1.",
	},
	FIET: {
		purpose: "A resistência em esforços repetidos, com um teste feito para o futsal.",
		steps: [
			"Marque um percurso de 15 m.",
			"O atleta corre 45 m, três vezes os 15 m, ao ritmo dos sinais do áudio.",
			"Descansa 10 segundos entre corridas. A velocidade vai aumentando.",
			"Acaba quando já não acompanha os sinais. Registe os metros corridos.",
		],
		material: "Cones, fita métrica, coluna de som e o áudio do FIET.",
	},
	KTK: {
		purpose: "A coordenação geral, em quatro tarefas.",
		steps: [
			"Equilíbrio a andar para trás em três traves.",
			"Saltos a um pé por cima de blocos de espuma.",
			"Saltos laterais com os dois pés durante 15 segundos.",
			"Deslocação lateral com duas plataformas. Registe o total das quatro tarefas.",
		],
		material: "O conjunto KTK: traves, blocos de espuma, ripa e plataformas.",
	},
	KTK_SALTOS: {
		purpose: "A coordenação e o ritmo das pernas.",
		steps: [
			"Prenda ao chão uma ripa baixa, com cerca de 60 cm de comprimento e 2 cm de altura.",
			"O atleta salta de um lado para o outro com os dois pés juntos durante 15 segundos.",
			"Não conte os saltos em que toca na ripa ou em que os pés não caem juntos.",
			"Faça duas vezes, com descanso, e registe a soma dos saltos certos.",
		],
		material: "Ripa de madeira, fita adesiva e cronómetro.",
	},
	PRANCHA: {
		purpose: "A resistência dos músculos do tronco.",
		steps: [
			"O atleta apoia os antebraços e as pontas dos pés, com o corpo em linha reta.",
			"Comece a contar quando a posição estiver certa.",
			"Avise uma vez se a anca subir ou descer. À segunda, pare o tempo.",
			"Registe os segundos.",
		],
		material: "Colchão e cronómetro.",
	},
	FLEXOES: {
		purpose: "A resistência da força dos braços e do peito.",
		steps: [
			"O atleta começa com os braços esticados e o corpo em linha reta.",
			"Desce até os cotovelos fazerem 90 graus e volta a subir.",
			"Faz uma flexão a cada 3 segundos.",
			"Acaba quando perde o ritmo ou a posição pela segunda vez. Registe as flexões certas.",
		],
		material: "Colchão e um metrónomo no telemóvel.",
	},
	EQUILIBRIO: {
		purpose: "O equilíbrio e o controlo do tornozelo e do joelho.",
		steps: [
			"O atleta fica descalço, num só pé, com as mãos na cintura e os olhos abertos.",
			"Pare o tempo se pousar o outro pé, saltar ou tirar as mãos da cintura.",
			"Pare aos 60 segundos.",
			"Faça com os dois pés e registe o tempo mais curto.",
		],
		material: "Cronómetro.",
	},
	ATERRAGEM: {
		purpose: "A forma como o atleta cai de um salto, sobretudo a posição dos joelhos.",
		steps: [
			"O atleta deixa-se cair de um degrau com cerca de 30 cm e aterra com os dois pés.",
			"Veja de frente, de preferência num vídeo em câmara lenta.",
			"Nível 3: aterra suave, equilibrado e com os joelhos por cima dos pés.",
			"Nível 2: os joelhos desviam-se um pouco. Nível 1: vão para dentro ou o atleta perde o equilíbrio.",
		],
		material: "Degrau ou caixa de 30 cm e telemóvel para filmar.",
	},
	GR_POSTE_A_POSTE: {
		purpose: "A rapidez do guarda-redes a deslocar-se de lado na baliza.",
		steps: [
			"O guarda-redes parte encostado a um poste, na posição base.",
			"Desloca-se de lado, sem cruzar os pés, toca no outro poste e volta.",
			"Conte desde a partida até tocar no primeiro poste.",
			"Faça três tentativas e registe a melhor.",
		],
		material: "Baliza e cronómetro.",
	},
	GR_ABERTURA: {
		purpose: "A abertura das pernas, usada nas defesas em espargata.",
		steps: [
			"Depois de aquecer, o guarda-redes afasta as pernas para os lados até onde conseguir sem dor.",
			"Pode apoiar as mãos no chão.",
			"Meça a distância entre os dois calcanhares.",
			"Faça duas tentativas, sem empurrar o atleta, e registe a maior.",
		],
		material: "Fita métrica.",
	},
	GR_LANCAMENTO_CURTO: throwing("até 10 m"),
	GR_LANCAMENTO_MEDIO: throwing("entre 10 e 25 m"),
	GR_LANCAMENTO_LONGO: throwing("a mais de 25 m"),
	ALCANCE_PARADO: {
		purpose: "Até onde o atleta chega sem saltar. Serve de base aos testes de salto.",
		steps: [
			"O atleta fica de lado para a parede, com os pés assentes no chão.",
			"Estica o braço mais próximo da parede e toca no ponto mais alto.",
			"Meça do chão até esse ponto.",
		],
		material: "Fita métrica na parede e giz para marcar o toque.",
	},
	ALCANCE_ATAQUE: {
		purpose: "Até onde o atleta chega com a corrida de ataque.",
		steps: [
			"O atleta faz a sua corrida de ataque e salta.",
			"Toca o mais alto que conseguir com a mão de ataque.",
			"Meça do chão até esse ponto.",
			"Faça três tentativas e registe a melhor.",
		],
		material: "Fita métrica na parede ou numa vara, e giz para marcar o toque.",
	},
	SALTO_BLOCO: {
		purpose: "O salto a partir da posição de bloco, sem corrida.",
		steps: [
			"O atleta começa na posição de bloco, com as mãos à frente dos ombros.",
			"Dobra os joelhos e salta, sem dar passos, e toca o mais alto que conseguir.",
			"Registe a diferença entre esse toque e o alcance parado.",
			"Faça três tentativas e registe a melhor.",
		],
		material: "Fita métrica na parede e giz para marcar o toque.",
	},
	AGILIDADE_93639: {
		purpose: "A rapidez a travar e a mudar de direção num campo de voleibol.",
		steps: [
			"O atleta parte da linha de fundo e corre 9 m, até à linha central.",
			"Volta 3 m para trás, corre 6 m para a frente e volta outra vez 3 m para trás.",
			"Acaba com 9 m, até à outra linha de fundo. Pisa cada linha com um pé.",
			"Faça duas tentativas, com descanso, e registe a melhor.",
		],
		material: "Campo de voleibol e cronómetro.",
	},
};

/** How a built-in test is run; null for the ones coaches added, which carry their own words. */
export function builtinTestInfo(code: string): TestInfo | null {
	return TESTS[code] ?? null;
}

/** The kinds a coach looks for a test under, in the order they are shown. */
const GROUPS = [
	{ key: "growth", codes: ["ALTURA", "PESO"] },
	{ key: "speed", codes: ["SPRINT_5", "SPRINT_10", "SPRINT_20", "SPRINT_40"] },
	{
		key: "power",
		codes: ["SALTO_HORIZONTAL", "CMJ", "ALCANCE_PARADO", "ALCANCE_ATAQUE", "SALTO_BLOCO"],
	},
	{ key: "turning", codes: ["T505_ESQ", "T505_DIR", "T505", "AGILIDADE_93639"] },
	{
		key: "endurance",
		codes: ["YOYO_IR1", "FIET", "RSA_MEDIA", "RSA_MELHOR", "RSA_DECREMENTO"],
	},
	{ key: "coordination", codes: ["KTK_SALTOS", "KTK"] },
	{ key: "control", codes: ["PRANCHA", "FLEXOES", "EQUILIBRIO", "ATERRAGEM"] },
	{
		key: "goalkeeper",
		codes: [
			"GR_POSTE_A_POSTE",
			"GR_ABERTURA",
			"GR_LANCAMENTO_CURTO",
			"GR_LANCAMENTO_MEDIO",
			"GR_LANCAMENTO_LONGO",
		],
	},
] as const;

export type TestGroupKey = (typeof GROUPS)[number]["key"] | "club";

/** The tests under what they measure; what no kind lists, as the coaches' own, comes last. */
export function groupTests<M extends { code: string }>(
	metrics: readonly M[],
): { key: TestGroupKey; tests: M[] }[] {
	const known = new Set<string>(GROUPS.flatMap((group) => [...group.codes]));
	const groups: { key: TestGroupKey; tests: M[] }[] = GROUPS.map((group) => ({
		key: group.key,
		tests: group.codes.flatMap((code) => metrics.filter((m) => m.code === code)),
	}));
	groups.push({ key: "club", tests: metrics.filter((m) => !known.has(m.code)) });
	return groups.filter((group) => group.tests.length > 0);
}
