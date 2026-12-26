import { Season } from "./modules/settings/Season";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import ImporterPortalPage from "./modules/importer-portal/ImporterPortalPage.jsx";
// EYR-USA-V39.9.19.1
import UsaYardPage from "./modules/usa-yard/UsaYardPage.jsx";

const PublicQuoteVerification = lazy(() => import("./modules/quote-verification/PublicQuoteVerification.jsx"));
const isQuoteVerification = window.location.pathname.replace(/\/+$/, "") === "/verificar-cotizacion";
const PublicDispatchPhotos = lazy(() => import("./modules/operation-files/PublicDispatchPhotos.jsx"));
const isDispatchGallery = window.location.pathname.replace(/\/+$/, "") === "/fotos-despacho";
const WebAssistant = lazy(() => import("./modules/web-assistant/WebAssistant.jsx").then(m => ({default:m.WebAssistant})));
const SellerInbox = lazy(() => import("./modules/web-assistant/WebAssistant.jsx").then(m => ({default:m.SellerInbox})));
const path = window.location.pathname.replace(/\/+$/, "") || "/";
const isAssistant = path === "/asistente";
const isSellerInbox = path === "/vendedores";
const isClientPortal = window.location.pathname.startsWith("/portal");
const isUsaYard = window.location.pathname === "/usa" || window.location.pathname.startsWith("/usa/");

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Season />
    {isSellerInbox ? (
      <Suspense fallback={<p role="status">Cargando bandeja…</p>}><SellerInbox /></Suspense>
    ) : isAssistant ? (
      <Suspense fallback={<p role="status">Cargando asistente…</p>}><WebAssistant standalone /></Suspense>
    ) : isQuoteVerification ? (
      <Suspense fallback={<p role="status">Cargando verificación…</p>}>
        <PublicQuoteVerification />
      </Suspense>
    ) : isDispatchGallery ? (
      <Suspense fallback={<p role="status">Cargando fotos…</p>}>
        <PublicDispatchPhotos />
      </Suspense>
    ) : isUsaYard ? <UsaYardPage standalone /> : isClientPortal ? <ImporterPortalPage /> : <App />}
    {!isAssistant && !isSellerInbox && !isClientPortal && !isUsaYard && !/^\/app(?:\/|$)/.test(path) && (
      <Suspense fallback={null}><WebAssistant /></Suspense>
    )}
  </StrictMode>,
);
