import { useEffect, useState } from "react";
import { dispatchReportPdf } from "./dispatchReportPdf";
import { currency } from "./caseStatement";
import "./weeklyDispatchReport.css";

const gtDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guatemala" });
const isoDay = date => date.toISOString().slice(0, 10);
const dayLabel = date => date ? date.split("-").reverse().join("/") : "—";
function mondayFor(day) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return isoDay(date);
}

function DispatchTable({ rows, monthly }) {
  return <table>
    <thead><tr>{monthly && <th>Fecha de pago</th>}<th>Salida de puerto</th><th>Expediente / vehículo</th><th>Cliente</th><th>Empleado</th>{!monthly && <th>Cargo</th>}<th>Pagado</th>{!monthly && <th>Pendiente</th>}</tr></thead>
    <tbody>{rows.map(row => <tr key={row.id}>
      {monthly && <td>{dayLabel(row.payment_date)}</td>}
      <td>{dayLabel(row.exit_date)}</td>
      <td>{row.case_code} · {row.vehicle}<br />VIN {row.vin || "—"}</td>
      <td>{row.client_name?.trim() || "—"}</td>
      <td>{row.employee_name}</td>
      {!monthly && <td className="weekly-dispatch-amount">{currency(row.charge)}</td>}<td className="weekly-dispatch-amount">{currency(row.paid)}</td>{!monthly && <td className="weekly-dispatch-amount">{currency(row.pending)}</td>}
    </tr>)}</tbody>
  </table>;
}

export default function WeeklyDispatchReport({ db, isAdmin }) {
  const [day, setDay] = useState(() => gtDay.format(new Date()));
  const [mode, setMode] = useState("pending");
  const [month, setMonth] = useState(() => gtDay.format(new Date()).slice(0, 7));
  const [employee, setEmployee] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState(null);
  const [printError, setPrintError] = useState("");
  const monday = day ? mondayFor(day) : "";
  const saturday = monday ? isoDay(new Date(Date.parse(monday) + 5 * 86400000)) : "";
  const monthly = mode === "monthly";
  const start = monthly ? (month && month + "-01") : monday;
  const range = monthly ? (month && month.split("-").reverse().join("/"))
    : monday ? `${dayLabel(monday)} al ${dayLabel(saturday)}` : "";
  const title = monthly ? "Pagos mensuales de despachos" : "Reporte semanal de despachos";
  const key = JSON.stringify([start, mode, refresh]);
  const current = result?.key === key ? result : null;
  const allRows = current?.rows ?? [];
  const employees = [...new Map(allRows.map(row =>
    [row.employee_id || "unassigned", row.employee_name]
  ))].sort(([, a], [, b]) => a.localeCompare(b, "es"));
  const rows = employee ? allRows.filter(row => (row.employee_id || "unassigned") === employee) : allRows;
  const total = rows.reduce((sum, row) => sum + Math.round(Number(monthly ? row.paid : row.pending) * 100), 0) / 100;
  const summary = `${rows.length} ${monthly ? "pagos" : "despachos"} · Total ${monthly ? "pagado" : "pendiente"}: ${currency(total)}`;

  useEffect(() => {
    if (!start) return;
    let active = true;
    async function load() {
      try {
        const { data, error } = await db.rpc("eyr_weekly_dispatch_payment_report", { p_start: start, p_mode: mode });
        if (error) throw error;
        if (active) setResult({ key, rows: data || [] });
      } catch (error) {
        if (active) setResult({ key, error: error.message || "No se pudo cargar el reporte." });
      }
    }
    void load();
    return () => { active = false; };
  }, [db, start, mode, key]);

  async function printReport() {
    const preview = window.open("", "_blank");
    if (!preview) {
      setPrintError("Permití las ventanas emergentes para imprimir.");
      return;
    }
    setPrintError("");
    preview.opener = null;
    try {
      const response = await fetch("/branding/formato-caratula-carta-eyr.png");
      if (!response.ok) throw new Error("No se pudo cargar el membrete oficial de EyR.");
      const stationery = new Uint8Array(await response.arrayBuffer());
      const pdf = dispatchReportPdf({ rows, monthly, title, range, summary, stationery });
      if (preview.closed) return;
      const url = URL.createObjectURL(pdf.output("blob"));
      preview.location.replace(url);
      const cleanup = window.setInterval(() => {
        if (preview.closed) {
          window.clearInterval(cleanup);
          URL.revokeObjectURL(url);
        }
      }, 3000);
    } catch (error) {
      preview.close();
      setPrintError(error.message || "No se pudo preparar el reporte.");
    }
  }

  return <section className="daily-customs-panel weekly-dispatch-report">
    <h2>{title}</h2>
    <div className="daily-customs-actions">
      {isAdmin && <label>Vista <select value={mode} onChange={event => { setMode(event.target.value); setEmployee(""); }}>
        <option value="pending">Semana · Pendientes de pago</option>
        <option value="all">Semana · Todos los despachos</option>
        <option value="monthly">Mes · Pagos registrados</option>
      </select></label>}
      {monthly
        ? <label>Mes <input type="month" value={month} max={gtDay.format(new Date()).slice(0, 7)} onChange={event => { setMonth(event.target.value); setEmployee(""); }} /></label>
        : <label>Elegí un día de la semana <input type="date" max={gtDay.format(new Date())} value={day} onChange={event => { setDay(event.target.value); setEmployee(""); }} /></label>}
      {isAdmin && employees.length > 0 && <label>Empleado <select value={employee} onChange={event => setEmployee(event.target.value)}>
        <option value="">Todos</option>
        {employees.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select></label>}
      <button type="button" disabled={!start} onClick={() => { setEmployee(""); setRefresh(value => value + 1); }}>Actualizar</button>
      <button type="button" disabled={!rows.length} onClick={printReport}>Imprimir reporte</button>
    </div>
    {range && <p>{monthly ? "Según fecha de pago" : "Lunes a sábado"} · {range}</p>}
    {printError && <p role="alert">{printError}</p>}
    {current?.error ? <p role="alert">{current.error}</p>
      : start && !current ? <p role="status">Cargando despachos…</p>
      : rows.length ? <>
        <p><strong>{summary}</strong></p>
        <div className="weekly-dispatch-table"><DispatchTable rows={rows} monthly={monthly} /></div>
      </> : start && <p>{monthly ? "No hay pagos registrados en este mes." : "No hay despachos para mostrar en este corte."}</p>}
  </section>;
}
