import { useEffect, useState } from "react";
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

	const featured = articles[activeIndex];
	const secondaryArticles = articles.filter((_, index) => index !== activeIndex).slice(0, 3);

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
					<div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
						<article
							data-testid="featured-news"
							className="lg:col-span-8"
							onMouseEnter={() => setPaused(true)}
							onMouseLeave={() => setPaused(false)}
							onFocus={() => setPaused(true)}
							onBlur={() => setPaused(false)}
						>
							<button
								type="button"
								aria-label={featured.title}
								onClick={() => setSelectedArticle(featured)}
								className="group block w-full cursor-pointer text-left"
							>
								<NewsImage article={featured} large />
								<div className="mt-6 flex flex-col gap-3">
									<span className="text-label-caps text-primary">
										{formatNewsDate(featured.publishedAt)}
									</span>
									<h3 className="font-display text-[36px] leading-tight text-on-surface transition group-hover:text-primary lg:text-[40px]">
										{featured.title}
									</h3>
									<p className="text-body-lg text-text-muted">{featured.summary}</p>
									<span className="text-label-caps flex items-center gap-2 text-on-surface transition group-hover:text-primary">
										{t("pages.home.newsReadMore")}
										<span className="material-symbols-outlined text-[16px]">east</span>
									</span>
								</div>
							</button>
						</article>

						{secondaryArticles.length > 0 && (
							<div className="flex flex-col gap-8 lg:col-span-4 lg:border-l lg:border-outline lg:pl-6">
								{secondaryArticles.map((article) => (
									<article key={article.id} data-testid="secondary-news">
										<button
											type="button"
											aria-label={article.title}
											onClick={() => setSelectedArticle(article)}
											className="group flex w-full cursor-pointer flex-col gap-3 text-left"
										>
											<NewsImage article={article} />
											<span className="text-label-caps text-primary">
												{formatNewsDate(article.publishedAt)}
											</span>
											<h4 className="text-headline-lg text-[20px] leading-tight text-on-surface transition group-hover:text-primary">
												{article.title}
											</h4>
											<p className="text-body-md text-text-muted">{article.summary}</p>
										</button>
									</article>
								))}
							</div>
						)}
					</div>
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

function NewsImage({
	article,
	large = false,
}: Readonly<{ article: NewsArticle; large?: boolean }>) {
	const containerClass = large
		? "relative aspect-video w-full overflow-hidden border border-outline"
		: "aspect-video w-full overflow-hidden border border-outline";

	if (!article.imageUrl) {
		return (
			<div
				className={`${containerClass} flex items-center justify-center bg-navy`}
				aria-hidden="true"
			>
				<span className="font-display text-3xl text-white/40">ADCCA</span>
			</div>
		);
	}

	return (
		<div className={containerClass}>
			<img
				src={article.imageUrl}
				alt=""
				className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
			/>
		</div>
	);
}
