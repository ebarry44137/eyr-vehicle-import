import { useEffect, useRef, useState } from "react";
import { currency } from "./caseStatement";

export default function CustomsChargeInput({ db, clientId, sourceType, value, onChange, onSuggestion }) {
  const applySuggestion = useRef(onSuggestion);
  useEffect(() => { applySuggestion.current = onSuggestion; }, [onSuggestion]);
  const [suggestion, setSuggestion] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setSuggestion(null);
    setFailed(false);
    if (clientId) {
      db.rpc("eyr_recent_customs_charge", { p_client_id: clientId, p_source_type: sourceType })
        .then(({ data, error }) => {
          if (!active) return;
          setFailed(Boolean(error));
          setSuggestion(error ? null : data);
          if (!error && data) applySuggestion.current(clientId, String(data.amount));
        });
    }
    return () => { active = false; };
  }, [db, clientId, sourceType]);

  return <div className="customs-charge-input">
    <label>
      <span>Cobro acordado de la gestión (Q)</span>
      <input type="number" min="0" step="0.01" value={value}
        onChange={event => onChange(event.target.value)} />
    </label>
    {suggestion && <small>Cobro habitual sugerido · {currency(suggestion.amount)}</small>}
    {failed && <small>No se pudo consultar el cobro anterior. Podés ingresar el monto directamente.</small>}
  </div>;
}
