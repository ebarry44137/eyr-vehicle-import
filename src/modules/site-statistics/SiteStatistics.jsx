import { useEffect, useState } from "react";
import "./site-statistics.css";

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guatemala" });
const numberFormat = new Intl.NumberFormat("es-GT");
const eventLabels = { visita: "Visitas", whatsapp: "Clics en WhatsApp", cotizar: "Clics hacia el cotizador", tiktok: "Clics al perfil de TikTok" };
const sourceLabels = { directo: "Directo o sin referencia", interno: "Navegación en EyR", google: "Google", facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", otro: "Otros sitios" };
const pageLabels = { portada: "Portada", cotizador: "Cotizador público" };

export default function SiteStatistics({ supabase }) {
  const [range, setRange] = useState(() => ({
    from: dayFormat.format(Date.now() - 6 * 86400000),
    to: dayFormat.format(Date.now()),
  }));
  const [page, setPage] = useState("");
  const [result, setResult] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const valid = range.from && range.to && range.from <= range.to &&
    Date.parse(range.to) - Date.parse(range.from) <= 365 * 86400000;
  const queryKey = JSON.stringify([range.from, range.to, refresh]);

  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    async function readStatistics() {
      try {
        const { data, error } = await supabase.rpc("eyr_read_site_statistics", {
          p_from: range.from,
          p_to: range.to,
        }).abortSignal(controller.signal);
        if (error) throw error;
        if (!controller.signal.aborted) setResult({ key: queryKey, rows: data ?? [] });
      } catch {
        if (!controller.signal.aborted) setResult({ key: queryKey, error: true });
      }
    }
    void readStatistics();
    return () => controller.abort();
  }, [supabase, range.from, range.to, queryKey, valid]);

  const current = result?.key === queryKey ? result : null;
  const filtered = (current?.rows ?? []).filter(row => !page || page === row.page);
  const totals = { visita: 0, whatsapp: 0, cotizar: 0, tiktok: 0 };
  const sources = {};
  const pages = {};
  const daily = {};
  for (const row of filtered) {
    const count = Number(row.total);
    totals[row.event] += count;
    if (row.event === "visita") {
      sources[row.source] = (sources[row.source] ?? 0) + count;
      pages[row.page] = (pages[row.page] ?? 0) + count;
      daily[row.day] = (daily[row.day] ?? 0) + count;
    }
  }

  return (
    <section className="site-statistics" aria-labelledby="site-statistics-title">
      <h1 id="site-statistics-title">Estadísticas web</h1>
      <p>Tráfico y actividad en las páginas públicas de EyR.</p>
      <div className="site-statistics-filters">
        <label>Desde <input type="date" value={range.from} onChange={e => setRange({ ...range, from: e.target.value })} /></label>
        <label>Hasta <input type="date" value={range.to} onChange={e => setRange({ ...range, to: e.target.value })} /></label>
        <label>Página <select value={page} onChange={e => setPage(e.target.value)}>
          <option value="">Todas</option>
          {Object.entries(pageLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <button type="button" disabled={!valid || !current} onClick={() => setRefresh(value => value + 1)}>Actualizar</button>
      </div>
      {!valid ? <p role="alert">Seleccioná un período válido de hasta 366 días.</p>
        : !current ? <p role="status">Cargando estadísticas…</p>
        : current.error ? <p role="alert">No se pudieron cargar las estadísticas. Intentá actualizar.</p>
        : <>
          <div className="site-statistics-cards">
            {Object.entries(eventLabels).map(([key, label]) => (
              <article key={key}><h2>{label}</h2><strong>{numberFormat.format(totals[key])}</strong></article>
            ))}
          </div>
          <div className="site-statistics-details">
            <TrafficList title="Visitas por página" counts={pages} labels={pageLabels} />
            <TrafficList title="Origen de las visitas" counts={sources} labels={sourceLabels} />
            <TrafficList title="Visitas por día" counts={daily} chronological />
          </div>
        </>}
    </section>
  );
}

function TrafficList({ title, counts, labels, chronological }) {
  const entries = Object.entries(counts).sort(chronological
    ? ([a], [b]) => b.localeCompare(a)
    : ([, a], [, b]) => b - a);
  return <article>
    <h2>{title}</h2>
    {entries.length ? <dl>{entries.map(([key, value]) => (
      <div key={key}><dt>{labels?.[key] ?? key}</dt><dd>{numberFormat.format(value)}</dd></div>
    ))}</dl> : <p>Sin visitas en este período.</p>}
  </article>;
}
