import { useEffect, useRef, useState } from 'react';
import './absorb-cost.css';

export default function AbsorbCost({work,money,onClose,onSubmit}) {
  const [amount,setAmount] = useState(Number(work.pending_gtq).toFixed(2));
  const [reason,setReason] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [request] = useState(()=>crypto.randomUUID());
  const panel = useRef(null);
  const pending = Number(work.pending_gtq);
  useEffect(()=>{
    const opener = document.activeElement;
    panel.current.querySelector('input').focus();
    return ()=>opener?.focus();
  },[]);
  async function submit(e) {
    e.preventDefault();
    if(busy || !reason.trim()) return;
    setBusy(true);
    try {await onSubmit(request,Number(amount),reason.trim());}
    catch(e){setError(e.message || 'No se pudo registrar el ajuste.');setBusy(false);}
  }
  function keyDown(e) {
    if(e.key==='Escape' && !busy) onClose();
    if(e.key!=='Tab') return;
    const fields=panel.current.querySelectorAll('input,textarea,button:not(:disabled)');
    const first=fields[0],last=fields[fields.length-1];
    if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus();}
    if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}
  }
  return <div className="absorb-overlay"><form className="absorb-card" ref={panel} role="dialog" aria-modal="true" aria-labelledby="absorb-title" onSubmit={submit} onKeyDown={keyDown}>
    <h2 id="absorb-title">Absorber costo</h2><p>{work.code} · {work.correlative_number || work.label}</p>
    <label>Monto a absorber (Q)<input type="number" step=".01" min=".01" max={pending} required value={amount} onChange={e=>setAmount(e.target.value)}/></label>
    <label>Motivo<textarea required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>
    <p>Saldo pendiente actual <b>{money(pending)}</b></p><p>Saldo después del ajuste <b>{Number(amount)>0 && Number(amount)<=pending?money(pending-Number(amount)):'—'}</b></p>
    <small>EyR asume este costo. El ajuste no registra otro pago.</small>
    {error && <p role="alert">{error}</p>}
    <footer><button type="button" disabled={busy} onClick={onClose}>Cancelar</button><button disabled={busy || !reason.trim()}>{busy?'Guardando…':'Confirmar ajuste'}</button></footer>
  </form></div>;
}
