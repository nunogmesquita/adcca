export const feriasTexts = {
	pageTitle: "Férias Desportivas",
	pageSubtitle: "Inscrição nas atividades de férias da ADCCA",
	steps: {
		childType: "Criança",
		childInfo: "Dados",
		parent: "Encarregado",
		edition: "Atividade",
		summary: "Resumo",
	},
	stepChildType: {
		title: "Tipo de inscrição",
		subtitle: "A criança já é atleta da ADCCA?",
		existingAthlete: "Atleta ADCCA",
		existingAthleteDesc: "Procurar atleta já inscrito na ADCCA",
		newChild: "Nova criança",
		newChildDesc: "Criança que não está inscrita na ADCCA",
	},
	stepChildInfo: {
		title: "Dados da criança",
	},
	stepParent: {
		title: "Dados do/a Encarregado/a de Educação",
	},
	stepEdition: {
		title: "Escolha a edição",
		subtitle: "Selecione os dias/semanas pretendidos",
		closed: "Inscrições encerradas",
		spotsRemaining: (n: number) => `${n} vagas disponíveis`,
	},
	stepSummary: {
		title: "Resumo da inscrição",
		totalLabel: "Total a pagar",
		submitButton: "Confirmar inscrição",
		successTitle: "Inscrição efetuada!",
		successMessage:
			"A inscrição foi registada com sucesso. O pagamento será incluído na próxima fatura mensal.",
	},
	navigation: {
		back: "← Voltar",
		continue: "Continuar →",
	},
};
