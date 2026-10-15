import { ButtonLink, CourtLines, ResponsiveImage } from "@/components/ui";
import { t } from "@/i18n";

export interface ModalidadeContent {
	readonly title: string;
	readonly badge: string;
	readonly genders: string;
	readonly description: string;
	readonly location: string;
	readonly conquests: readonly string[];
	readonly notes: readonly string[];
}

interface ModalidadeCardProps {
	readonly content: ModalidadeContent;
	/** Photo under public/images; without one the card shows the sport's icon on a navy tile. */
	readonly image?: string;
	/** Material Symbols icon for the sport. */
	readonly icon: string;
	/** Link to this sport's schedules. */
	readonly schedulesTo: string;
}

/** One sport: photo, who it's for, where it trains, achievements on demand, and its schedules. */
export function ModalidadeCard({ content, image, icon, schedulesTo }: ModalidadeCardProps) {
	return (
		<article className="flex h-full flex-col border border-outline bg-surface">
			<div className="relative aspect-[16/10] overflow-hidden bg-navy">
				{image ? (
					<ResponsiveImage
						src={image}
						alt=""
						sizes="(min-width: 768px) 50vw, 100vw"
						className="h-full w-full object-cover"
					/>
				) : (
					<div className="relative flex h-full items-center justify-center" aria-hidden="true">
						<CourtLines className="absolute inset-0 m-auto w-[90%] text-white/10" />
						<span className="material-symbols-outlined text-[88px] text-secondary">{icon}</span>
					</div>
				)}
				<p className="absolute left-4 top-4 flex flex-wrap gap-2">
					<span className="text-label bg-primary px-2.5 py-1 text-white">{content.badge}</span>
					{content.genders && (
						<span className="text-label bg-surface px-2.5 py-1 text-on-surface">
							{content.genders}
						</span>
					)}
				</p>
			</div>

			<div className="flex flex-1 flex-col gap-4 p-6 md:p-8">
				<h2 className="text-headline-xl text-on-surface">{content.title}</h2>
				<p className="text-body-md text-on-surface-variant">{content.description}</p>
				<p className="text-body-sm flex items-center gap-2 text-on-surface">
					<span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
						location_on
					</span>
					{content.location}
				</p>

				<details className="group border-t border-outline pt-4">
					<summary className="text-label flex min-h-11 cursor-pointer list-none items-center justify-between text-on-surface marker:hidden">
						{t("pages.modalidades.detailsToggle")}
						<span
							className="material-symbols-outlined transition-transform group-open:rotate-180 motion-reduce:transition-none"
							aria-hidden="true"
						>
							expand_more
						</span>
					</summary>
					<div className="mt-3 grid gap-6 sm:grid-cols-2">
						<DetailList
							title={t("pages.modalidades.dialogConquestsTitle")}
							items={content.conquests}
						/>
						<DetailList title={t("pages.modalidades.dialogNotesTitle")} items={content.notes} />
					</div>
				</details>

				<ButtonLink to={schedulesTo} variant="outline" className="mt-auto self-start">
					{t("pages.modalidades.viewSchedules", { sport: content.title })}
				</ButtonLink>
			</div>
		</article>
	);
}

function DetailList({ title, items }: Readonly<{ title: string; items: readonly string[] }>) {
	return (
		<div>
			<h3 className="text-label mb-2 text-on-surface">{title}</h3>
			<ul className="text-body-sm flex flex-col gap-2 text-on-surface-variant">
				{items.map((item) => (
					<li key={item} className="flex gap-2">
						<span className="mt-2 h-1.5 w-1.5 shrink-0 bg-primary" aria-hidden="true" />
						{item}
					</li>
				))}
			</ul>
		</div>
	);
}
