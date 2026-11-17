import { Link } from "react-router";
import type { PortalChildSummary } from "@/api/parentPortal";
import { buttonClasses } from "@/components/ui";
import { t } from "@/i18n";
import { renewalPath } from "../portalLinks";

interface RenewalBannerProps {
	season: string;
	/** The children with nothing in [season]; the banner is hidden without any. */
	pending: readonly PortalChildSummary[];
}

/** Shown once a new season is open: each child without an enrolment gets a Renovar button. */
export function RenewalBanner({ season, pending }: Readonly<RenewalBannerProps>) {
	if (pending.length === 0) return null;
	return (
		<section
			aria-labelledby="renewal-title"
			className="rounded-xl bg-navy-panel p-4 text-white sm:p-5"
		>
			<h2 id="renewal-title" className="text-base font-semibold">
				{t("parent.home.renewalTitle", { season })}
			</h2>
			<p className="mt-1 text-sm text-white/75">{t("parent.home.renewalText")}</p>
			<ul className="mt-3 space-y-2">
				{pending.map((child) => (
					<li key={child.id} className="flex items-center justify-between gap-3">
						<span>{child.name}</span>
						<Link to={renewalPath(child.id)} className={buttonClasses("primary", "md")}>
							{t("parent.home.renew")}
						</Link>
					</li>
				))}
			</ul>
		</section>
	);
}
