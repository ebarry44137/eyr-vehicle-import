import { useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import "./assistant.css";

const welcome="¡Hola! Dios te bendiga! 👋🏼 Bienvenido a EyR Solutions.\n\nSoy tu asistente virtual y estoy aquí para ayudarte con el proceso de importación de tu vehículo a Guatemala. 👷🏽‍♂️\n\nCuéntame, ¿estás pensando en enviar un vehículo desde Estados Unidos, ya lo enviaste o necesitas ayuda con alguna otra gestión?";
const contactForm={name:"",phone:"",vin:"",consent:false};
const params=new URLSearchParams(window.location.search);
const demo=params.get("demo")==="1" && (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)||/-git-.*\.vercel\.app$/.test(location.hostname));

async function invoke(payload) {
  const {data,error}=await supabase.functions.invoke("eyr-web-assistant",{body:payload});
  if(error) {
    const response=await error.context?.json?.().catch(()=>null);
    throw new Error(response?.error || "El asistente no pudo completar la solicitud.");
  }
  return data;
}

function sampleAnswer(text, turns) {
  if (/pacas/i.test(text)) return {answer:"Por ahora no trabajamos con pacas."};
  if (/zelle/i.test(text)) return {answer:"El único medio de pago es la transferencia a cuentas autorizadas."};
  if (/(baj[oa].*factura|factura.*(baj|alter))/i.test(text)) return {answer:"No puedo ayudar a alterar el valor de una factura."};
  const questions=["¿Cuál es el VIN del vehículo?","¿Desde qué ciudad y estado se enviará?","¿Enciende y rueda?","¿Tienes título y factura?","¿Lo llevarás a la yarda o necesitas grúa?","¿Cuál es el destino final?"];
  return turns<questions.length ? {answer:questions[turns]} : {answer:"Ya tengo los datos para que un asesor revise tu solicitud.",ready:true};
}

export function WebAssistant() {
  const [open,setOpen]=useState(location.pathname==="/asistente"||params.get("asistente")==="1");
  const [id]=useState(()=>crypto.randomUUID());
  const [messages,setMessages]=useState([]);
  const [draft,setDraft]=useState("");
  const [contact,setContact]=useState(contactForm);
  const [ready,setReady]=useState(false);
  const [saved,setSaved]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    if(!open) return;
    const close=e=>{if(e.key==="Escape")setOpen(false);};
    window.addEventListener("keydown",close);
    return ()=>window.removeEventListener("keydown",close);
  },[open]);
  async function send(e) {
    e.preventDefault();
    if(busy||!draft.trim()) return;
    const text=draft.trim();
    setBusy(true);setError("");
    try {
      const data=demo?sampleAnswer(text,messages.length/2):await invoke({id,text,source:params.get("origen")==="whatsapp"?"whatsapp":"web"});
      setMessages([...messages,{role:"user",content:text},{role:"assistant",content:data.answer}]);
      setDraft("");setReady(Boolean(data.ready));
    } catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  async function submit(e) {
    e.preventDefault();
    if(busy||!contact.consent) return;
    setBusy(true);setError("");
    try {
      if(demo) sessionStorage.setItem("eyr-assistant-demo",JSON.stringify({id,...contact,created_at:new Date().toISOString(),messages,summary:"Demostración de una consulta de importación",status:"nueva",consent_at:new Date().toISOString()}));
      else await invoke({id,contact});
      setSaved(true);
    } catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  return <div className="eyr-assistant">
    {!open && <button type="button" className="eyr-chat-trigger" onClick={()=>setOpen(true)}>Asistente EyR</button>}
    {open && <section className="eyr-chat" aria-label="Asistente virtual de EyR">
      <header><strong>Asistente EyR</strong><button type="button" onClick={()=>setOpen(false)} aria-label="Cerrar asistente">×</button></header>
      {demo && <p className="eyr-chat-notice">Modo de prueba · Respuestas simuladas. Usa datos ficticios.</p>}
      <p className="eyr-chat-notice">Conversas con un asistente virtual. Guardamos el chat para dar seguimiento a tu consulta.</p>
      <div className="eyr-chat-log" role="log" aria-live="polite" ref={el=>{if(el)el.scrollTop=el.scrollHeight;}}>
        <p>{welcome}</p>
        {messages.map((m,i)=><p className={m.role} key={i}>{m.content}</p>)}
        {saved && <p>{demo?"Ficha de prueba guardada.":"Tu solicitud quedó guardada. Un asesor de EyR te escribirá por WhatsApp para continuar."}</p>}
      </div>
      {error && <p role="alert" className="eyr-chat-notice">{error}</p>}
      {!saved && (ready
        ? <form onSubmit={submit}>
          <label>Nombre<input required maxLength={100} value={contact.name} onChange={e=>setContact({...contact,name:e.target.value})}/></label>
          <label>WhatsApp con código de país<input required type="tel" placeholder="+502…" value={contact.phone} onChange={e=>setContact({...contact,phone:e.target.value})}/></label>
          <label>VIN (opcional)<input maxLength={17} value={contact.vin} onChange={e=>setContact({...contact,vin:e.target.value})}/></label>
          <label className="eyr-chat-consent"><input type="checkbox" required checked={contact.consent} onChange={e=>setContact({...contact,consent:e.target.checked})}/> Acepto que EyR me contacte por WhatsApp</label>
          <button disabled={busy} type="submit">{busy?"Guardando…":"Solicitar contacto"}</button>
        </form>
        : <form className="eyr-chat-compose" onSubmit={send}>
          <input aria-label="Tu mensaje" value={draft} maxLength={1500} onChange={e=>setDraft(e.target.value)} placeholder="Escribe tu consulta"/>
          <button type="submit" disabled={busy||!draft.trim()}>{busy?"…":"Enviar"}</button>
        </form>)}
    </section>}
  </div>;
}

const states=["nueva","contactada","cotizada","ganada","descartada"];
export function SellerInbox() {
  const [access,setAccess]=useState(null);
  const [rows,setRows]=useState([]);
  const [info,setInfo]=useState("");
  const [metrics,setMetrics]=useState(null);
  const [error,setError]=useState("");
  const [selected,setSelected]=useState(null);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  async function load() {
    if(demo){
      setAccess({can_edit_info:false});
      const fixture=sessionStorage.getItem("eyr-assistant-demo");
      setRows(fixture?[JSON.parse(fixture)]:[]);return;
    }
    const {data:{user}}=await supabase.auth.getUser();
    if(!user){setAccess(false);return;}
    const {data:staff}=await supabase.from("web_assistant_staff").select("user_id,can_edit_info").eq("user_id",user.id).maybeSingle();
    if(!staff){setAccess(false);return;}
    setAccess(staff);
    const {data,error}=await supabase.from("web_assistant_chats").select("id,created_at,source,summary,messages,name,phone,vin,consent_at,status,assigned_to").order("created_at",{ascending:false}).limit(250);
    if(error)setError(error.message);else setRows(data);
    const {data:totals}=await supabase.rpc("web_assistant_month_metrics");
    setMetrics(totals);
    if(staff.can_edit_info) {
      const {data}=await supabase.from("web_assistant_info").select("content").eq("id",true).single();
      setInfo(data?.content||"");
    }
  }
  useEffect(()=>{load();},[]);
  async function signIn(e) {
    e.preventDefault();setError("");
    const {error}=await supabase.auth.signInWithPassword({email,password});
    setPassword("");
    if(error)setError("No se pudo iniciar sesión.");else await load();
  }
  async function update(row,fields) {
    setError("");
    if(!demo) {
      const {error}=await supabase.from("web_assistant_chats").update(fields).eq("id",row.id).select("id").single();
      if(error){setError(error.message);return;}
    }
    setRows(current=>current.map(item=>item.id===row.id?{...item,...fields}:item));
  }
  const month=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Guatemala",year:"numeric",month:"2-digit"}).format(new Date());
  const monthly=rows.filter(row=>row.created_at>=month+"-01T06:00:00Z");
  const count=role=>monthly.reduce((n,row)=>n+row.messages.filter(m=>m.role===role).length,0);
  const totals=demo?{chats:monthly.length,client:count("user"),assistant:count("assistant"),contacts:monthly.filter(r=>r.consent_at).length}:metrics;
  return <main className="eyr-sellers">
    <h1>Consultas del asistente</h1>
    {error && <p role="alert">{error}</p>}
    {access===null && <p role="status">Verificando acceso…</p>}
    {access===false && <form onSubmit={signIn}><p>Acceso exclusivo para vendedores autorizados.</p><label>Correo<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Contraseña<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button type="submit">Iniciar sesión</button></form>}
    {access && <>
      <p>{demo?"Demostración · ":""}{rows.filter(r=>r.consent_at&&r.status==="nueva").length} solicitudes nuevas con contacto</p>
      {totals && <p>Actividad del mes · {totals.chats} conversaciones · {totals.client} mensajes del cliente · {totals.assistant} respuestas · {totals.contacts} consultas con contacto</p>}
      <button type="button" onClick={load}>Actualizar</button>
      {rows.map(row=><article key={row.id}>
        <h2>{row.name||"Visitante sin contacto"}</h2>
        <p>{new Date(row.created_at).toLocaleString("es-GT",{timeZone:"America/Guatemala"})} · {row.source==="whatsapp"?"Desde WhatsApp":"Web"}</p>
        <p className="eyr-sellers-summary">{row.summary||"Consulta en curso"}</p>
        {row.vin && <p>VIN {row.vin}</p>}
        {row.consent_at && <div className="eyr-sellers-actions">
          <label>Estado <select value={row.status} onChange={e=>update(row,{status:e.target.value})}>{states.map(s=><option key={s}>{s}</option>)}</select></label>
          <span>{row.assigned_to===access.user_id?"Asignada a mí":row.assigned_to?"Asignada":"Sin asignar"}</span>
          {access.user_id && !row.assigned_to && <button type="button" onClick={()=>update(row,{assigned_to:access.user_id})}>Tomar consulta</button>}
          {!demo && row.phone && <a href={"https://wa.me/"+row.phone.replace(/\D/g,"")+"?text="+encodeURIComponent("¡Hola! Dios te bendiga. Te escribe un asesor de EyR Solutions para continuar con tu consulta.")} target="_blank" rel="noreferrer">Escribir por WhatsApp</a>}
        </div>}
        <button type="button" onClick={()=>setSelected(selected===row.id?null:row.id)}>{selected===row.id?"Ocultar conversación":"Ver conversación"}</button>
        {selected===row.id && <div>{row.messages.map((m,i)=><p key={i}>{m.role==="user"?"Cliente":"EyR"} · {m.content}</p>)}</div>}
      </article>)}
      {access.can_edit_info && <form onSubmit={async e=>{e.preventDefault();const {error}=await supabase.from("web_assistant_info").update({content:info}).eq("id",true).select("id").single();setError(error?.message||"");}}>
        <label>Información oficial de EyR<textarea required maxLength={12000} rows={12} value={info} onChange={e=>setInfo(e.target.value)}/></label>
        <button type="submit">Guardar información</button>
      </form>}
    </>}
  </main>;
}
