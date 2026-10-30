import { Link, useParams } from "react-router";
import { BannerRail, PhotoGrid, ResponsiveImage, Section } from "@/components/ui";
import { CONQUISTAS_PATH, findTitle, neighbouringTitles } from "@/features/conquistas/conquistas";
import { titleBanner } from "@/features/conquistas/titleBanners";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { t } from "@/i18n";
import { NotFoundPage } from "./NotFoundPage";

const PAGE_LINK =
	"text-label min-h-11 inline-flex items-center text-primary underline underline-offset-4 hover:text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** A title with its own page: the team photo, who won it and the photos of the season. */
export function ConquistaPage() {
	const { slug } = useParams();
	const title = findTitle(slug);
	useDocumentTitle(title?.name);

	if (!title) return <NotFoundPage />;

	const { previous, next } = neighbouringTitles(title);
	const { squad = [], staff = [], gallery = [] } = title;

	return (
		<div>
			<section className="bg-navy text-white">
				<BannerRail
					banners={[{ ...titleBanner(title), to: undefined }]}
					label={t("pages.conquistas.bannersLabel")}
					size="lg"
				/>
				<div className="container flex flex-col gap-4 pb-12 pt-8">
					<Link
						to={CONQUISTAS_PATH}
						className="text-label w-fit text-white/85 underline underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
					>
						{t("pages.conquistas.title")}
					</Link>
					<h1 className="text-display">{title.name}</h1>
					{title.summary && <p className="text-body-lg max-w-2xl text-white/85">{title.summary}</p>}
				</div>
			</section>

			{title.image && (
				<ResponsiveImage
					src={title.image.src}
					alt={title.image.alt}
					priority
					sizes="100vw"
					className="aspect-[4/3] w-full object-cover md:aspect-[21/9]"
				/>
			)}

			{(squad.length > 0 || staff.length > 0) && (
				<Section spacing="md">
					<div className="grid gap-10 lg:grid-cols-3 lg:gap-12">
						{squad.length > 0 && (
							<div className="lg:col-span-2">
								<NameList title={t("pages.conquistas.squad")} names={squad} columns />
							</div>
						)}
						{staff.length > 0 && <NameList title={t("pages.conquistas.staff")} names={staff} />}
					</div>
				</Section>
			)}

			{gallery.length > 0 && (
				<Section title={t("pages.conquistas.photos")} tone="dim" spacing="md">
					<PhotoGrid images={[...gallery]} />
				</Section>
			)}

			<nav aria-label={t("pages.conquistas.all")} className="bg-surface py-8">
				<div className="container flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-between">
					<Link to={CONQUISTAS_PATH} className={PAGE_LINK}>
						{t("pages.conquistas.all")}
					</Link>
					{previous?.slug && (
						<Link to={`${CONQUISTAS_PATH}/${previous.slug}`} className={PAGE_LINK}>
							{t("pages.conquistas.previous", {
								title: `${previous.ageGroup} ${previous.season}`,
							})}
						</Link>
					)}
					{next?.slug && (
						<Link to={`${CONQUISTAS_PATH}/${next.slug}`} className={PAGE_LINK}>
							{t("pages.conquistas.next", { title: `${next.ageGroup} ${next.season}` })}
						</Link>
					)}
				</div>
			</nav>
		</div>
	);
}

interface NameListProps {
	readonly title: string;
	readonly names: readonly string[];
	/** Flows the names into columns on wider screens. */
	readonly columns?: boolean;
}

function NameList({ title, names, columns = false }: NameListProps) {
	return (
		<>
			<h2 className="text-headline-xl mb-4">{title}</h2>
			<ul className={`text-start ${columns ? "grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3" : ""}`}>
				{names.map((name) => (
					<li
						key={name}
						className="text-body-md border-t border-outline-variant py-3 text-on-surface"
					>
						{name}
					</li>
				))}
			</ul>
		</>
	);
}
