import { useEffect, useRef, useState } from "react";
import html2canvas from "html2canvas";
import { renderToStaticMarkup } from "react-dom/server";
import printStyles from "./dailyCustoms.css?inline";
import CustomerAutocomplete from "../customers/CustomerAutocomplete";
import "./dailyCustoms.css";

const milestones = [
  ["docs_collected_at", "Documentos recogidos", "Documentos por recoger"],
  ["emptied_at", "Vaciado confirmado", "Pendiente de vaciado"],
  ["da_at", "DA registrada", "Pendiente de DA"],
];
const fields = [
  ["client_name", "Cliente"], ["vin", "VIN"], ["phone", "Teléfono"], ["make", "Marca"],
  ["model", "Modelo"], ["model_year", "Año"], ["bl", "BL"], ["container_number", "Contenedor"],
  ["shipping_line", "Naviera"], ["document", "Documento"], ["pickup", "Lugar de recogida"],
  ["responsible", "Responsable"], ["next_step", "Próximo paso"], ["next_date", "Fecha prevista", "date"],
  ["blocker", "Bloqueo"], ...milestones.map(([key, label]) => [key, label, "date"]),
];
const vehicle = item => [item.model_year, item.make, item.model].filter(Boolean).join(" ") || item.vin;
const outstanding = item => milestones.filter(([key]) => !item[key]).map(([, , label]) => label);
const dateLabel = day => new Date(day + "T12:00:00").toLocaleDateString("es-GT", { dateStyle: "full" });

async function request(db, action, input = {}) {
  const { data, error } = await db.rpc("eyr_customs_daily", { p_action: action, p_input: input });
  if (error) throw error;
  return data;
}

export function PendingCustomsHistory({ db, caseId }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let active = true;
    request(db, "linked", { id: caseId }).then(data => {
      if (active) setItems(data);
    }).catch(() => { if (active) setItems([]); });
    return () => { active = false; };
  }, [db, caseId]);
  return items.length > 0 && <details className="daily-customs-panel">
    <summary>Datos registrados antes del traslado</summary>
    {items.map((item, index) => <dl key={index}>
      {fields.filter(([key]) => item[key]).map(([key, label]) =>
        <div key={key}><dt>{label}</dt><dd>{item[key]}</dd></div>)}
    </dl>)}
  </details>;
}

export function PendingCustoms({ db, identifyVehicle, onTransferred }) {
  const [rows, setRows] = useState([]);
  const [edit, setEdit] = useState(null);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    request(db, "list").then(data => { if (active) setRows(data); })
      .catch(error => { if (active) setMessage(error.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [db]);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await request(db, "save", edit);
      setEdit(null);
      setRows(await request(db, "list"));
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function findReception() {
    setBusy(true);
    setMessage("");
    try {
      const data = await request(db, "reception", { vin: edit.payload.vin });
      if (!data) {
        setMessage("No se encontró ese VIN en Recepción USA. Podés continuar con el registro manual.");
        return;
      }
      setEdit(current => {
        const payload = { ...current.payload };
        for (const [key, value] of Object.entries(data)) {
          if (!payload[key]) payload[key] = value;
        }
        return { ...current, payload };
      });
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function identifyVin() {
    const vin = edit.payload.vin.trim().toUpperCase();
    setBusy(true);
    setMessage("");
    try {
      const found = await identifyVehicle(vin);
      setEdit(current => ({ ...current, payload: {
        ...current.payload,
        make: found.make || current.payload.make,
        model: found.model || current.payload.model,
        model_year: found.model_year || current.payload.model_year,
      } }));
    } catch (error) { setMessage(error.message || "No fue posible identificar el VIN."); }
    finally { setBusy(false); }
  }

  async function transfer(row) {
    setBusy(true);
    setMessage("");
    try {
      const result = await request(db, "transfer", { id: row.id, revision: row.revision });
      await onTransferred(result.case_id);
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  return <section className="daily-customs-panel">
    <h2>Gestiones pendientes</h2>
    <div className="daily-customs-actions">
      <button disabled={busy} onClick={() => setEdit({ payload: {} })}>Registrar gestión</button>
      <label>Filtrar por <select value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">Todos los pendientes</option>
        {milestones.map(([key,, label]) => <option value={key} key={key}>{label}</option>)}
      </select></label>
    </div>
    {message && <p role="alert">{message}</p>}
    {edit && <form onSubmit={save} className="daily-customs-form">
      {fields.map(([key, label, type]) => key === "client_name" ? <div key={key} className="daily-customs-customer">
        <span>Cliente</span>
        <CustomerAutocomplete supabase={db} value={edit.payload.client_name}
          clientId={edit.payload.client_id} phone={edit.payload.phone} email={edit.payload.email}
          required placeholder="Escribí nombre o razón social..."
          onSelect={client => setEdit(current => ({ ...current, payload: {
            ...current.payload, client_id: client.id || null, client_name: client.name,
            phone: client.isNewText ? current.payload.phone : client.phone || current.payload.phone,
            email: client.isNewText ? "" : client.email || "",
          } }))} />
      </div> : <label key={key}>{label}
        <input disabled={busy} readOnly={key === "vin" && Boolean(edit.id)} type={type || "text"} required={["vin","client_name"].includes(key)}
          minLength={key === "vin" ? 17 : undefined} maxLength={key === "vin" ? 17 : 240}
          value={edit.payload[key] || ""} onChange={e => setEdit({ ...edit, payload: {
            ...edit.payload, [key]: key === "vin" ? e.target.value.toUpperCase().replace(/\s/g, "") : e.target.value,
          } })} />
        {key === "vin" && <button type="button" disabled={busy || edit.payload.vin?.length !== 17}
          onClick={identifyVin}>Identificar vehículo</button>}
      </label>)}
      <div className="daily-customs-actions">
        <button disabled={busy}>Guardar gestión</button>
        <button type="button" disabled={busy || edit.payload.vin?.trim().length !== 17} onClick={findReception}>
          Traer datos de Recepción USA
        </button>
        <button type="button" disabled={busy} onClick={() => setEdit(null)}>Cancelar</button>
      </div>
    </form>}
    {!busy && !rows.some(row => !filter || !row.payload[filter]) && <p>No hay gestiones en esta vista.</p>}
    {rows.filter(row => !filter || !row.payload[filter]).map(row => <article key={row.id} className="daily-customs-row">
      <strong>{row.payload.client_name} · {vehicle(row.payload)}</strong>
      <p>{row.payload.vin} · {outstanding(row.payload).join(" · ") || "Lista para trasladar"}</p>
      {row.payload.next_step && <p>{row.payload.next_step} · {row.payload.responsible || "Sin responsable"}</p>}
      <div className="daily-customs-actions">
        <button disabled={busy || !!edit} onClick={() => setEdit({ id: row.id, revision: row.revision, payload: row.payload })}>Editar</button>
        <button disabled={busy || !!edit} onClick={() => transfer(row)}>Pasar a Control Aduanal</button>
      </div>
    </article>)}
  </section>;
}

function reportRows(report) {
  const casesByVin = new Set(report.cases.map(item => item.vin).filter(Boolean));
  const preliminary = report.pending.filter(item => !casesByVin.has(item.vin)).map(item => ({
    ...item, id: item.vin, code: item.vin, vehicle: vehicle(item), status: outstanding(item).join(" · ") || "Lista para trasladar",
    advances: milestones.filter(([key]) => item[key] === report.date).map(([, label]) => label),
  }));
  return [...report.cases, ...preliminary];
}

function ReportImage({ report, capture, forPrint = false }) {
  const rows = reportRows(report);
  const closed = rows.filter(item => item.closed);
  const current = rows.filter(item => !item.closed);
  const blockers = rows.filter(item => item.blocker && !item.closed);
  return <div className="daily-report" ref={capture}>
    <header className="daily-report-brand">
      <div className="daily-report-letterhead"><img src="/branding/formato-caratula-carta-eyr.png" alt="EyR Solutions" /></div>
      <div className="daily-report-title"><b>CONTROL ADUANAL</b><h2>Estatus diario de gestiones</h2><p>{dateLabel(report.date)}</p></div>
    </header>
    <div className="daily-report-content">
      <div className="daily-report-kpis">
        {[[closed.length, "Completadas hoy"], [current.length, "En seguimiento"], [blockers.length, "Bloqueos por atender"]]
          .map(([value, label]) => <div key={label}><strong>{value}</strong>{label}</div>)}
      </div>
      {[[closed, "Completado hoy"], [current, "Gestiones en seguimiento"]].map(([items, label]) =>
        <section key={label}><h3>{label}</h3>
          {!items.length && <p>Sin gestiones en esta sección.</p>}
          {items.map(item => <article key={item.id}>
            <small>{item.code} · {item.client_name}</small>
            <h4>{item.vehicle || "Vehículo sin identificar"}</h4>
            <p><b>VIN:</b> {item.vin || "Sin registrar"} · <b>DUCA:</b> {
              item.duca_correlative_number || "No disponible en el estatus"
            }</p>
            <strong>{item.closed ? "Gestión completada" : item.status}</strong>
            {item.closed && (item.completed_by || item.completed_time) && <p>Entrega registrada{item.completed_by && " por " + item.completed_by}{item.completed_time && " · " + item.completed_time}</p>}
            {!!item.advances.length && <p><b>Avances de hoy</b> · {item.advances.join(" · ")}</p>}
            {!item.closed && item.next_step && <p><b>Siguiente</b> · {item.next_step}{item.next_date && " · " + item.next_date}</p>}
            {!item.closed && item.responsible && <p><b>Responsable</b> · {item.responsible}</p>}
            {forPrint && <div className="daily-report-observations">
              <b>Observaciones</b>
              <div aria-hidden="true"></div>
              <div aria-hidden="true"></div>
            </div>}
          </article>)}
        </section>)}
      {!!blockers.length && <aside><h3>Bloqueos que requieren atención</h3>
        {blockers.map(item => <p key={item.id}>{item.code} · {item.blocker}</p>)}
      </aside>}
    </div>
    <footer>Preparado por {report.sender || "Equipo de Control Aduanal"} · Hora de Guatemala</footer>
  </div>;
}

export function DailyCustoms({ db, reportId, onSelect }) {
  const [draft, setDraft] = useState(null);
  const [history, setHistory] = useState([]);
  const [published, setPublished] = useState(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const capture = useRef(null);
  useEffect(() => {
    let active = true;
    Promise.all([request(db, "history"), reportId ? request(db, "read", { id: reportId }) : request(db, "draft")])
      .then(([list, report]) => {
        if (!active) return;
        setHistory(list);
        if (reportId) {
          setPublished(report);
          if (!report) setMessage("No se encontró el estatus.");
        } else setDraft(report);
      }).catch(error => { if (active) setMessage(error.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [db, reportId]);

  async function publish() {
    setBusy(true);
    setMessage("");
    try {
      await document.fonts.ready;
      await capture.current.querySelector("img").decode();
      const canvas = await html2canvas(capture.current, {
        scale: 1, backgroundColor: "#f3f6fa", height: capture.current.scrollHeight,
        windowHeight: capture.current.scrollHeight,
        onclone: (_doc, node) => { node.parentElement.style.overflow = "visible"; },
      });
      const id = await request(db, "publish", { snapshot: draft, png: canvas.toDataURL("image/png") });
      onSelect(id);
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  const reportToPrint = published?.snapshot || draft;

  function printReport() {
    const preview = window.open("", "_blank");
    if (!preview) {
      setMessage("Permití las ventanas emergentes para abrir la impresión.");
      return;
    }
    preview.opener = null;
    preview.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Estatus diario de gestiones · EyR</title>
      <style>${printStyles}
        body { max-width: 900px; margin: 16px auto; padding: 0 12px; font: 16px Arial, sans-serif; }
        .daily-report { width: 100%; }
        .daily-report-letterhead { height: auto; aspect-ratio: 900 / 265; }
        .daily-report-brand img { width: 100%; }
        .daily-report-observations { margin-top: 12px; break-inside: avoid; }
        .daily-report-observations div { height: 8mm; border-bottom: 1px solid #8194a7; }
        #print { margin-bottom: 12px; padding: 8px 12px; }
        @page { size: letter portrait; margin: 12mm; }
        @media print {
          body { margin: 0; padding: 0; }
          #print { display: none; }
          .daily-report { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .daily-report header, .daily-report article, .daily-report aside { break-inside: avoid; }
          .daily-report h3 { break-after: avoid; }
        }
      </style></head><body><button id="print" type="button">Imprimir / Guardar PDF</button>
      ${renderToStaticMarkup(<ReportImage report={reportToPrint} forPrint />)}</body></html>`);
    preview.document.close();
    preview.document.getElementById("print").addEventListener("click", () => preview.print());
  }

  const alreadySent = history.find(entry => entry.date === draft?.date);
  return <section className="daily-customs-panel">
    <h2>Estatus de gestiones</h2>
    <div className="daily-customs-actions">
      <label>Historial <select value={reportId || ""} onChange={e => onSelect(e.target.value)}>
        <option value="">Estatus de hoy</option>
        {history.map(entry => <option key={entry.id} value={entry.id}>{dateLabel(entry.date)}</option>)}
      </select></label>
      {reportToPrint && <button type="button" disabled={busy} onClick={printReport}>Imprimir estatus</button>}
      {published && <a href={published.png} download={`EyR-Estatus-${published.snapshot.date}.png`}>Descargar PNG</a>}
      {!reportId && draft && (alreadySent
        ? <button onClick={() => onSelect(alreadySent.id)}>Ver estatus enviado</button>
        : <button disabled={busy} onClick={publish}>Enviar estatus</button>)}
      {!reportId && <button disabled={busy} onClick={() => {
        setBusy(true);
        setMessage("");
        Promise.all([request(db, "draft"), request(db, "history")]).then(([next, list]) => {
          setDraft(next);
          setHistory(list);
        }).catch(error => setMessage(error.message)).finally(() => setBusy(false));
      }}>Actualizar</button>}
    </div>
    {message && <p role="alert">{message}</p>}
    {published ? <>
      <p>Enviado por {published.snapshot.sender || "Control Aduanal"} · {new Date(published.sent_at).toLocaleString("es-GT", { timeZone: "America/Guatemala" })}</p>
      <img className="daily-report-published" src={published.png} alt="Estatus enviado de Control Aduanal" />
    </> : draft && <div className="daily-report-scroll"><ReportImage report={draft} capture={capture}/></div>}
  </section>;
}
