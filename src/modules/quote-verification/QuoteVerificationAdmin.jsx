import { useState } from "react";

export default function QuoteVerificationAdmin({ db }) {
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);

  async function revoke(event) {
    event.preventDefault();
    const clean = code.replace(/[\s-]/g, "");
    setMessage("");
    if (!/^[a-f0-9]{32}$/i.test(clean)) {
      setMessage("Ingresá el código de verificación completo de la imagen.");
      return;
    }
    setWorking(true);
    try {
      const { data: quote, error: lookupError } = await db.rpc("eyr_verify_quote", { p_code: clean });
      if (lookupError) throw lookupError;
      if (!quote || quote.status === "revoked") {
        setMessage("La cotización no se encontró o ya está anulada.");
        return;
      }
      if (!window.confirm(`¿Anular esta versión de la cotización ${quote.folio}?`)) return;
      const { data, error } = await db.rpc("eyr_revoke_quote_verification", { p_code: clean });
      if (error) throw error;
      setMessage(data ? "La verificación de esta versión quedó anulada." : "Esta versión ya no está disponible para anulación.");
    } catch (error) {
      setMessage(error.message || "No fue posible anular la cotización.");
    } finally {
      setWorking(false);
    }
  }

  return <details className="quotation-search-card">
    <summary>Anular verificación de una cotización</summary>
    <form className="quotation-search-row" onSubmit={revoke}>
      <input aria-label="Código de verificación" placeholder="Código impreso en la imagen" required
        value={code} onChange={event => setCode(event.target.value)} maxLength={80} />
      <button className="secondary-button" disabled={working}>Anular versión</button>
    </form>
    {message && <p role="status">{message}</p>}
  </details>;
}
