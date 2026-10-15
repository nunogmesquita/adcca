import { LinkCard, Section } from "@/components/ui";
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

/** Everything the club does beyond the sports season. */
export function OtherActivities() {
	return (
		<Section title={t("navigation.otherActivities")} intro={t("pages.home.otherIntro")}>
			<ul className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 lg:grid-cols-3">
				{ACTIVITIES.map((activity) => (
					<li key={activity.to} className="row-span-3 mb-4 grid grid-rows-subgrid">
						<LinkCard
							to={activity.to}
							icon={activity.icon}
							title={t(activity.title)}
							description={t(activity.text)}
							action={t("pages.home.otherAction")}
							aligned
						/>
					</li>
				))}
			</ul>
		</Section>
	);
}
