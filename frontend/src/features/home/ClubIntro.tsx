import { ButtonLink, Section } from "@/components/ui";
import { TrustStrip } from "@/features/club/TrustStrip";
import { pt, t } from "@/i18n";

/** Who the club is, in its own words, with its figures. */
export function ClubIntro() {
	const [opening, , , , closing] = pt.pages.about.intro;
	return (
		<Section title={t("pages.home.aboutTitle")}>
			<div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
				<div className="flex max-w-[68ch] flex-col gap-5 lg:col-span-7">
					<p className="text-body-lg text-on-surface-variant">{opening}</p>
					<p className="text-body-lg font-semibold text-on-surface">{closing}</p>
					<ButtonLink to="/quem-somos" variant="outline" className="self-start">
						{t("pages.home.aboutLink")}
					</ButtonLink>
				</div>
				<div className="lg:col-span-5">
					<TrustStrip size="large" className="sm:grid-cols-3 lg:grid-cols-1" />
				</div>
			</div>
		</Section>
	);
}
