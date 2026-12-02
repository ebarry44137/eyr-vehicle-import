import { useEffect, useRef } from "react";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

function trafficSource(referrer) {
  if (!referrer) return "directo";
  try {
    const url = new URL(referrer);
    const host = url.hostname;
    if (url.origin === window.location.origin || /(^|\.)eyrsolutionsgt\.com$/.test(host)) return "interno";
    if (/(^|\.)google\.(com|com\.gt|[a-z]{2})$/.test(host)) return "google";
    if (/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(host)) return "facebook";
    if (/(^|\.)instagram\.com$/.test(host)) return "instagram";
    if (/(^|\.)tiktok\.com$/.test(host)) return "tiktok";
  } catch {
    return "otro";
  }
  return "otro";
}

export async function recordSiteEvent(page, event, source = "") {
  try {
    await fetch(`${url}/rest/v1/rpc/eyr_record_site_event`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ p_page: page, p_event: event, p_source: source }),
      keepalive: true,
    });
  } catch {
    // Statistics must never interrupt navigation or contact actions.
  }
}

export function useSiteStatistics(siteMode) {
  const previous = useRef(null);
  useEffect(() => {
    if (previous.current === siteMode) return;
    const source = previous.current === null ? trafficSource(document.referrer) : "interno";
    previous.current = siteMode;
    const page = siteMode === "landing" && window.location.pathname === "/" ? "portada"
      : siteMode === "public" ? "cotizador" : null;
    if (page) void recordSiteEvent(page, "visita", source);
  }, [siteMode]);
}

export function trackPublicLink(page, event) {
  const link = event.target.closest?.("a[href]");
  if (!link) return;
  const url = new URL(link.href);
  if (url.origin === window.location.origin && url.pathname === "/cotizador") {
    void recordSiteEvent(page, "cotizar");
  } else if (["wa.me", "api.whatsapp.com", "web.whatsapp.com"].includes(url.hostname)) {
    void recordSiteEvent(page, "whatsapp");
  } else if (["www.tiktok.com", "tiktok.com"].includes(url.hostname)) {
    void recordSiteEvent(page, "tiktok");
  }
}
