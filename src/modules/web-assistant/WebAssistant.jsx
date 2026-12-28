import { useEffect, useRef, useState } from "react";
import { supabase } from "../../supabaseClient";
import eyrSolutionsLogo from "../../assets/eyr-solutions-logo.png";
import "./assistant.css";

const welcome="¡Hola! Dios te bendiga! 👋🏼 Bienvenido a EyR Solutions.\n\nSoy tu asistente virtual y estoy aquí para ayudarte con el proceso de importación de tu vehículo a Guatemala. 👷🏽‍♂️\n\nCuéntame, ¿estás pensando en enviar un vehículo desde Estados Unidos, ya lo enviaste o necesitas ayuda con alguna otra gestión?";
const contactForm={name:"",phone:"",consent:false,complaint:""};
const params=new URLSearchParams(window.location.search);
const demo=params.get("demo")==="1" && (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)||location.hostname==="eyr-vehicle-import-git-codex-asistente-web-eyr-ebarry44137.vercel.app");

async function invoke(payload) {
  const {data,error}=await supabase.functions.invoke("eyr-web-assistant",{body:payload});
  if(error) {
    const response=await error.context?.json?.().catch(()=>null);
    throw new Error(response?.error || "El asistente no pudo completar la solicitud.");
  }
  return data;
}

const demoFlows = {
  carga: [
    ["Mercadería", "¿Qué tipo de mercadería necesitas enviar?", /[a-z]{3}/],
    ["Origen", "¿Desde qué ciudad y país se enviará?", /[a-z]{2}/],
    ["Destino", "¿A qué ciudad o país debe llegar?", /[a-z]{2}/],
    ["Peso o medidas", "¿Tienes el peso o las medidas aproximadas?", /\d/],
  ],
  vehiculo: [
    ["VIN", "¿Cuál es el VIN? Si aún no lo tienes, puedes decirme «no lo tengo».", /\b[a-hj-npr-z0-9]{17}\b/i],
    ["Origen", "¿Desde qué ciudad y estado se enviará?", /[a-z]{2}/],
    ["Condición", "¿El vehículo enciende y rueda?", /\b(si|no|enciende|rueda|chocado)\b/],
    ["Documentos", "¿Tienes el título y la factura?", /\b(si|no|titulo|factura|ambos)\b/],
    ["Transporte", "¿Lo llevarás a la yarda o necesitas grúa?", /yarda|grua|remolque/],
    ["Destino", "¿Cuál es el destino final en Guatemala?", /[a-z]{2}/],
  ],
  embarcado: [
    ["VIN", "¿Cuál es el VIN del vehículo?", /\b[a-hj-npr-z0-9]{17}\b/i],
    ["Embarcador", "¿Con qué embarcador viene?", /[a-z]{2}/],
    ["Puerto", "¿A qué puerto llega?", /[a-z]{2}/],
    ["Documento de transporte", "¿Tienes el número del documento de transporte?", /\d/],
  ],
  seguimiento: [["Referencia", "¿Puedes compartir el VIN o número de expediente?", /\d/]],
  reclamo: [["Detalle", "¿Qué ocurrió? Un asesor puede revisar tu caso.", /[a-z]{4}/]],
};

function sampleAnswer(text, state) {
  const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const answerOnly = answer => ({ answer, state });
  if (/pacas/.test(normalized)) return answerOnly("Por ahora no trabajamos con pacas.");
  if (/zelle|forma de pago|como (puedo )?pagar/.test(normalized)) return answerOnly("El medio de pago es la transferencia a cuentas autorizadas. El equipo te comparte las instrucciones.");
  if (/(baj[oa].*factura|factura.*(baj|alter)|alter.*factura)/.test(normalized)) return answerOnly("No puedo ayudar a alterar el valor de una factura.");
  if (/horario|a que hora|horas de atencion/.test(normalized)) return answerOnly("Atendemos de lunes a viernes de 8:00 a 12:00 y de 14:00 a 18:00, y sábados de 8:00 a 12:00, hora de Guatemala.");
  if (/direccion|donde (esta|queda)|ubicacion/.test(normalized)) return answerOnly("Nuestra oficina está en 9 calle, 1 avenida, Puerto Barrios, Izabal. Si buscas la yarda en EE. UU., está en 1031 68TH ST, Rosedale, MD 21237. Confirma la recepción antes de llevar el vehículo.");
  if (/cuanto tarda|cuanto demora|tiempo de transito/.test(normalized)) return answerOnly("El tránsito marítimo estimado de Baltimore a Santo Tomás de Castilla es de 21 días. No incluye la espera antes del embarque ni la gestión aduanal.");
  const intent = /reclamo|queja/.test(normalized) ? "reclamo"
    : /expediente|seguimiento|donde va mi/.test(normalized) ? "seguimiento"
    : /ya (lo envie|lo embarque|viene|esta en camino|esta en guatemala)/.test(normalized) ? "embarcado"
    : /mercaderia|mercancia|maquinaria|\bcarga\b/.test(normalized) ? "carga"
    : /carro|vehiculo|pickup|camioneta|\bmoto\b/.test(normalized) ? "vehiculo" : null;
  if (intent && intent !== state.intent) {
    if(intent==="reclamo")return {answer:"Lamento el inconveniente. Cuéntanos qué ocurrió en el formulario para que nuestro equipo lo revise.",ready:true,isComplaint:true,state:{intent,values:[]}};
    const intro = intent === "carga" ? "La cotización depende del tipo de mercadería, la ruta y el peso o las medidas. "
      : intent === "vehiculo" ? "Un asesor puede cotizar el envío según el vehículo y la ruta. "
      : intent === "seguimiento" ? "Un asesor puede verificar el estado de tu expediente. " : "";
    return { answer: intro + demoFlows[intent][0][1], state: { intent, values: [] } };
  }
  if (!state.intent) return answerOnly("Puedo orientarte sobre envíos de vehículos, mercadería, maquinaria o una gestión en curso. ¿Con cuál necesitas ayuda?");
  const fields = demoFlows[state.intent];
  const index = state.values.length;
  const field = fields[index];
  const unavailable = /^(no (lo |la |los |las )?tengo|no (lo )?se|no disponible)[.!]?$/.test(normalized);
  if (!field) return { ...answerOnly("Ya puedes solicitar que te contacte un asesor."), ready: true };
  if (/\?/.test(normalized) || (!field[2].test(normalized) && !unavailable)) {
    return answerOnly("Para retomar tu solicitud, necesito este dato. " + field[1]);
  }
  const values = [...state.values, text];
  const ready = values.length === fields.length;
  const summary = fields.slice(0, values.length).map(([label], i) => label + ": " + values[i]).join("\n");
  return {
    answer: ready ? "Ya tengo los datos para que un asesor revise tu solicitud. Puedes dejar tus datos de contacto." : fields[values.length][1],
    state: { intent: state.intent, values, summary },
    ready,
  };
}

export function WebAssistant({ standalone = false }) {
  const [open,setOpen]=useState(location.pathname==="/asistente"||params.get("asistente")==="1");
  const [id]=useState(()=>crypto.randomUUID());
  const [messages,setMessages]=useState([]);
  const [draft,setDraft]=useState("");
  const composer=useRef(null);
  const [contact,setContact]=useState(contactForm);
  const [ready,setReady]=useState(false);
  const [isComplaint,setIsComplaint]=useState(false);
  const [demoState,setDemoState]=useState({intent:null,values:[]});
  const [saved,setSaved]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    if(!open || standalone) return;
    const close=e=>{if(e.key==="Escape")setOpen(false);};
    window.addEventListener("keydown",close);
    return ()=>window.removeEventListener("keydown",close);
  },[open,standalone]);
  async function send(e) {
    e.preventDefault();
    if(busy||!draft.trim()) return;
    const text=draft.trim();
    setBusy(true);setError("");
    try {
      const data=demo?sampleAnswer(text,demoState):await invoke({id,text,source:params.get("origen")==="whatsapp"?"whatsapp":"web"});
      setMessages([...messages,{role:"user",content:text},{role:"assistant",content:data.answer}]);
      if(demo) setDemoState(data.state);
      setDraft("");setReady(Boolean(data.ready));
      setIsComplaint(Boolean(data.isComplaint));
      if(data.isComplaint) setContact(current=>({...current,complaint:data.complaint||""}));
    } catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  async function submit(e) {
    e.preventDefault();
    if(busy||!contact.consent) return;
    setBusy(true);setError("");
    try {
      const capturedVin = ["vehiculo","embarcado"].includes(demoState.intent) ? demoState.values[0]?.trim().toUpperCase() : "";
      const vin = /^[A-HJ-NPR-Z0-9]{17}$/.test(capturedVin || "") ? capturedVin : null;
      if(demo) sessionStorage.setItem("eyr-assistant-demo",JSON.stringify({id,...contact,vin,created_at:new Date().toISOString(),messages,summary:isComplaint ? "Reclamo · "+contact.complaint : demoState.summary,status:"nueva",consent_at:new Date().toISOString()}));
      else await invoke({id,contact});
      setSaved(true);
    } catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  const conversation = <section className="eyr-chat" aria-label="Asistente virtual de EyR">
      <header>
        <img className="eyr-chat-logo" src={eyrSolutionsLogo} alt="EyR Solutions" />
        <div><strong>Asistente EyR</strong><small>Agencia aduanal y logística</small></div>
        {!standalone && <button type="button" onClick={()=>setOpen(false)} aria-label="Cerrar asistente">×</button>}
      </header>
      {demo && <p className="eyr-chat-notice">Modo de prueba · Respuestas simuladas. Usa datos ficticios.</p>}
      <p className="eyr-chat-notice">Soy un asistente virtual. EyR guarda esta conversación para dar seguimiento a tu consulta.</p>
      <div className="eyr-chat-log" role="log" aria-live="polite" ref={el=>{if(el)el.scrollTop=el.scrollHeight;}}>
        <p>{welcome}</p>
        {messages.map((m,i)=><p className={m.role} key={i}>{m.content}</p>)}
        {busy && !ready && <p className="eyr-chat-thinking">Estoy revisando tu consulta…</p>}
        {saved && <p className="eyr-chat-saved">{demo?"Ficha de prueba guardada.":"Tu solicitud quedó guardada. Un asesor de EyR te escribirá por WhatsApp para continuar."}</p>}
      </div>
      {error && <p role="alert" className="eyr-chat-error">{error}</p>}
      {!saved && (ready
        ? <form className="eyr-chat-contact" onSubmit={submit}>
          {isComplaint && <label>Describe tu reclamo<textarea required minLength={5} maxLength={800} rows={3} value={contact.complaint} placeholder="Cuéntanos qué ocurrió" onChange={e=>setContact({...contact,complaint:e.target.value})}/></label>}
          <label>Nombre<input required maxLength={100} value={contact.name} onChange={e=>setContact({...contact,name:e.target.value})}/></label>
          <label>WhatsApp con código de país<input required type="tel" placeholder="+502…" value={contact.phone} onChange={e=>setContact({...contact,phone:e.target.value})}/></label>
          <label className="eyr-chat-consent"><input type="checkbox" required checked={contact.consent} onChange={e=>setContact({...contact,consent:e.target.checked})}/> Acepto que EyR me contacte por WhatsApp</label>
          <button disabled={busy} type="submit">{busy?"Guardando…":"Solicitar contacto"}</button>
        </form>
        : <div className="eyr-chat-input">
          {messages.length===0 && !busy && <div className="eyr-chat-suggestions" aria-label="Consultas sugeridas">
            {[["Importar vehículo","Quiero importar un vehículo."],["Cotizar mercadería","Quiero cotizar un envío de mercadería."],["Mi vehículo ya viene","Mi vehículo ya viene en camino."]].map(([label,query])=>
              <button key={label} type="button" onClick={()=>{setDraft(query);composer.current?.focus();}}>{label}</button>
            )}
          </div>}
          <form className="eyr-chat-compose" onSubmit={send}>
            <input ref={composer} aria-label="Tu mensaje" value={draft} maxLength={1500} onChange={e=>setDraft(e.target.value)} placeholder="Escribe tu consulta"/>
            <button type="submit" disabled={busy||!draft.trim()}>{busy?"…":"Enviar"}</button>
          </form>
        </div>)}
    </section>;

  if (standalone) return <main className="eyr-assistant eyr-assistant-page">
    <aside className="eyr-assistant-intro">
      <a href="/">← Volver a EyR Solutions</a>
      <div><h1>¿Qué necesitas importar?</h1><p>Cuéntanos qué quieres enviar o en qué etapa va tu gestión. Te ayudamos a dar el siguiente paso.</p></div>
    </aside>
    {conversation}
  </main>;

  return <div className="eyr-assistant">
    {open ? conversation : <button type="button" className="eyr-chat-trigger" onClick={()=>setOpen(true)}>Asistente EyR</button>}
  </div>;
}

const states=["nueva","contactada","cotizada","ganada","descartada"];
function AlertSettings() {
  const [staff,setStaff]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");

  async function load(user,enabled) {
    setBusy(true);setError("");setMessage("");
    try {
      const {data,error}=await supabase.rpc("web_assistant_alert_settings",
        user ? {p_user:user,p_enabled:enabled} : {});
      if(error) throw error;
      setStaff(data);
      if(user) setMessage("Destinatarios actualizados.");
    } catch(e) {
      setError(e.message || "No se pudieron cargar los destinatarios.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(()=>{load();},[]);
  return <section aria-labelledby="assistant-settings-title">
    <h2 id="assistant-settings-title">Destinatarios de avisos</h2>
    <p>Activa a las personas que deben recibir el push cuando entra una consulta con permiso de contacto.</p>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {!staff && busy && <p role="status">Cargando equipo…</p>}
    {!staff && error && <button type="button" onClick={()=>load()}>Reintentar</button>}
    {staff?.map(person => <label className="eyr-sellers-actions" key={person.user_id}>
      <span><input type="checkbox" checked={person.receives_alerts} disabled={busy}
        onChange={event=>load(person.user_id,event.target.checked)} /> {person.full_name}</span>
    </label>)}
  </section>;
}

export function SellerInbox({ embedded = false }) {
  const [access,setAccess]=useState(null);
  const [settings,setSettings]=useState(false);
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
  const Container=embedded?"section":"main";
  return <Container className={embedded?"eyr-sellers crm-assistant-inbox":"eyr-sellers"} aria-labelledby="eyr-inbox-heading">
    <header className="eyr-inbox-heading">
      {embedded?<h2 id="eyr-inbox-heading">Consultas del asistente</h2>:<h1 id="eyr-inbox-heading">Consultas del asistente</h1>}
    </header>
    {error && <p role="alert">{error}</p>}
    {access===null && <p role="status">Verificando acceso…</p>}
    {access===false && embedded && <p role="alert">Esta bandeja está disponible para el equipo autorizado.</p>}
    {access===false && !embedded && <form onSubmit={signIn}><p>Acceso exclusivo para vendedores autorizados.</p><label>Correo<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Contraseña<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button type="submit">Iniciar sesión</button></form>}
    {access?.can_edit_info && <nav className="eyr-sellers-actions" aria-label="Asistente EyR"><button type="button" aria-pressed={!settings} onClick={()=>setSettings(false)}>Consultas</button><button type="button" aria-pressed={settings} onClick={()=>setSettings(true)}>Configuración</button></nav>}
    {access?.can_edit_info && settings && <AlertSettings />}
    {access && !settings && <>
      <p>{demo?"Demostración · ":""}{rows.filter(r=>r.consent_at&&r.status==="nueva").length} solicitudes nuevas con contacto</p>
      {totals && <p>Actividad del mes · {totals.chats} conversaciones · {totals.client} mensajes del cliente · {totals.assistant} respuestas · {totals.contacts} consultas con contacto</p>}
      <button type="button" onClick={load}>Actualizar</button>
      {!rows.length && <p>Aún no hay consultas del asistente.</p>}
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
  </Container>;
}
