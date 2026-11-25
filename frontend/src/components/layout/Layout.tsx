import { Suspense } from "react";
import { Outlet } from "react-router";
import { PageLoading } from "@/components/ui/PageLoading";
import { Footer } from "./Footer";
import { Header } from "./Header";

export function Layout() {
	return (
		<div className="public-site flex min-h-screen flex-col">
			<Header />
			<main className="flex-1 pt-20">
				<Suspense fallback={<PageLoading />}>
					<Outlet />
				</Suspense>
			</main>
			<Footer />
		</div>
	);
}
