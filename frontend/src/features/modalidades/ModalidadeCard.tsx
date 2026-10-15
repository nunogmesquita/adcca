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
	/** Opens the photo large. */
	readonly onImageClick?: () => void;
}

/** One sport: photo, who it's for, where it trains, achievements on demand, and its schedules. */
export function ModalidadeCard({
	content,
	image,
	icon,
	schedulesTo,
	onImageClick,
}: ModalidadeCardProps) {
	return (
		// On wider screens the card's six parts sit on its row's shared tracks (subgrid), so the
		// title, description, location and details line up with the card beside it.
		<article className="flex h-full flex-col border border-outline bg-surface md:row-span-6 md:grid md:grid-rows-subgrid md:gap-0">
			<div className="relative aspect-[16/10] overflow-hidden bg-navy">
				{image ? (
					<button
						type="button"
						onClick={onImageClick}
						aria-label={t("pages.modalidades.enlargePhoto", { sport: content.title })}
						className="group block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
					>
						<ResponsiveImage
							src={image}
							alt=""
							sizes="(min-width: 768px) 50vw, 100vw"
							className="h-full w-full object-cover grayscale transition duration-700 group-hover:scale-105 group-hover:grayscale-0 group-focus-visible:grayscale-0 motion-reduce:transition-none"
						/>
					</button>
				) : (
					<div className="relative flex h-full items-center justify-center" aria-hidden="true">
						<CourtLines className="absolute inset-0 m-auto w-[90%] text-white/10" />
						<span className="material-symbols-outlined text-[88px] text-secondary">{icon}</span>
					</div>
				)}
				<p className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-2">
					<span className="text-label bg-primary px-2.5 py-1 text-white">{content.badge}</span>
					{content.genders && (
						<span className="text-label bg-surface px-2.5 py-1 text-on-surface">
							{content.genders}
						</span>
					)}
				</p>
			</div>

			<h2 className="text-headline-xl px-6 pt-6 text-on-surface md:px-8 md:pt-8">
				{content.title}
			</h2>
			<p className="text-body-md px-6 pt-4 text-on-surface-variant md:px-8">
				{content.description}
			</p>
			<p className="text-body-sm flex items-start gap-2 px-6 pt-4 text-on-surface md:px-8">
				<span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
					location_on
				</span>
				{content.location}
			</p>

			<details className="group mx-6 mt-4 border-t border-outline pt-2 md:mx-8">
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

			<div className="mt-auto px-6 pb-6 pt-4 md:px-8 md:pb-8">
				<ButtonLink to={schedulesTo} variant="outline">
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
