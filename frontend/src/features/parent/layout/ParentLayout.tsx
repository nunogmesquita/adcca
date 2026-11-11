import { Navigate, Outlet, useNavigate } from "react-router";
import { clearParentVerificationToken, getParentVerificationToken } from "@/api/parentVerification";
import { type PanelNavItem, PanelShell } from "@/components/layout/PanelShell";
import { Button } from "@/components/ui";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { t } from "@/i18n";
import { shortName } from "@/utils/shortName";
import { ParentPortalProvider, useParentPortal } from "./ParentPortalContext";
import { ParentSessionGuard } from "./ParentSessionGuard";

export const PARENT_BASE = "/encarregado";
export const PARENT_LOGIN = "/login?perfil=encarregado";

const home: PanelNavItem = {
	to: PARENT_BASE,
	end: true,
	label: t("parent.layout.home"),
	icon: "home",
};
const children: PanelNavItem = {
	to: `${PARENT_BASE}/filhos`,
	label: t("parent.layout.children"),
	icon: "family_restroom",
};
const payments: PanelNavItem = {
	to: `${PARENT_BASE}/pagamentos`,
	label: t("parent.layout.payments"),
	icon: "receipt_long",
};
const agenda: PanelNavItem = {
	to: `${PARENT_BASE}/agenda`,
	label: t("parent.layout.agenda"),
	icon: "calendar_month",
};

const NAV: PanelNavItem[] = [
	home,
	children,
	payments,
	agenda,
	{ to: `${PARENT_BASE}/equipamentos`, label: t("parent.layout.equipment"), icon: "apparel" },
	{ to: `${PARENT_BASE}/ferias-e-colonias`, label: t("parent.layout.camps"), icon: "beach_access" },
	{ to: `${PARENT_BASE}/dados`, label: t("parent.layout.profile"), icon: "person" },
];

/** The parent portal's frame: the admin panel's shell, a phone tab bar and the parent's session. */
export function ParentLayout() {
	if (!getParentVerificationToken()) return <Navigate to={PARENT_LOGIN} replace />;
	return (
		<ThemeProvider>
			<ParentPortalProvider
				loading={<p className="p-6 text-sm text-text-light">{t("common.loading")}</p>}
				error={(retry) => (
					<div className="space-y-3 p-6 text-sm text-text-light">
						<p>{t("parent.common.loadError")}</p>
						<Button variant="outline" onClick={retry}>
							{t("parent.common.retry")}
						</Button>
					</div>
				)}
			>
				<ParentShell />
			</ParentPortalProvider>
		</ThemeProvider>
	);
}

function ParentShell() {
	const { me } = useParentPortal();
	const navigate = useNavigate();
	return (
		<PanelShell
			orgName={t("admin.layout.orgName")}
			roleLabel={t("parent.layout.roleLabel")}
			userName={shortName(me.name)}
			nav={NAV}
			tabs={[home, children, payments, agenda]}
			footerLinks={[{ to: `${PARENT_BASE}/dados`, label: t("parent.layout.profile") }]}
			onLogout={() => {
				clearParentVerificationToken();
				navigate(PARENT_LOGIN, { replace: true });
			}}
			logoutLabel={t("parent.layout.logout")}
		>
			<ParentSessionGuard />
			<Outlet />
		</PanelShell>
	);
}
