import { Link } from "react-router";
import { Section } from "@/components/ui";
import { TrustStrip } from "@/features/club/TrustStrip";
import { pt, t } from "@/i18n";

/** Who the club is, in one paragraph of its own words, with its figures. */
export function ClubIntro() {
	const [opening] = pt.pages.about.intro;
	return (
		<Section title={t("pages.home.aboutTitle")} spacing="md">
			<div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center lg:gap-16">
				<div className="lg:col-span-7">
					<p className="text-body-lg text-prose max-w-[68ch] text-on-surface-variant">{opening}</p>
					<Link
						to="/quem-somos"
						className="group text-label mt-4 inline-flex min-h-11 items-center gap-1 text-primary"
					>
						<span className="underline-offset-4 group-hover:underline">
							{t("pages.home.aboutLink")}
						</span>
						<span className="material-symbols-outlined text-[18px] leading-none" aria-hidden="true">
							arrow_forward
						</span>
					</Link>
				</div>
				<TrustStrip className="lg:col-span-5" />
			</div>
		</Section>
	);
}
