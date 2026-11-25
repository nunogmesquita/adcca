import { Link } from "react-router";
import { fetchPortalCalendar, fetchPortalInvoices } from "@/api/parentPortal";
import { FestiveGreeting } from "@/components/festive";
import { Alert, EmptyState, PageHeader, Panel } from "@/components/ui";
import { isUnpaidInvoice } from "@/components/ui/status";
import { useFestivity } from "@/hooks/useFestivity";
import { t } from "@/i18n";
import { toIsoDate } from "@/utils/dateUtils";
import { AgendaDays } from "../components/AgendaDays";
import { AmountDueCard } from "../components/AmountDueCard";
import { ChildCard } from "../components/ChildCard";
import { PendingConsentsCard } from "../components/PendingConsentsCard";
import { PortalAlertList } from "../components/PortalAlertList";
import { RenewalBanner } from "../components/RenewalBanner";
import { usePortalData } from "../hooks/usePortalData";
import { useParentPortal } from "../layout/ParentPortalContext";

const NEXT_DAYS = 7;

/** Início: renewal when a season opens, what is due, what to deal with, the next days, the children. */
export function ParentHomePage() {
	const { me, reload } = useParentPortal();
	const festivity = useFestivity();
	const invoices = usePortalData(() => fetchPortalInvoices(), []);
	const today = new Date();
	const until = new Date(today);
	until.setDate(today.getDate() + NEXT_DAYS - 1);
	const from = toIsoDate(today);
	const to = toIsoDate(until);
	const calendar = usePortalData(() => fetchPortalCalendar(from, to), [from, to]);

	const renewable = me.children.filter((c) => c.renewable);
	return (
		<div className="space-y-4 sm:space-y-6">
			<PageHeader
				title={t("parent.home.title")}
				subtitle={
					me.activeSeason ? t("parent.common.seasonLabel", { season: me.activeSeason }) : undefined
				}
			/>
			<FestiveGreeting festivity={festivity} name={me.name} />
			{me.archived && <Alert tone="info">{t("parent.common.archivedNotice")}</Alert>}
			{me.children
				.filter((c) => c.consentsPending)
				.map((child) => (
					<PendingConsentsCard key={child.id} child={child} onAnswered={reload} />
				))}
			{me.activeSeason && <RenewalBanner season={me.activeSeason} pending={renewable} />}

			<div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2 lg:items-start">
				<div className="min-w-0 space-y-4 sm:space-y-6">
					{invoices.status === "ready" && (
						<AmountDueCard unpaid={invoices.data.filter((i) => isUnpaidInvoice(i.status))} />
					)}
					<PortalAlertList alerts={me.alerts} />
				</div>
				<div className="min-w-0 space-y-4 sm:space-y-6">
					<Panel
						title={t("parent.home.next")}
						action={{ label: t("parent.home.seeAgenda"), to: "/encarregado/agenda" }}
						status={calendar.status}
						onRetry={calendar.reload}
					>
						{calendar.status === "ready" &&
							(calendar.data.entries.length === 0 ? (
								<EmptyState variant="section" message={t("parent.home.nextEmpty")} />
							) : (
								<AgendaDays calendar={calendar.data} />
							))}
					</Panel>
					<section aria-labelledby="kids-title" className="space-y-2">
						<h2 id="kids-title" className="text-base font-semibold text-on-surface">
							<Link to="/encarregado/filhos" className="hover:underline">
								{t("parent.home.children")}
							</Link>
						</h2>
						{me.children.map((child) => (
							<ChildCard key={child.id} child={child} />
						))}
					</section>
				</div>
			</div>
		</div>
	);
}
