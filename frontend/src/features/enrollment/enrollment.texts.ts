export const enrollmentTexts = {
	pageTitle: "Inscrições",
	season: "Época 2026/2027",

	steps: {
		type: "Tipo",
		athlete: "Atleta",
		activities: "Atividades",
		extra: "Informação Extra",
		parent: "Enc. Educação",
		uploads: "Documentos",
		summary: "Resumo",
	},

	navigation: {
		back: "← Voltar",
		continue: "Continuar →",
	},

	stepType: {
		title: "Tipo de inscrição",
		subtitle: "Selecione o tipo de inscrição que pretende realizar.",
		newEnrollment: "Nova Inscrição",
		newEnrollmentDesc: "Primeira inscrição na ADCCA",
		renewal: "Renovação",
		renewalDesc: "Renovar inscrição de atleta existente",
	},

	stepAthlete: {
		title: "Dados do/a atleta",
		subtitle: "Informação sobre a criança/jovem a inscrever.",
		fullName: "Nome completo",
		birthDate: "Data de nascimento",
		gender: "Género",
		genderPlaceholder: "Selecionar...",
		genderMale: "Masculino",
		genderFemale: "Feminino",
		schoolYear: "Ano escolar (próximo ano letivo)",
		schoolYearPlaceholder: "Selecionar...",
		nif: "NIF",
		cc: "N.º Cartão de Cidadão",
		ccValidity: "Validade do CC",
		niss: "NISS (Seg. Social)",
		utente: "N.º Utente (SNS)",
		address: "Morada",
		addressPlaceholder: "Rua, n.º, andar",
		zipCode: "Código postal",
		zipCodePlaceholder: "4780-035",
		city: "Localidade",
		cityPlaceholder: "Vila Nova de Famalicão",
		phone: "Contacto do/a atleta",
		height: "Altura (cm)",
		weight: "Peso (kg)",
		colegioQuestion: "É aluno/a de alguma das escolas do Colégio das Caldinhas?",
		noBirthYearActivities: "Não existem atividades disponíveis para esta data de nascimento.",
	},

	stepActivities: {
		title: "Atividades disponíveis",
		subtitle: (gender: string, name: string, count: number) =>
			`Selecione as atividades em que pretende inscrever ${gender === "M" ? "o" : "a"} ${name}. (${count} disponíveis) *`,
		discountNote: "* Desconto de 20% aplicável a atletas inscritos em mais que uma modalidade.",
		conflictTitle: "Conflito de horários",
		loading: "A carregar...",
		noActivities: "Nenhuma atividade disponível para os dados indicados.",
	},

	stepExtra: {
		title: "Informação Extra",
		siblingQuestion: (article: string, name: string) =>
			`${article} ${name} tem algum/a irmão/ã inscrito/a ou a inscrever na ADCCA? *`,
		siblingDiscountNote: "* Desconto de 20% aplicável para irmãos.",
		siblingNamePlaceholder: "Nome do/a irmão/ã",
		coachChildQuestion: (article: string, name: string) =>
			`${article} ${name} é filho/a de um/a treinador/a da ADCCA?`,
	},

	stepParent: {
		title: "Dados do/a Encarregado/a de Educação",
		fullName: "Nome completo",
		relation: "Grau de parentesco",
		relationPlaceholder: "Selecionar...",
		relationFather: "Pai",
		relationMother: "Mãe",
		relationTutor: "Tutor/a legal",
		relationOther: "Outro",
		email: "Email",
		emailPlaceholder: "email@exemplo.pt",
		phone: "Contacto",
		phonePlaceholder: "912345678",
		nif: "NIF",
		cc: "N.º Cartão de Cidadão",
		ccValidity: "Validade do CC",
		whatsAppConsent:
			"Autorizo a cedência deste contacto para a criação de grupos de WhatsApp, relativos às atividades em que o meu educando se encontra?",
	},

	stepUploads: {
		title: "Documentos",
		subtitle: "Carregue os documentos necessários para a inscrição.",
		athleteDoc: (gender: string, name: string) =>
			`Cartão de Cidadão ${gender === "M" ? "do" : "da"} ${name}`,
		parentDoc: (gender: string) =>
			`Cartão de Cidadão ${gender === "M" ? "do" : "da"} Encarregado/a de Educação`,
		uploadComingSoon: "Funcionalidade de upload em breve disponível",
	},

	stepSummary: {
		title: "Resumo e declarações",
		subtitle: "Leia e aceite as seguintes declarações para concluir a inscrição.",
		consentCancel:
			"Tomei conhecimento que, em caso de desistência, esta só é válida após o envio de informação de cancelamento de inscrição da atividades à direção da ADCCA, via email ou mensagem.",
		consentData:
			"Tomei conhecimento e autorizo a ADCCA a utilizar os meus dados pessoais relativos à identificação, endereço e contactos para fins diretamente relacionados com a gestão da formação pela ADCCA, bem como a divulgação de ações de formação e/ou outros eventos relacionados com a sua atividade.",
		consentImage:
			"Autorizo a captação e divulgação de imagens do meu educando, para efeitos publicitários, no âmbito das atividades da ADCCA.",
		observations: "Observações (opcional)",
		observationsPlaceholder: "Alguma informação adicional que considere relevante...",
		submitBtn: "Submeter inscrição",
		submitAlert: "Inscrição submetida! (integração com backend em breve)",
	},

	validation: {
		invalidNif: "NIF inválido",
		invalidCc: "N.º CC inválido",
		invalidPhone: "Contacto inválido (9 dígitos, começando por 9)",
		invalidEmail: "Email inválido",
		invalidZipCode: "Código postal inválido (formato: 0000-000)",
	},

	hoopi: {
		title: "Projeto Hoopi",
		info: `O projeto Hoopi destina-se aos alunos 1º e 2ºCEB.
O modelo adotado nas atividades Hoopi, permite que os alunos tenham em cada sessão:
- Uma breve explicação da atividade;
- Uma atividade física/desportiva/lúdica;
- Um momento de reflexão sobre a atividade e os aspetos fundamentais, trabalhados na mesma;
- Um desafio para a semana, de acordo com as características da atividade;

O valor da frequência mensal nas atividades (fidelização mínima de um período letivo) é de 25€.

Estas atividades destinam-se aos alunos do 1º e 2º CEB e cada uma delas terá o limite mínimo e máximo de inscrições, consoante a natureza da própria atividade.
Para a seleção dos alunos, será tida em conta a ordem de inscrição.

Obrigado!`,
		continueBtn: "Entendi, continuar →",
	},

	common: {
		yes: "Sim",
		no: "Não",
		required: "*",
	},

	renewal: {
		searchTitle: "Renovação de inscrição",
		searchSubtitle: "Pesquise pelo nome do/a atleta para renovar a inscrição. Mínimo 3 caracteres.",
		searchPlaceholder: "Nome do/a atleta...",
		noResults: "Nenhum atleta encontrado",
		loading: "A pesquisar...",
		loadingAthlete: "A carregar dados do atleta...",
	},
} as const;
