import type React from "react";
import {useState} from "react";
import {Link, NavLink, Outlet} from "react-router-dom";
import {useAuth} from "@/auth/AuthContext";

export function AdminLayout() {
    const {user, logout} = useAuth();
    const [collapsed, setCollapsed] = useState(false);

    return (
        <div className="flex min-h-screen">
            {/* Sidebar */}
            <aside
                className={`sticky top-0 h-screen flex flex-col border-r border-border bg-white transition-all duration-200 ${collapsed ? "w-12" : "w-56"}`}
            >
                {/* Toggle button */}
                <button
                    type="button"
                    onClick={() => setCollapsed(!collapsed)}
                    className="absolute -right-3 top-6 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-border bg-white text-xs text-text-light shadow-sm hover:text-primary"
                >
                    {collapsed ? "›" : "‹"}
                </button>

                <div className={`flex-1 overflow-y-auto p-5 ${collapsed ? "hidden" : ""}`}>
                    <div className="mb-6 flex items-center gap-3">
                        <img src="/images/logo-adcca.png" alt="ADCCA" className="h-10 w-auto shrink-0"/>
                        <div>
                            <p className="text-[11px] font-semibold leading-tight text-gray-800">
                                Associação Desportiva do Colégio das Caldinhas
                            </p>
                            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-text-light">
                                Admin{user?.name ? ` · ${user.name}` : ""}
                            </p>
                        </div>
                    </div>

                    <nav className="space-y-1">
                        <SidebarLink to="/admin" end label="Dashboard"/>
                        <SidebarSection label="Atletas" to="/admin/atletas">
                            <SidebarLink to="/admin/encarregados-educacao" label="EE"/>
                            <SidebarLink to="/admin/equipas" label="Equipas"/>
                            <SidebarLink to="/admin/aniversarios" label="Aniversários"/>
                            <SidebarLink to="/admin/equipamentos" label="Equipamentos"/>
                        </SidebarSection>
                        <SidebarSection label="Atividades" to="/admin/atividades">
                            <SidebarLink to="/admin/inscricoes" label="Inscrições"/>
                            <SidebarLink to="/admin/horarios" label="Horários"/>
                        </SidebarSection>
                        <SidebarLink to="/admin/equipa-tecnica" label="Equipa Técnica"/>
                        <SidebarLink to="/admin/financeiro" label="Financeiro"/>
                    </nav>
                </div>

                <div className={`mt-auto border-t border-border p-4 ${collapsed ? "hidden" : ""}`}>
                    <p className="text-xs text-text-light truncate">{user?.email}</p>
                    <Link
                        to="/admin/configuracoes"
                        className="mt-2 block text-xs font-medium text-text-light hover:text-primary transition"
                    >
                        Configurações
                    </Link>
                    <Link
                        to="/admin/perfil"
                        className="mt-2 block text-xs font-medium text-text-light hover:text-primary transition"
                    >
                        O meu perfil
                    </Link>
                    <button
                        type="button"
                        onClick={logout}
                        className="mt-2 text-xs font-medium text-primary hover:underline cursor-pointer"
                    >
                        Terminar sessão
                    </button>
                </div>
            </aside>

            {/* Main content */}
            <main className="flex-1 overflow-y-auto bg-bg-light p-8">
                <Outlet/>
            </main>
        </div>
    );
}

function SidebarLink({
                         to,
                         label,
                         end,
                         indent,
                     }: Readonly<{
    to: string;
    label: string;
    end?: boolean;
    indent?: boolean;
}>) {
    return (
        <NavLink
            to={to}
            end={end}
            className={({isActive}) =>
                `block rounded-lg px-3 py-2 text-sm font-medium transition ${indent ? "pl-6" : ""} ${isActive ? "bg-primary/10 text-primary" : "text-text hover:bg-bg-light"}`
            }
        >
            {label}
        </NavLink>
    );
}

function SidebarSection({
                            label,
                            to,
                            children,
                        }: Readonly<{
    label: string;
    to: string;
    children: React.ReactNode;
}>) {
    return (
        <div>
            <SidebarLink to={to} label={label}/>
            <div className="ml-3 border-l border-border pl-2 space-y-1">{children}</div>
        </div>
    );
}
