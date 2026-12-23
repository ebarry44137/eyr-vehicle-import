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
    <details className="finance-panel" open>
      <summary><strong>Costos fijos</strong></summary>
      <p>Los avisos salen a las 8:00 a. m. de Guatemala en la fecha configurada.</p>
      {error && <p role="alert">{error}</p>}
      {items && !form && (
        <button type="button" disabled={busy} onClick={() => setForm(emptyForm)}>Agregar costo fijo</button>
      )}
      {form && (
        <form onSubmit={event => { event.preventDefault(); if (!busy) save(form); }}>
          <fieldset className="finance-period" disabled={busy}>
            <legend>{form.id ? "Editar costo fijo" : "Nuevo costo fijo"}</legend>
            <label><span>Concepto</span><input required maxLength={120} {...field("concept")} /></label>
            <label><span>Día del mes</span><input required type="number" min={1} max={31} step={1} {...field("due_day")} /></label>
            <label><span>Monto opcional (Q)</span><input type="number" min="0.01" max="9999999999.99" step="0.01" {...field("amount_gtq")} /></label>
            <button type="submit">{busy ? "Guardando…" : "Guardar"}</button>
            <button type="button" onClick={() => setForm(null)}>Cancelar</button>
          </fieldset>
        </form>
      )}
      {items?.length === 0 && <p>Aún no hay costos fijos registrados.</p>}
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
                  <td>{item.active ? "Activo" : "Pausado"}</td>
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
    </details>
  );
}
