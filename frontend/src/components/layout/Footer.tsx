import type { ReactNode } from "react";
import { FaFacebook, FaInstagram, FaYoutube } from "react-icons/fa";
import { Link } from "react-router";
import { Crest } from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { pt, t } from "@/i18n";
import { telUrl, whatsAppUrl } from "@/utils/contactLinks";
import { isNavGroup, mainNavigation, type NavItem } from "./navigation";

const SOCIAL_LINKS = [
	{ href: "https://www.facebook.com/ADCCA", label: "Facebook", icon: <FaFacebook /> },
	{ href: "https://www.instagram.com/adcca_oficial/", label: "Instagram", icon: <FaInstagram /> },
	{
		href: "https://www.youtube.com/channel/UC06sguMNY6tsRohMdsuBLCQ",
		label: "YouTube",
		icon: <FaYoutube />,
	},
] as const;

export function Footer() {
	const { season } = useActiveSeason();
	const navigation = mainNavigation(season ?? "");
	const clubLinks = navigation.filter((entry): entry is NavItem => !isNavGroup(entry));
	const groups = navigation.filter(isNavGroup);
	const { activityAddress, email, phone1 } = pt.pages.contacts;

	return (
		<footer className="bg-navy text-white">
			<div className="container grid grid-cols-2 gap-x-6 gap-y-10 py-14 lg:grid-cols-[1.4fr_repeat(5,1fr)] lg:gap-x-10">
				{/* Club */}
				<div className="col-span-2 flex flex-col gap-5 lg:col-span-1">
					<Link to="/" className="w-fit" aria-label={t("navigation.home")}>
						<Crest className="h-14 w-auto" size={56} />
					</Link>
					<p className="text-body-sm max-w-xs text-white/70">{t("pages.home.heroDescription")}</p>
					<ul className="flex gap-2">
						{SOCIAL_LINKS.map((link) => (
							<li key={link.label}>
								<a
									href={link.href}
									target="_blank"
									rel="noopener noreferrer"
									aria-label={link.label}
									className="flex h-11 w-11 items-center justify-center border border-white/20 text-[18px] text-white/80 transition hover:border-secondary hover:text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
								>
									{link.icon}
								</a>
							</li>
						))}
					</ul>
				</div>

				<FooterColumn title={t("footer.club")}>
					{clubLinks.map((item) => (
						<FooterLink key={item.to} to={item.to}>
							{item.label}
						</FooterLink>
					))}
					<FooterLink to="/trabalhar-connosco">{t("footer.recruitment")}</FooterLink>
				</FooterColumn>

				{groups.map((group) => (
					<FooterColumn key={group.label} title={group.label}>
						{group.items.map((item) => (
							<FooterLink key={item.to} to={item.to}>
								{item.label}
							</FooterLink>
						))}
					</FooterColumn>
				))}

				<FooterColumn title={t("footer.contactTitle")}>
					<FooterLink to={telUrl(phone1)} icon="call">
						{phone1}
					</FooterLink>
					<FooterLink to={whatsAppUrl(phone1)} icon="chat">
						{t("components.contactForm.whatsApp")}
					</FooterLink>
					<FooterLink to={`mailto:${email}`} icon="mail">
						{email}
					</FooterLink>
					<li className="text-body-sm flex gap-2 py-2 text-white/70">
						<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
							location_on
						</span>
						<span>{activityAddress}</span>
					</li>
				</FooterColumn>
			</div>

			<div className="border-t border-white/10">
				<div className="container flex flex-col gap-2 py-5 text-white/50 sm:flex-row sm:items-center sm:justify-between">
					<p className="text-body-sm">
						{t("footer.copyright", { year: new Date().getFullYear() })}
					</p>
					<div className="flex flex-wrap gap-x-6">
						<Link
							to="/login?perfil=encarregado"
							className="text-body-sm w-fit py-2 underline-offset-4 transition hover:text-white hover:underline"
						>
							{t("footer.parentPortal")}
						</Link>
						<Link
							to="/login"
							className="text-body-sm w-fit py-2 underline-offset-4 transition hover:text-white hover:underline"
						>
							{t("navigation.login")}
						</Link>
					</div>
				</div>
			</div>
		</footer>
	);
}

function FooterColumn({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
	return (
		<nav aria-label={title} className="flex flex-col gap-2">
			<h2 className="text-label text-secondary">{title}</h2>
			<ul className="flex flex-col">{children}</ul>
		</nav>
	);
}

const EXTERNAL = /^(https?:|mailto:|tel:)/;

function FooterLink({
	to,
	icon,
	children,
}: Readonly<{ to: string; icon?: string; children: ReactNode }>) {
	const className =
		"text-body-sm flex min-h-10 items-center gap-2 [overflow-wrap:anywhere] text-white/80 transition hover:text-white hover:underline underline-offset-4";
	const content = (
		<>
			{icon && (
				<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
					{icon}
				</span>
			)}
			{children}
		</>
	);

	return (
		<li>
			{EXTERNAL.test(to) ? (
				<a
					href={to}
					className={className}
					{...(to.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
				>
					{content}
				</a>
			) : (
				<Link to={to} className={className}>
					{content}
				</Link>
			)}
		</li>
	);
}
