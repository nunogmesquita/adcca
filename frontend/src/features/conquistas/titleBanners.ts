import type { RailBanner } from "@/components/ui";
import { pt, t } from "@/i18n";
import { CONQUISTAS_PATH, type ConquistaTitle } from "./conquistas";

/** One title's banner, leading to its own page or else to its sport on the Conquistas page. */
export function titleBanner(title: ConquistaTitle): RailBanner {
	return {
		id: `${title.sport}-${title.ageGroup}-${title.season}`,
		season: title.season,
		heading: title.ageGroup,
		label: t("pages.conquistas.bannerLabel", {
			honour: title.honour,
			sport: pt.pages.modalidades[title.sport].title,
		}),
		to: title.slug ? `${CONQUISTAS_PATH}/${title.slug}` : `#${title.sport}`,
	};
}
