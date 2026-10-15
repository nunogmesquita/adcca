import { t } from "@/i18n";
import { FOUNDING_YEAR, yearsActive } from "@/utils/yearsActive";

interface TrustStripProps {
	/** "compact" for the home page band, "large" for Quem Somos. */
	readonly size?: "compact" | "large";
	readonly className?: string;
}

/** The club in figures: athletes, sports, years active and federated teams. */
export function TrustStrip({ size = "compact", className = "" }: TrustStripProps) {
	const facts = [
		{ value: t("club.facts.athletesValue"), label: t("club.facts.athletes") },
		{ value: t("club.facts.sportsValue"), label: t("club.facts.sports") },
		{ value: String(yearsActive()), label: t("club.facts.years", { year: FOUNDING_YEAR }) },
		{ value: t("club.facts.federationsValue"), label: t("club.facts.federations") },
	];
	const valueClass =
		size === "large"
			? "text-stat-value text-primary"
			: "font-display text-4xl font-extrabold leading-none text-primary md:text-5xl";

	return (
		<dl className={`grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 ${className}`}>
			{facts.map((fact) => (
				<div key={fact.label} className="flex flex-col gap-2 border-l-2 border-primary pl-4">
					<dt className="text-body-sm order-2 text-on-surface-variant">{fact.label}</dt>
					<dd className={`order-1 ${valueClass}`}>{fact.value}</dd>
				</div>
			))}
		</dl>
	);
}
