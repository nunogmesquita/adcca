import { Link } from "react-router";
import { ButtonLink, CourtLines, ResponsiveImage, Section } from "@/components/ui";
import { MODALIDADES } from "@/features/modalidades/modalidades";
import { pt, t } from "@/i18n";

/** The club's sports as photo tiles, each leading to its schedules. */
export function SportsShowcase() {
	return (
		<Section
			title={t("pages.modalidades.heroTitle")}
			intro={t("pages.modalidades.heroDescription")}
			tone="dim"
			spacing="md"
		>
			<ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
				{MODALIDADES.map(({ key, image, icon }) => {
					const { title } = pt.pages.modalidades[key];
					return (
						<li key={key}>
							<Link
								to="/modalidades"
								className="group relative block aspect-[4/3] overflow-hidden bg-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							>
								{image ? (
									<ResponsiveImage
										src={image}
										alt=""
										sizes="(min-width: 768px) 33vw, 50vw"
										className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
									/>
								) : (
									<span className="flex h-full items-center justify-center" aria-hidden="true">
										<CourtLines className="absolute inset-0 m-auto w-[90%] text-white/10" />
										<span className="material-symbols-outlined text-[64px] text-secondary">
											{icon}
										</span>
									</span>
								)}
								<span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy/90 to-transparent p-4 pt-10">
									<span className="font-display text-2xl font-extrabold uppercase leading-none text-white md:text-3xl">
										{title}
									</span>
								</span>
							</Link>
						</li>
					);
				})}
			</ul>
			<ButtonLink to="/modalidades" variant="outline" className="mt-8">
				{t("pages.home.sportsLink")}
			</ButtonLink>
		</Section>
	);
}
