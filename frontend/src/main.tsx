import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import { AuthProvider } from "./auth/AuthContext";
import { IdleSessionGuard } from "./auth/IdleSessionGuard";
import { TokenProviderInit } from "./auth/TokenProviderInit";
import { ScrollToTop } from "./components/ScrollToTop";
import "./styles/global.css";
import { installGlobalErrorReporting } from "./utils/clientErrors";

installGlobalErrorReporting();

createRoot(document.getElementById("root") as HTMLElement).render(
	<StrictMode>
		<BrowserRouter>
			<ScrollToTop />
			<AuthProvider>
				<TokenProviderInit />
				<IdleSessionGuard />
				<App />
			</AuthProvider>
		</BrowserRouter>
	</StrictMode>,
);
