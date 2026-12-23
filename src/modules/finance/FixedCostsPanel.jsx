import { useEffect, useState } from "react";

const emptyForm = { id: null, concept: "", due_day: "", amount_gtq: "", active: true };
const columns = "id,concept,due_day,amount_gtq,active";
const currency = new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" });

export default function FixedCostsPanel({ supabase }) {
  const [items, setItems] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    supabase.from("office_fixed_costs").select(columns).then(({ data, error }) => {
      if (!active) return;
      if (error) setError("No se pudieron cargar los costos fijos.");
      else setItems(data);
    });
    return () => { active = false; };
  }, [supabase]);

  async function save(cost) {
    setBusy(true);
    setError("");
    const fields = {
      concept: cost.concept.trim(),
      due_day: Number(cost.due_day),
      amount_gtq: cost.amount_gtq === "" ? null : cost.amount_gtq,
      active: cost.active,
    };
    const table = supabase.from("office_fixed_costs");
    try {
      const query = cost.id ? table.update(fields).eq("id", cost.id) : table.insert(fields);
      const { data, error } = await query.select(columns).single();
      if (error) throw error;
      setItems(current => [...current.filter(item => item.id !== data.id), data]);
      setForm(null);
    } catch (error) {
      setError(error.message || "No se pudo guardar el costo fijo.");
    } finally {
      setBusy(false);
    }
  }

  const field = name => ({
    value: form[name],
    onChange: event => setForm({ ...form, [name]: event.target.value }),
  });

  return (
    <section className="finance-panel fixed-costs">
      <header className="fixed-costs-header">
        <div>
          <h2>Costos fijos</h2>
          <p>Recordatorios mensuales a las 8:00 a. m. de Guatemala.</p>
        </div>
        {items && !form && (
          <button className="fixed-costs-primary" type="button" disabled={busy} onClick={() => setForm(emptyForm)}>+ Agregar costo fijo</button>
        )}
      </header>
      <div className="fixed-costs-content">
      {error && <p className="finance-message error" role="alert">{error}</p>}
      {!items && !error && <p role="status">Cargando costos fijos…</p>}
      {form && (
        <form onSubmit={event => { event.preventDefault(); if (!busy) save(form); }}>
          <fieldset className="fixed-costs-form" disabled={busy}>
            <legend>{form.id ? "Editar costo fijo" : "Nuevo costo fijo"}</legend>
            <label><span>Concepto</span><input autoFocus required maxLength={120} placeholder="Ej. Internet de la oficina" {...field("concept")} /></label>
            <label><span>Día del mes</span><input required type="number" min={1} max={31} step={1} {...field("due_day")} /></label>
            <label><span>Monto opcional (Q)</span><input type="number" min="0.01" max="9999999999.99" step="0.01" {...field("amount_gtq")} /></label>
            <div className="fixed-costs-actions">
              <button type="button" onClick={() => setForm(null)}>Cancelar</button>
              <button type="submit" className="fixed-costs-primary">{busy ? "Guardando…" : "Guardar costo"}</button>
            </div>
          </fieldset>
        </form>
      )}
      {items?.length === 0 && !form && <div className="fixed-costs-empty"><strong>Aún no hay costos fijos registrados</strong><p>Agrega el primer pago mensual para programar su aviso.</p></div>}
      {items?.length > 0 && (
        <div className="finance-table-wrap">
          <table className="finance-table">
            <thead><tr><th>Concepto</th><th>Día del mes</th><th>Monto</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              {[...items].sort((a,b) => a.due_day - b.due_day || a.concept.localeCompare(b.concept)).map(item => (
                <tr key={item.id}>
                  <td>{item.concept}</td>
                  <td>{item.due_day}</td>
                  <td>{item.amount_gtq == null ? "—" : currency.format(item.amount_gtq)}</td>
                  <td><span className={item.active ? "fixed-costs-status active" : "fixed-costs-status"}>{item.active ? "Activo" : "Pausado"}</span></td>
                  <td>
                    <button type="button" disabled={busy || Boolean(form)} onClick={() => setForm({ ...item, amount_gtq: item.amount_gtq ?? "" })}>Editar</button>{" "}
                    <button type="button" disabled={busy || Boolean(form)} onClick={() => save({ ...item, active: !item.active })}>{item.active ? "Pausar" : "Reactivar"}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      </div>
    </section>
  );
}
