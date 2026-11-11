import type { RailBanner } from "@/components/ui";
import { pt, t } from "@/i18n";
import { CONQUISTAS_PATH, type ConquistaTitle } from "./conquistas";

/** One title's banner, leading to its sport on the Palmarés page. */
export function titleBanner(title: ConquistaTitle): RailBanner {
	return {
		id: `${title.sport}-${title.ageGroup}-${title.season}`,
		season: title.season,
		heading: title.ageGroup,
		label: t("pages.conquistas.bannerLabel", {
			honour: title.honour,
			sport: pt.pages.modalidades[title.sport].title,
		}),
		to: `${CONQUISTAS_PATH}#${title.sport}`,
	};
}
