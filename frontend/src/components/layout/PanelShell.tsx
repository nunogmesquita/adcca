import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { FestiveCrest } from "@/components/festive";
import { ErrorToast, Icon, SuccessToast, ThemeToggle } from "@/components/ui";
import { useFestivity } from "@/hooks/useFestivity";
import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import { BackToTop } from "./BackToTop";

export interface PanelNavLeaf {
	to: string;
	label: string;
	end?: boolean;
}

export interface PanelNavItem extends PanelNavLeaf {
	/** Material Symbols name, shown in the icon rail and the phone tab bar. */
	icon: string;
	/** Sub-links shown under the item in the full sidebar and the phone menu. */
	children?: PanelNavLeaf[];
}

interface PanelShellProps {
	roleLabel: string;
	userName?: string;
	/** Everything in the sidebar and the phone menu. */
	nav: PanelNavItem[];
	/** The few destinations kept in the phone's bottom bar. Left out, phones use the menu only. */
	tabs?: PanelNavItem[];
	/** A last tab that opens the full menu, for panels with more destinations than fit the bar. */
	moreTab?: { label: string; icon?: string };
	/** Account links shown under the navigation. */
	footerLinks: PanelNavLeaf[];
	onLogout: () => void;
	logoutLabel: string;
	orgName: string;
	/** Offered to people who may use both panels. */
	switchPanel?: PanelNavLeaf;
	topBarActions?: ReactNode;
	/** Shown above the page, for example a missing-season warning. */
	banner?: ReactNode;
	children: ReactNode;
}

const NARROW_VIEWPORT = "(max-width: 1023px)";

function startsCollapsed(): boolean {
	return typeof window !== "undefined" && typeof window.matchMedia === "function"
		? window.matchMedia(NARROW_VIEWPORT).matches
		: false;
}

const linkClasses = (isActive: boolean) =>
	`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? "bg-primary/10 text-primary" : "text-text hover:bg-bg-light"}`;

/**
 * Frame shared by the three signed-in portals: admin, coach (treinador) and parent (encarregado).
 *
 * - Laptop: a sidebar with labels that collapses to an icon rail; tablets start collapsed.
 * - Phone: a top bar with a menu button that opens the full navigation, plus an optional bottom
 *   tab bar with the main destinations.
 * - The page area can shrink (`min-w-0`), so a wide table scrolls inside its own container instead
 *   of widening the page.
 */
export function PanelShell({
	roleLabel,
	userName,
	nav,
	tabs,
	moreTab,
	footerLinks,
	onLogout,
	logoutLabel,
	orgName,
	switchPanel,
	topBarActions,
	banner,
	children,
}: Readonly<PanelShellProps>) {
	const [collapsed, setCollapsed] = useState(startsCollapsed);
	const [menuOpen, setMenuOpen] = useState(false);
	const { pathname } = useLocation();

	// biome-ignore lint/correctness/useExhaustiveDependencies: close the phone menu after navigating
	useEffect(() => {
		setMenuOpen(false);
	}, [pathname]);

	const hasTabs = !!tabs?.length;
	const festivity = useFestivity();

	return (
		<div className="flex min-h-screen">
			<ErrorToast />
			<SuccessToast />
			<aside
				className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 md:flex ${collapsed ? "w-14" : "w-56"}`}
			>
				<button
					type="button"
					onClick={() => setCollapsed(!collapsed)}
					aria-label={collapsed ? t("common.panel.expand") : t("common.panel.collapse")}
					aria-expanded={!collapsed}
					className="absolute -right-3 top-6 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-text-light shadow-sm hover:text-primary"
				>
					<Icon name={collapsed ? "chevron_right" : "chevron_left"} size={16} />
				</button>

				<div className={`flex-1 overflow-y-auto ${collapsed ? "px-2 py-5" : "p-5"}`}>
					<Brand orgName={orgName} roleLabel={roleLabel} userName={userName} compact={collapsed} />
					<nav aria-label={t("common.panel.navLabel")} className="space-y-1">
						{nav.map((item) => (
							<SidebarItem key={item.to} item={item} compact={collapsed} />
						))}
					</nav>
				</div>

				{!collapsed && (
					<AccountLinks
						links={footerLinks}
						switchPanel={switchPanel}
						onLogout={onLogout}
						logoutLabel={logoutLabel}
						className="border-t border-border p-4"
					/>
				)}
			</aside>

			<div className="flex min-w-0 flex-1 flex-col bg-bg-light">
				<header className="flex h-12 items-center gap-2 border-b border-border bg-surface px-3 md:h-10 md:justify-end md:px-6">
					<button
						type="button"
						onClick={() => setMenuOpen(true)}
						aria-label={t("common.panel.menuOpen")}
						className="flex h-11 w-11 cursor-pointer items-center justify-center text-text hover:bg-bg-light md:hidden"
					>
						<Icon name="menu" size={24} />
					</button>
					<FestiveCrest festivity={festivity} size={28} className="md:hidden">
						<img src="/images/logo-adcca.png" alt="ADCCA" className="h-7 w-auto md:hidden" />
					</FestiveCrest>
					<div className="ml-auto flex items-center gap-3">
						{topBarActions}
						<ThemeToggle />
					</div>
				</header>

				<main className={`flex-1 p-4 sm:p-6 lg:p-8 ${hasTabs ? "pb-24 md:pb-6 lg:pb-8" : ""}`}>
					{banner}
					{children}
				</main>
				<BackToTop />
			</div>

			{hasTabs && (
				<nav
					aria-label={t("common.panel.tabsLabel")}
					className="fixed inset-x-0 bottom-0 z-30 grid border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
					style={{
						gridTemplateColumns: `repeat(${tabs.length + (moreTab ? 1 : 0)}, minmax(0, 1fr))`,
					}}
				>
					{tabs.map((tab) => (
						<NavLink
							key={tab.to}
							to={tab.to}
							end={tab.end}
							className={({ isActive }) =>
								`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${isActive ? "text-primary" : "text-text-light"}`
							}
						>
							<Icon name={tab.icon} size={22} />
							{tab.label}
						</NavLink>
					))}
					{moreTab && (
						<button
							type="button"
							onClick={() => setMenuOpen(true)}
							className="flex min-h-14 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-text-light transition"
						>
							<Icon name={moreTab.icon ?? "menu"} size={22} />
							{moreTab.label}
						</button>
					)}
				</nav>
			)}

			<DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
				<DialogPrimitive.Portal>
					<DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/50 md:hidden" />
					<DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-surface shadow-xl md:hidden">
						<DialogPrimitive.Title className="sr-only">
							{t("common.panel.navLabel")}
						</DialogPrimitive.Title>
						<DialogPrimitive.Description className="sr-only">{orgName}</DialogPrimitive.Description>
						<div className="flex items-start justify-between gap-2 p-5 pb-0">
							<Brand orgName={orgName} roleLabel={roleLabel} userName={userName} />
							<DialogPrimitive.Close
								aria-label={t("common.panel.menuClose")}
								className="-mr-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-light hover:bg-bg-light"
							>
								<Icon name="close" size={24} />
							</DialogPrimitive.Close>
						</div>
						<nav
							aria-label={t("common.panel.navLabel")}
							className="flex-1 space-y-1 overflow-y-auto px-5"
						>
							{nav.map((item) => (
								<SidebarItem key={item.to} item={item} />
							))}
						</nav>
						<AccountLinks
							links={footerLinks}
							switchPanel={switchPanel}
							onLogout={onLogout}
							logoutLabel={logoutLabel}
							className="border-t border-border p-5"
						/>
					</DialogPrimitive.Content>
				</DialogPrimitive.Portal>
			</DialogPrimitive.Root>
		</div>
	);
}

function Brand({
	orgName,
	roleLabel,
	userName,
	compact,
}: Readonly<{ orgName: string; roleLabel: string; userName?: string; compact?: boolean }>) {
	const festivity = useFestivity();
	return (
		<div className={`mb-6 flex items-center gap-3 ${compact ? "justify-center" : ""}`}>
			<FestiveCrest festivity={festivity} size={compact ? 32 : 40} className="shrink-0">
				<img
					src="/images/logo-adcca.png"
					alt="ADCCA"
					className={`w-auto shrink-0 ${compact ? "h-8" : "h-10"}`}
				/>
			</FestiveCrest>
			{!compact && (
				<div>
					<p className="text-[11px] font-semibold leading-tight text-on-surface">{orgName}</p>
					<p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-text-light">
						{roleLabel}
						{/* First and last name only: a full name wraps the brand onto extra lines. */}
						{userName ? ` · ${shortName(userName)}` : ""}
					</p>
				</div>
			)}
		</div>
	);
}

function SidebarItem({ item, compact }: Readonly<{ item: PanelNavItem; compact?: boolean }>) {
	const link = (
		<NavLink
			to={item.to}
			end={item.end ?? !!item.children}
			title={compact ? item.label : undefined}
			aria-label={compact ? item.label : undefined}
			className={({ isActive }) =>
				`${linkClasses(isActive)} ${compact ? "justify-center px-0" : ""}`
			}
		>
			<Icon name={item.icon} />
			{!compact && item.label}
		</NavLink>
	);

	if (compact || !item.children?.length) return link;

	return (
		<div>
			{link}
			<div className="ml-3 space-y-1 border-l border-border pl-2">
				{item.children.map((child) => (
					<NavLink
						key={child.to}
						to={child.to}
						end={child.end}
						className={({ isActive }) => linkClasses(isActive)}
					>
						{child.label}
					</NavLink>
				))}
			</div>
		</div>
	);
}

function AccountLinks({
	links,
	switchPanel,
	onLogout,
	logoutLabel,
	className,
}: Readonly<{
	links: PanelNavLeaf[];
	switchPanel?: PanelNavLeaf;
	onLogout: () => void;
	logoutLabel: string;
	className: string;
}>) {
	return (
		<div className={className}>
			{switchPanel && (
				<Link
					to={switchPanel.to}
					className="block text-xs font-semibold text-primary hover:underline"
				>
					{switchPanel.label}
				</Link>
			)}
			{links.map((link) => (
				<Link
					key={link.to}
					to={link.to}
					className="mt-2 block text-xs font-medium text-text-light transition hover:text-primary"
				>
					{link.label}
				</Link>
			))}
			<button
				type="button"
				onClick={onLogout}
				className="mt-2 cursor-pointer text-xs font-medium text-primary hover:underline"
			>
				{logoutLabel}
			</button>
		</div>
	);
}
