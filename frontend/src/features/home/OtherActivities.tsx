import { Link } from "react-router";
import { Section } from "@/components/ui";
import { t } from "@/i18n";

const ACTIVITIES = [
	{
		to: "/ferias-desportivas",
		icon: "sunny",
		title: "pages.feriasDesportivas.title",
		text: "pages.feriasDesportivas.subtitle",
	},
	{
		to: "/colonias",
		icon: "forest",
		title: "pages.colonias.title",
		text: "pages.colonias.subtitle",
	},
	{ to: "/hoopi", icon: "sports_tennis", title: "pages.hoopi.title", text: "pages.hoopi.subtitle" },
	{
		to: "/prolongamento",
		icon: "menu_book",
		title: "pages.extension.title",
		text: "pages.extension.subtitle",
	},
	{
		to: "/festas-de-aniversario",
		icon: "celebration",
		title: "pages.birthdays.title",
		text: "pages.birthdays.subtitle",
	},
	{
		to: "/aluguer-do-pavilhao",
		icon: "stadium",
		title: "pages.rental.title",
		text: "pages.rental.subtitle",
	},
] as const;

/** Everything the club does beyond the sports season, as a quiet list of links. */
export function OtherActivities() {
	return (
		<Section title={t("navigation.otherActivities")} spacing="md">
			<ul className="grid grid-cols-1 gap-x-12 border-t border-outline md:grid-cols-2">
				{ACTIVITIES.map((activity) => (
					<li key={activity.to} className="border-b border-outline">
						<Link
							to={activity.to}
							className="group flex min-h-11 items-center gap-4 py-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
						>
							<span
								className="material-symbols-outlined text-[24px] text-primary"
								aria-hidden="true"
							>
								{activity.icon}
							</span>
							<span className="flex min-w-0 flex-1 flex-col">
								<span className="text-headline-sm text-on-surface group-hover:text-primary">
									{t(activity.title)}
								</span>
								<span className="text-body-sm text-text-muted">{t(activity.text)}</span>
							</span>
							<span
								className="material-symbols-outlined text-[20px] text-text-muted transition-transform group-hover:translate-x-1 group-hover:text-primary motion-reduce:transition-none"
								aria-hidden="true"
							>
								arrow_forward
							</span>
						</Link>
					</li>
				))}
			</ul>
		</Section>
	);
}
