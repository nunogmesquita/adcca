import { Link } from "react-router";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { t } from "@/i18n";
import { spotsLeft } from "@/utils/capacity";
import { money } from "@/utils/money";
import { formatEditionRange, posterTitle, programmeDays } from "../posterContent";
import { CourtLines } from "./CourtLines";
import { PosterFrame } from "./PosterFrame";

const ENROLL_PATH = "/inscricoes/ferias-desportivas";

interface FeriasPosterFeatureProps {
	readonly edition: FeriasDesportivasEdition;
	/**
	 * "navy": the home page band, the day-by-day programme beside the poster. "light": the Férias
	 * page, which already opens on navy; the poster leads and the ages, price and places follow.
	 */
	readonly tone: "navy" | "light";
}

/** The open edition's Cartaz as a full-width band, with what it is, when, and the way to sign up. */
export function FeriasPosterFeature({ edition, tone }: FeriasPosterFeatureProps) {
	const title = posterTitle(edition);
	const navy = tone === "navy";
	const alt = t("ferias.poster.alt", { name: title });

	return (
		<section
			aria-label={t("ferias.poster.sectionLabel", { name: title })}
			className={`relative isolate overflow-hidden ${navy ? "bg-navy text-white" : "bg-surface-dim text-on-surface"}`}
		>
			<CourtLines className={navy ? "text-white/[0.07]" : "text-navy/[0.08]"} />
			<div
				className={`container relative flex flex-col gap-6 py-12 md:gap-8 md:py-20 lg:grid lg:items-center lg:gap-24 ${
					navy ? "lg:grid-cols-[minmax(0,1fr)_26.25rem]" : "lg:grid-cols-[26.25rem_minmax(0,1fr)]"
				}`}
			>
				{/* On a phone the text column dissolves, so the poster can sit right after the dates. */}
				<div className={`contents lg:flex lg:flex-col lg:gap-8 ${navy ? "" : "lg:order-2"}`}>
					<p
						className={`order-1 text-base font-semibold md:text-lg lg:order-none ${navy ? "text-secondary" : "text-secondary-ink"}`}
					>
						{navy ? t("ferias.poster.openKicker") : t("ferias.poster.nextKicker")}
					</p>
					<h2
						className={`order-2 font-display text-[clamp(4.5rem,2.5rem+6vw,8rem)] lg:order-none font-black uppercase leading-[0.86] tracking-tight ${navy ? "" : "text-navy-ink"}`}
					>
						{title}
					</h2>
					<p
						className={`order-3 font-display text-[clamp(2.125rem,1.5rem+2vw,3.5rem)] lg:order-none font-bold leading-none ${navy ? "text-secondary" : "text-primary"}`}
					>
						{formatEditionRange(edition.startDate, edition.endDate)}
					</p>
					<div className="order-5 lg:order-none">
						{navy ? <Programme edition={edition} /> : <Facts edition={edition} />}
					</div>
					<Link
						to={ENROLL_PATH}
						className="order-6 inline-flex min-h-13 w-full lg:order-none items-center justify-center bg-primary px-7 text-[1.0625rem] font-bold text-white transition-colors hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary sm:w-fit"
					>
						{t("ferias.poster.enroll")}
					</Link>
				</div>
				<div
					className={`order-4 my-4 flex justify-center lg:my-0 ${navy ? "lg:order-none lg:justify-end" : "lg:order-1 lg:justify-start"}`}
				>
					<PosterFrame src={edition.posterUrl ?? ""} alt={alt} offset={navy ? "right" : "left"} />
				</div>
			</div>
		</section>
	);
}

/** The days that have a programme, one line each. */
function Programme({ edition }: Readonly<{ edition: FeriasDesportivasEdition }>) {
	const days = programmeDays(edition);
	if (days.length === 0) return null;
	return (
		<ol className="grid max-w-xl gap-x-5 gap-y-3 border-t border-white/20 pt-6 text-base leading-snug sm:grid-cols-[6rem_minmax(0,1fr)] md:text-lg">
			{days.map((day) => (
				<li key={day.date} className="contents">
					<span className="font-bold">{day.label}</span>
					<span className="-mt-2 text-white/80 sm:mt-0">{day.programName}</span>
				</li>
			))}
		</ol>
	);
}

/** Ages, the lowest day price and the places left. */
function Facts({ edition }: Readonly<{ edition: FeriasDesportivasEdition }>) {
	const fromPrice = edition.pricePerDayAthlete ?? edition.pricePerDayNonAthlete;
	const left = spotsLeft(edition.maxCapacity, edition.enrollmentCount);
	return (
		<dl className="grid max-w-2xl grid-cols-1 gap-6 border-t border-outline pt-6 sm:grid-cols-3">
			<Fact label={t("ferias.poster.agesLabel")} value={t("ferias.poster.ages")} />
			{fromPrice != null && (
				<Fact
					label={t("ferias.poster.priceLabel")}
					value={t("ferias.poster.price", { price: money(fromPrice) })}
				/>
			)}
			{left != null && edition.maxCapacity != null && (
				<Fact
					label={t("ferias.poster.spotsLabel")}
					value={t("ferias.poster.spots", {
						left: String(left),
						total: String(edition.maxCapacity),
					})}
				/>
			)}
		</dl>
	);
}

function Fact({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div className="flex flex-col gap-1">
			<dt className="text-sm text-text-muted">{label}</dt>
			<dd className="text-xl font-bold text-navy-ink">{value}</dd>
		</div>
	);
}
