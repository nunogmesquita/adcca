import { BannerRail, ButtonLink } from "@/components/ui";
import { CONQUISTAS_PATH, firstSeason, titlesOf } from "@/features/conquistas/conquistas";
import { titleBanner } from "@/features/conquistas/titleBanners";
import { t } from "@/i18n";

/** The club's titles on the home page, leading to the Conquistas page. */
export function ConquistasBand() {
	return (
		<section aria-labelledby="home-conquistas" className="bg-navy text-white">
			<BannerRail
				banners={titlesOf().map((title) => ({ ...titleBanner(title), to: undefined }))}
				label={t("pages.conquistas.bannersLabel")}
				size="sm"
			/>
			<div className="container flex flex-col gap-4 pb-12 pt-6 md:flex-row md:items-end md:justify-between md:gap-12">
				<div>
					<h2 id="home-conquistas" className="text-headline-xl">
						{t("pages.conquistas.title")}
					</h2>
					<p className="text-body-md mt-2 max-w-xl text-start hyphens-manual text-white/85">
						{t("pages.conquistas.description", { since: firstSeason() ?? "" })}
					</p>
				</div>
				<ButtonLink to={CONQUISTAS_PATH} variant="inverse" className="w-fit shrink-0">
					{t("pages.conquistas.view")}
				</ButtonLink>
			</div>
		</section>
	);
}
