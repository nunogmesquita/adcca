import { t } from "@/i18n";

export interface NavItem {
	readonly to: string;
	readonly label: string;
	/** Only active on this exact path (not on its children). */
	readonly end?: boolean;
}

export interface NavGroup {
	readonly label: string;
	readonly items: readonly NavItem[];
}

export type NavEntry = NavItem | NavGroup;

export function isNavGroup(entry: NavEntry): entry is NavGroup {
	return "items" in entry;
}

/**
 * The public site's navigation, shared by the header, the mobile menu and the footer.
 * [shopOpen]: the Loja has something on sale; without it, its tab is left out.
 */
export function mainNavigation(season: string, shopOpen: boolean): readonly NavEntry[] {
	return [
		{ to: "/", label: t("navigation.home"), end: true },
		{ to: "/quem-somos", label: t("navigation.about") },
		{
			label: t("navigation.modalidades"),
			items: [
				{ to: "/modalidades", label: t("navigation.allSports"), end: true },
				{ to: "/agenda", label: t("navigation.agenda") },
				{ to: "/modalidades/palmares", label: t("navigation.conquistas") },
			],
		},
		{
			label: t("navigation.otherActivities"),
			items: [
				{ to: "/ferias-desportivas", label: t("navigation.feriasDesportivas") },
				{ to: "/colonias", label: t("navigation.colonias") },
				{ to: "/hoopi", label: t("navigation.hoopi") },
				{ to: "/prolongamento", label: t("navigation.prolongamento") },
				{ to: "/festas-de-aniversario", label: t("navigation.birthdayParties") },
				{ to: "/aluguer-do-pavilhao", label: t("navigation.pavilionRental") },
			],
		},
		{ to: "/horarios", label: t("navigation.schedules") },
		{
			label: t("navigation.enrollments"),
			items: [
				{ to: "/inscricoes", label: t("navigation.enrollmentsSeason", { season }), end: true },
				{
					to: "/inscricoes/ferias-desportivas",
					label: t("navigation.enrollmentsFeriasDesportivas"),
				},
				{ to: "/inscricoes/colonias", label: t("navigation.enrollmentsColonias") },
				{ to: "/inscricoes/equipamentos", label: t("navigation.enrollmentsEquipamentos") },
			],
		},
		...(shopOpen ? [{ to: "/loja", label: t("navigation.shop") }] : []),
		{ to: "/contactos", label: t("navigation.contacts") },
	];
}
