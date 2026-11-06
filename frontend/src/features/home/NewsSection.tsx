import { useCallback, useEffect, useState } from "react";
import { fetchPublicNews, type NewsArticle } from "@/api/news";
import { Button, Dialog, HtmlContent } from "@/components/ui";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useSwipe } from "@/hooks/useSwipe";
import { t } from "@/i18n";

const AUTO_ROTATE_MS = 5000;

function formatNewsDate(date: string) {
	return new Intl.DateTimeFormat("pt-PT", { dateStyle: "long" }).format(
		new Date(`${date}T12:00:00`),
	);
}

export function NewsSection() {
	const [articles, setArticles] = useState<NewsArticle[]>([]);
	const [activeIndex, setActiveIndex] = useState(0);
	const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(false);
	const [paused, setPaused] = useState(false);
	const reducedMotion = usePrefersReducedMotion();

	useEffect(() => {
		let cancelled = false;
		fetchPublicNews()
			.then((results) => {
				if (cancelled) return;
				setArticles(results);
				setActiveIndex(0);
			})
			.catch(() => {
				if (!cancelled) setError(true);
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});

		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		if (articles.length < 2 || paused || reducedMotion) return;
		const timer = window.setInterval(() => {
			setActiveIndex((current) => (current + 1) % articles.length);
		}, AUTO_ROTATE_MS);
		return () => window.clearInterval(timer);
	}, [articles.length, paused, reducedMotion]);

	const goTo = useCallback((index: number) => {
		setActiveIndex(index);
	}, []);

	const goNext = useCallback(() => {
		setActiveIndex((current) => (current + 1) % articles.length);
	}, [articles.length]);

	const goPrev = useCallback(() => {
		setActiveIndex((current) => (current - 1 + articles.length) % articles.length);
	}, [articles.length]);

	const { onTouchStart, onTouchEnd } = useSwipe({ onSwipeLeft: goNext, onSwipeRight: goPrev });

	const featured = articles[activeIndex];

	// News is extra: with nothing to show (or a failed load) the section stays out of the way.
	if (!loading && (error || articles.length === 0)) return null;

	return (
		<section className="bg-surface py-20">
			<div className="container">
				<div className="mb-12 border-b border-outline pb-6">
					<h2 className="text-headline-xl text-on-surface">{t("pages.home.newsTitle")}</h2>
				</div>

				{loading && <p className="text-body-md text-text-muted">{t("pages.home.newsLoading")}</p>}

				{featured && (
					<section
						aria-label={t("pages.home.newsTitle")}
						className="relative"
						onMouseEnter={() => setPaused(true)}
						onMouseLeave={() => setPaused(false)}
						onFocus={() => setPaused(true)}
						onBlur={() => setPaused(false)}
						onTouchStart={onTouchStart}
						onTouchEnd={onTouchEnd}
					>
						{/* Carousel content */}
						<div className="relative overflow-hidden">
							<div
								className="flex transition-transform duration-500 ease-in-out motion-reduce:transition-none"
								style={{ transform: `translateX(-${activeIndex * 100}%)` }}
							>
								{articles.map((article) => (
									<div
										key={article.id}
										className="w-full shrink-0"
										inert={article.id !== featured.id}
									>
										<CarouselSlide article={article} onRead={() => setSelectedArticle(article)} />
									</div>
								))}
							</div>
						</div>

						{/* Controls sit under the slide, so they never cover its text */}
						{articles.length > 1 && (
							<div className="mt-8 flex items-center justify-center gap-4">
								<button
									type="button"
									onClick={goPrev}
									aria-label={t("pages.home.newsPrev")}
									className={ARROW_CLASSES}
								>
									<span className="material-symbols-outlined text-[24px]" aria-hidden="true">
										chevron_left
									</span>
								</button>
								<div
									className="flex items-center"
									role="tablist"
									aria-label={t("pages.home.newsNav")}
								>
									{articles.map((article, index) => (
										<button
											key={article.id}
											type="button"
											role="tab"
											aria-selected={index === activeIndex}
											aria-label={t("pages.home.newsAriaLabel", {
												index: String(index + 1),
												title: article.title,
											})}
											onClick={() => goTo(index)}
											className="group/dot flex h-11 min-w-6 cursor-pointer items-center justify-center px-1 focus-visible:outline-2 focus-visible:outline-primary"
										>
											<span
												aria-hidden="true"
												className={`block h-2.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${
													index === activeIndex
														? "w-8 bg-primary"
														: "w-2.5 bg-outline group-hover/dot:bg-text-muted"
												}`}
											/>
										</button>
									))}
								</div>
								<button
									type="button"
									onClick={goNext}
									aria-label={t("pages.home.newsNext")}
									className={ARROW_CLASSES}
								>
									<span className="material-symbols-outlined text-[24px]" aria-hidden="true">
										chevron_right
									</span>
								</button>
							</div>
						)}
					</section>
				)}
			</div>

			{selectedArticle && (
				<Dialog
					open
					onClose={() => setSelectedArticle(null)}
					title={selectedArticle.title}
					maxWidth="max-w-3xl"
				>
					<div className="max-h-[60vh] space-y-5 overflow-y-auto pr-2">
						{selectedArticle.imageUrl && (
							<img
								src={selectedArticle.imageUrl}
								alt={selectedArticle.title}
								className="aspect-video w-full rounded-lg object-cover"
							/>
						)}
						<p className="text-label text-primary">{formatNewsDate(selectedArticle.publishedAt)}</p>
						<HtmlContent html={selectedArticle.body} className="text-prose leading-7" />
						{selectedArticle.externalLink && (
							<a
								href={selectedArticle.externalLink}
								target="_blank"
								rel="noopener noreferrer"
								className="text-label inline-flex items-center gap-2 text-primary hover:text-primary-dark"
							>
								{t("pages.home.newsExternalLink")}
								<span className="material-symbols-outlined text-[16px]" aria-hidden="true">
									open_in_new
								</span>
							</a>
						)}
						<div>
							<Button variant="outline" onClick={() => setSelectedArticle(null)}>
								{t("common.close")}
							</Button>
						</div>
					</div>
				</Dialog>
			)}
		</section>
	);
}

const ARROW_CLASSES =
	"flex h-11 w-11 cursor-pointer items-center justify-center border border-outline bg-surface text-on-surface transition hover:bg-surface-dim focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

function CarouselSlide({
	article,
	onRead,
}: Readonly<{ article: NewsArticle; onRead: () => void }>) {
	return (
		<button
			type="button"
			aria-label={article.title}
			onClick={onRead}
			className="group grid w-full cursor-pointer grid-cols-1 gap-8 text-start md:grid-cols-2 md:items-center"
		>
			<NewsImage article={article} />
			<div className="flex flex-col gap-4">
				<span className="text-label text-primary">{formatNewsDate(article.publishedAt)}</span>
				<h3 className="font-display text-[28px] leading-tight text-on-surface transition group-hover:text-primary lg:text-[36px]">
					{article.title}
				</h3>
				<p className="text-body-lg text-text-muted">{article.summary}</p>
				<span className="text-label flex items-center gap-2 text-on-surface transition group-hover:text-primary">
					{t("pages.home.newsReadMore")}
					<span className="material-symbols-outlined text-[16px]" aria-hidden="true">
						east
					</span>
				</span>
			</div>
		</button>
	);
}

function NewsImage({ article }: Readonly<{ article: NewsArticle }>) {
	if (!article.imageUrl) {
		return (
			<div
				className="flex aspect-video w-full items-center justify-center overflow-hidden border border-outline bg-navy"
				aria-hidden="true"
			>
				<span className="font-display text-3xl text-white/40">ADCCA</span>
			</div>
		);
	}

	return (
		<div className="aspect-video w-full overflow-hidden border border-outline">
			<img
				src={article.imageUrl}
				alt=""
				className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
			/>
		</div>
	);
}
