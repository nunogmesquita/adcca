import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPublicNews, type NewsArticle } from "@/api/news";
import { Button, Dialog } from "@/components/ui";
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
	const touchStartX = useRef<number | null>(null);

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
		if (articles.length < 2 || paused) return;
		const timer = window.setInterval(() => {
			setActiveIndex((current) => (current + 1) % articles.length);
		}, AUTO_ROTATE_MS);
		return () => window.clearInterval(timer);
	}, [articles.length, paused]);

	const goTo = useCallback((index: number) => {
		setActiveIndex(index);
	}, []);

	const goNext = useCallback(() => {
		setActiveIndex((current) => (current + 1) % articles.length);
	}, [articles.length]);

	const goPrev = useCallback(() => {
		setActiveIndex((current) => (current - 1 + articles.length) % articles.length);
	}, [articles.length]);

	const handleTouchStart = (e: React.TouchEvent) => {
		const touch = e.touches[0];
		if (touch) touchStartX.current = touch.clientX;
	};

	const handleTouchEnd = (e: React.TouchEvent) => {
		if (touchStartX.current === null) return;
		const touch = e.changedTouches[0];
		if (!touch) return;
		const diff = touchStartX.current - touch.clientX;
		if (Math.abs(diff) > 50) {
			if (diff > 0) goNext();
			else goPrev();
		}
		touchStartX.current = null;
	};

	const featured = articles[activeIndex];

	return (
		<section className="bg-surface py-20">
			<div className="container">
				<div className="mb-12 border-b border-outline pb-6">
					<span className="text-label-caps text-primary">{t("pages.home.newsLabel")}</span>
					<h2 className="text-headline-xl mt-1 text-on-surface">{t("pages.home.newsTitle")}</h2>
				</div>

				{loading && <p className="text-body-md text-text-muted">{t("pages.home.newsLoading")}</p>}
				{error && <p className="text-body-md text-red-600">{t("pages.home.newsError")}</p>}
				{!loading && !error && articles.length === 0 && (
					<p className="text-body-md text-text-muted">{t("pages.home.newsEmpty")}</p>
				)}

				{featured && (
					<section
						aria-label={t("pages.home.newsTitle")}
						className="relative"
						onMouseEnter={() => setPaused(true)}
						onMouseLeave={() => setPaused(false)}
						onFocus={() => setPaused(true)}
						onBlur={() => setPaused(false)}
						onTouchStart={handleTouchStart}
						onTouchEnd={handleTouchEnd}
					>
						{/* Carousel content */}
						<div className="relative overflow-hidden">
							<div
								className="flex transition-transform duration-500 ease-in-out"
								style={{ transform: `translateX(-${activeIndex * 100}%)` }}
							>
								{articles.map((article) => (
									<div
										key={article.id}
										className="w-full shrink-0"
										aria-hidden={article.id !== featured.id}
									>
										<CarouselSlide article={article} onRead={() => setSelectedArticle(article)} />
									</div>
								))}
							</div>
						</div>

						{/* Navigation arrows */}
						{articles.length > 1 && (
							<>
								<button
									type="button"
									onClick={goPrev}
									aria-label="Notícia anterior"
									className="absolute left-0 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 shadow-md backdrop-blur-sm transition hover:bg-white hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:-left-4"
								>
									<span className="material-symbols-outlined text-[24px] leading-none text-on-surface">
										chevron_left
									</span>
								</button>
								<button
									type="button"
									onClick={goNext}
									aria-label="Próxima notícia"
									className="absolute right-0 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/90 shadow-md backdrop-blur-sm transition hover:bg-white hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:-right-4"
								>
									<span className="material-symbols-outlined text-[24px] leading-none text-on-surface">
										chevron_right
									</span>
								</button>
							</>
						)}

						{/* Dot indicators */}
						{articles.length > 1 && (
							<div
								className="mt-8 flex items-center justify-center gap-2"
								role="tablist"
								aria-label="Navegação de notícias"
							>
								{articles.map((article, index) => (
									<button
										key={article.id}
										type="button"
										role="tab"
										aria-selected={index === activeIndex}
										aria-label={`Notícia ${index + 1}: ${article.title}`}
										onClick={() => goTo(index)}
										className={`h-2.5 rounded-full transition-all duration-300 ${
											index === activeIndex
												? "w-8 bg-primary"
												: "w-2.5 bg-gray-300 hover:bg-gray-400"
										}`}
									/>
								))}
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
						<p className="text-label-caps text-primary">
							{formatNewsDate(selectedArticle.publishedAt)}
						</p>
						<p className="whitespace-pre-wrap text-body-md leading-7 text-on-surface">
							{selectedArticle.body}
						</p>
						{selectedArticle.externalLink && (
							<a
								href={selectedArticle.externalLink}
								target="_blank"
								rel="noopener noreferrer"
								className="text-label-caps inline-flex items-center gap-2 text-primary hover:text-primary-dark"
							>
								{t("pages.home.newsExternalLink")}
								<span className="material-symbols-outlined text-[16px]">open_in_new</span>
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

function CarouselSlide({
	article,
	onRead,
}: Readonly<{ article: NewsArticle; onRead: () => void }>) {
	return (
		<button
			type="button"
			aria-label={article.title}
			onClick={onRead}
			className="group grid w-full cursor-pointer grid-cols-1 gap-8 text-left md:grid-cols-2 md:items-center"
		>
			<NewsImage article={article} />
			<div className="flex flex-col gap-4">
				<span className="text-label-caps text-primary">{formatNewsDate(article.publishedAt)}</span>
				<h3 className="font-display text-[28px] leading-tight text-on-surface transition group-hover:text-primary lg:text-[36px]">
					{article.title}
				</h3>
				<p className="text-body-lg text-text-muted">{article.summary}</p>
				<span className="text-label-caps flex items-center gap-2 text-on-surface transition group-hover:text-primary">
					{t("pages.home.newsReadMore")}
					<span className="material-symbols-outlined text-[16px]">east</span>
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
