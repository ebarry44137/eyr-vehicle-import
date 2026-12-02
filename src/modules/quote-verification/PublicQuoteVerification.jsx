import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import accountsImage from "../../assets/cuentas-para-depositar.png";
import { quoteDateGT } from "./quoteVerification";
import "./quoteVerification.css";

const services = { importacion: "Importación de vehículo", aduanas: "Gestión aduanal", importador: "Cotización para importador" };
const statuses = { valid: "Vigente", expired: "Vencida", revoked: "Anulada" };
const money = (value, currency) => new Intl.NumberFormat("es-GT", { style: "currency", currency }).format(value);
const initialCode = () => window.location.hash.slice(1);

export default function PublicQuoteVerification() {
  const [code, setCode] = useState(initialCode);
  const [lookup, setLookup] = useState(() => ({ code: initialCode(), revision: 0 }));
  const [request, setRequest] = useState({ pending: Boolean(lookup.code) });

  useEffect(() => {
    const clean = lookup.code.replace(/[\s-]/g, "");
    if (!clean && lookup.revision === 0) return;
    if (!/^[a-f0-9]{32}$/i.test(clean)) {
      setRequest({ message: "Ingresá el código completo que aparece en la cotización." });
      return;
    }
    let active = true;
    setRequest({ pending: true });
    supabase.rpc("eyr_verify_quote", { p_code: clean }).then(({ data, error }) => {
      if (!active) return;
      if (error) setRequest({ message: "No se pudo consultar la cotización. Intentá de nuevo." });
      else if (!data) setRequest({ message: "No encontramos una cotización con ese código." });
      else setRequest({ data });
    });
    return () => { active = false; };
  }, [lookup]);

  const quote = request.data;
  return (
    <main className="eyr-verify">
      <div className="eyr-verify-card">
        <a href="/" className="eyr-verify-brand"><img src="/branding/eyr-logo-horizontal.png" alt="EyR Solutions · Inicio" /></a>
        <div className="eyr-verify-body">
          <h1>Verificar cotización</h1>
          <form onSubmit={event => {
            event.preventDefault();
            setLookup(current => ({ code: code.trim(), revision: current.revision + 1 }));
          }}>
            <label htmlFor="verification-code">Código de verificación</label>
            <div>
              <input id="verification-code" value={code} onChange={event => setCode(event.target.value)}
                type="text" autoComplete="off" spellCheck={false} maxLength={80} required />
              <button disabled={request.pending}>Verificar</button>
            </div>
          </form>
          {request.pending && <p role="status">Consultando cotización…</p>}
          {request.message && <p role="status">{request.message}</p>}
          {quote && <section aria-label="Resultado de verificación" aria-live="polite">
            <div className="eyr-verify-statusline">
              <strong className={`eyr-verify-status ${quote.status}`}>{statuses[quote.status]}</strong>
              <strong>{quote.folio}</strong>
            </div>
            <dl>
              {quote.client_label && <div><dt>Cliente</dt><dd>{quote.client_label}</dd></div>}
              {quote.vin_last && <div><dt>VIN</dt><dd>Termina en {quote.vin_last}</dd></div>}
              <div><dt>Servicio</dt><dd>{services[quote.service]}</dd></div>
              <div><dt>Emitida</dt><dd>{quoteDateGT(quote.issued_at)}</dd></div>
              <div><dt>Vigencia</dt><dd>{quoteDateGT(quote.expires_at)}</dd></div>
            </dl>
            <div className="eyr-verify-amount">
              <span>Total emitido</span>
              <strong>{quote.transport_usd !== null && `${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(quote.transport_usd)} + `}{money(quote.local_gtq, "GTQ")}</strong>
            </div>
            {quote.status === "valid" ? <details>
              <summary>Ver datos oficiales de pago</summary>
              <img className="eyr-verify-accounts" src={accountsImage} alt="Cuentas oficiales de Banco Industrial y Banrural para depósitos de EyR" />
            </details> : <p>Contactá a EyR para solicitar una cotización vigente.</p>}
          </section>}
          <a className="eyr-verify-contact" href="/#contacto">Contactar a EyR</a>
        </div>
      </div>
    </main>
  );
}
