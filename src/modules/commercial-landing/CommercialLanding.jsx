import { recordSiteEvent, trackPublicLink } from "../site-statistics/useSiteStatistics";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { agencyEmails, agencySocialLinks, agencyHours } from "./agencyContact.js";
import TikTokShowcase from "./TikTokShowcase.jsx";
import "./commercial-landing.css";

const VehicleTrackingModal = lazy(() => import("../vehicle-tracking/VehicleTrackingModal.jsx"));

const asset = (name) => `/commercial/${name}.webp`;
const heroSlides = [
  { image: "hero", label: "Importación de vehículos", lead: "TU PRÓXIMO VEHÍCULO.", accent: "MÁS CERCA.", copy: "Desde Estados Unidos hasta Guatemala. Transporte, logística y gestión aduanal con un equipo que te acompaña." },
  { image: "port", label: "Logística internacional", lead: "DE ORIGEN A DESTINO.", accent: "CONECTADOS.", copy: "Tu operación necesita más que un traslado. Coordinamos los pasos para que sepás cómo avanzar." },
  { image: "documents", label: "Gestión aduanal", lead: "CADA TRÁMITE.", accent: "CON CLARIDAD.", copy: "Orientación documental y gestión aduanal en Guatemala, según las necesidades de tu importación." },
];
const services = [
  { name: "Transporte desde USA", image: "transport", copy: "Tu vehículo, desde el origen hasta Guatemala. Coordinamos el transporte según tu operación." },
  { name: "Logística internacional", image: "port", copy: "Conectamos las etapas de tu importación con coordinación y atención personalizada." },
  { name: "Gestión aduanal", image: "documents", copy: "Te orientamos con la documentación y los trámites aduanales en destino." },
];
const steps = [
  ["Recepción en yarda USA", "Recibimos el vehículo y documentamos su condición.", "transport"],
  ["Carga en contenedor", "Preparamos y aseguramos el vehículo para el embarque.", "hero"],
  ["Tránsito marítimo", "El buque lleva el contenedor rumbo a Guatemala.", "port"],
  ["Llegada a Puerto Barrios", "Coordinamos la gestión aduanal y la entrega del vehículo.", "documents"],
];
// Outlines from johan/world.geo.json, projected independently for the splash.
const routePath = "M285.9 82.6 C390 18 454 228 658.8 131.8";
const questions = [
  ["¿Puedo consultar si aún no tengo un VIN?", "Sí. Contanos qué servicio necesitás y en qué etapa estás. Para consultar un vehículo en el cotizador, sí necesitás su VIN."],
  ["¿Ofrecen solo gestión aduanal?", "Sí. Podés consultar por gestión aduanal o por una operación que también incluya transporte y coordinación logística. Revisamos el alcance según tu caso."],
  ["¿La estimación del cotizador es un precio definitivo?", "No. Es una referencia para evaluar tu importación. Los valores y servicios aplicables deben revisarse antes de confirmar la operación."],
];

function Icon({ kind = "arrow", ...props }) {
  const paths = {
    arrow: <><path d="M4 12h15M13 5l7 7-7 7" /></>,
    chat: <><path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l1.9-5.4A8.5 8.5 0 1 1 21 11.5Z" /><path d="M8 8c0 4 4 7 7 7l1-2-3-1-1 1-2-2 1-1-1-3Z" /></>,
    person: <><circle cx="12" cy="7" r="3" /><path d="M5 21v-3a7 7 0 0 1 14 0v3M3 21h18" /></>,
    globe: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>,
    document: <><path d="M6 3h9l4 4v14H6ZM14 3v5h5M9 12h7M9 16h7" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 6 9 7 9-7" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    facebook: <><path d="M14 21v-8h3l.5-4H14V7c0-1 .5-2 2-2h2V2h-3c-3 0-5 2-5 5v2H7v4h3v8" /></>,
    instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".7" /></>,
    tiktok: <><path d="M14 3v12a4 4 0 1 1-4-4M14 3c1 4 3 5 6 5v3c-3 0-5-1-6-2" /></>,
    linkedin: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7 10v7M11 17v-7M11 13c0-4 6-4 6 0v4" /><circle cx="7" cy="7" r=".6" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[kind]}</svg>;
}

const journeyScenes = [
    <path d="M3 21h26M5 21V10l11-6 11 6v11M9 21v-8h14v8M8 26h16M12 13v8m8-8v8" />,
    <path d="M3 8h26v16H3zM7 9v14m4-14v14m5-14v14m5-14v14m4-14v14M3 27h26" />,
    <path d="M3 18h26l-5 7H8zM8 18v-5h12v5m1 0V9h5v9M11 13V9h6v4M3 28c2 2 4 2 6 0 2 2 4 2 6 0 2 2 4 2 6 0 2 2 4 2 6 0" />,
    <><path d="M3 21v-5l3-2 4-6h12l4 6 3 2v5h-4m-18 0H3m9 0h8M7 14h18" /><circle cx="9" cy="21" r="3" /><circle cx="23" cy="21" r="3" /></>,
  ];
const pageTripArt = [
  <><path fill="#a4c1d6" d="M6 44h52v7H6z"/><path fill="#efb068" d="M11 41V23l21-14 21 14v18z"/><path fill="#b64d32" d="M7 24 32 7l25 17-4 5-21-14-21 14z"/><path fill="#47718a" d="M22 42V25h20v17z"/><path fill="#ffd586" d="M25 36l4-6h7l4 6v6H25z"/><path fill="#fff5d2" d="M29 36l2-4h4l2 4z"/><path stroke="#203145" strokeWidth="3" strokeLinecap="round" d="M28 42v1m9-1v1"/></>,
  <>
    <ellipse cx="33" cy="53" rx="29" ry="4" fill="#030d17" opacity=".55" />
    <path d="M4 18 20 8l41 8-14 11z" fill="#ffc878" />
    <path d="M4 18 47 27v26L4 43z" fill="#e87918" stroke="#41241f" strokeWidth="1.2" />
    <path d="M47 27 61 16v26L47 53z" fill="#a74b10" stroke="#41241f" strokeWidth="1.2" />
    {[8, 13, 18, 23, 28, 33, 38, 43].map(x => <path key={x} d={`M${x} ${21 + (x - 4) * .21}v20`} stroke="#ffad59" strokeWidth="1.4" />)}
    <path d="m50 28 8-6v18l-8 7zm4-3v19" fill="none" stroke="#ffd59f" strokeWidth="1" />
    <path d="M52 29v14m4-17v14" stroke="#d0d8dc" strokeWidth="1.3" />
    <path d="m4 18 43 9 14-11M4 43l43 10 14-11" fill="none" stroke="#ffaf51" strokeWidth="1.4" />
  </>,
  <>
    <path d="M2 49q7-4 15 0t15 0 15 0 15 0v4q-7-4-15 0t-15 0-15 0-15 0Z" fill="#68bede" opacity=".88" />
    <path d="M2 37h60L52 49H15l-8-5z" fill="#a93d37" stroke="#0b1926" strokeWidth="1.2" />
    <path d="M2 36h60l-5 7H8z" fill="#28485f" />
    <path d="M8 42h49" stroke="#f4ba84" strokeWidth="1" />
    <path d="M12 28h10v8H12zM23 28h10v8H23zM34 28h10v8H34z" fill="#db784f" stroke="#233747" strokeWidth=".9" />
    <path d="M17 21h10v7H17zM28 21h10v7H28z" fill="#e9ae5d" stroke="#36495c" strokeWidth=".9" />
    <path d="M46 19h10v17H44v-9h2z" fill="#eaf0ed" stroke="#203c54" strokeWidth="1" />
    <path d="M47 21h8v4h-8z" fill="#5596ae" />
    <path d="M51 19v-8m-4 4h8" stroke="#c8dfe9" strokeWidth="1.3" />
  </>,
  <>
    <ellipse cx="33" cy="50" rx="28" ry="4" fill="#071421" opacity=".66" />
    <path d="m5 35 5-9 17-3 7-8h15l10 9 3 11-3 10H8l-3-4z" fill="#dd7925" stroke="#27394b" strokeWidth="1.4" />
    <path d="m10 26 17-3 7-8h15l10 9-8 2-21 1-8 5H5z" fill="#ffc278" />
    <path d="m30 24 6-7h12l7 7z" fill="#6ba4b9" stroke="#344e62" strokeWidth="1.1" />
    <path d="M42 17v7m8 4v12M29 29v10" fill="none" stroke="#46596a" strokeWidth="1.2" />
    <path d="m6 34 13-1v4H6z" fill="#fcf0ba" />
    <path d="m6 38 14-1-2 5H7z" fill="#27394a" />
    <path d="M12 39h7m-6 2h5" stroke="#b6c6d1" strokeWidth="1" />
    <path d="M58 28h3v4h-3z" fill="#e24d41" />
    <circle cx="21" cy="44" r="6" fill="#192735" /><circle cx="51" cy="44" r="6" fill="#192735" />
    <circle cx="21" cy="44" r="3" fill="#9caebc" /><circle cx="51" cy="44" r="3" fill="#9caebc" />
  </>,
];

function PageJourney() {
  const rail = useRef(null);

  useEffect(() => {
    const indicator = rail.current;
    const page = document.scrollingElement;
    if (!page) return;

    let frame = 0;
    function update() {
      frame = 0;
      const maxScroll = page.scrollHeight - page.clientHeight;
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, page.scrollTop / maxScroll)) : 0;
      indicator.style.setProperty("--ec-page-trip", progress);
      indicator.dataset.stage = String(Math.min(3, Math.floor(progress * 3 + 0.001)));
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(indicator.closest(".eyr-commercial"));
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="ec-page-trip" ref={rail} data-stage="0" aria-hidden="true">
      <div className="ec-page-trip-track">
        <div className="ec-page-trip-fill" />
        <div className="ec-page-trip-marker">
          {pageTripArt.map((scene, index) => (
            <svg key={index} data-stage={index} viewBox="0 0 64 60">{scene}</svg>
          ))}
        </div>
        {pageTripArt.map((_, index) => (
          <div key={index} className="ec-page-trip-stop" style={{ "--ec-stop-position": `${index / (pageTripArt.length - 1) * 100}%` }} />
        ))}
      </div>
    </div>
  );
}

function ImportJourney() {
  const route = useRef(null);
  useEffect(() => {
    const element = route.current;
    let frame = 0;
    function update() {
      frame = 0;
      const { top, height } = element.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (window.innerHeight * 0.58 - top - height / 8) / (height * 0.75)));
      element.style.setProperty("--ec-trip-progress", progress);
      element.dataset.stage = String(Math.min(3, Math.floor(progress * 3 + 0.15)));
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.cancelAnimationFrame(frame);
    };
  }, []);


  return (
    <ol className="ec-trip" ref={route}>
      {steps.map(([title, copy, image], index) => (
        <li key={title} className="ec-trip-stop">
          <span className="ec-trip-icon" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{journeyScenes[index]}</svg>
          </span>
          <div className="ec-trip-copy"><h3>{title}</h3><p>{copy}</p></div>
          <img src={asset(image)} alt="" width="640" height="400" loading="lazy" />
        </li>
      ))}
    </ol>
  );
}

function AgencyContactDetails({ whatsappUrl, whatsappReady, number }) {
  return <div className="ec-agency-details">
    <p className="ec-contact-label">CONTACTO DIRECTO</p>
    {agencyEmails.map((contact) => <a className="ec-email-contact" href={`mailto:${contact.email}`} key={contact.email}><span className="ec-email-icon"><Icon kind="mail" /></span><span><small>{contact.area} · {contact.name}</small><strong>{contact.email}</strong></span><Icon /></a>)}
    {whatsappReady && <a className="ec-contact-number" href={whatsappUrl} target="_blank" rel="noopener noreferrer"><Icon kind="chat" /><span>WhatsApp <strong>+{number}</strong></span><Icon /></a>}
    <p className="ec-contact-location">Puerto Barrios, Izabal · Guatemala</p>
    <div className="ec-business-hours"><span className="ec-hours-icon"><Icon kind="clock" /></span><div><p>HORARIO DE ATENCIÓN</p><div className="ec-hours-slots">{agencyHours.map((hours) => <div key={hours.label}><small>{hours.label}</small>{hours.periods.map((period) => <span key={period.opens}><time dateTime={period.opens}>{period.opens}</time> – <time dateTime={period.closes}>{period.closes}</time></span>)}</div>)}</div></div></div>
    {agencySocialLinks.length > 0 && <nav className="ec-social-links" aria-label="Redes sociales de E&R">{agencySocialLinks.map((social) => <a key={social.platform} href={social.url} target="_blank" rel="noopener noreferrer" aria-label={`E&R Solutions en ${social.label}`}><Icon kind={social.platform} /><span>{social.label}</span></a>)}</nav>}
  </div>;
}

export default function CommercialLanding({ logo, whatsappNumber, settingsLoading, settingsError }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [service, setService] = useState("");
  const [scene, setScene] = useState(0);
  const currentScene = heroSlides[scene];
  const splashRoute = useRef(null);
  const splashShip = useRef(null);
  const [playIntro, setPlayIntro] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    function replayOnReturn(event) {
      if (event.persisted) {
        setPlayIntro(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      }
    }
    window.addEventListener("pageshow", replayOnReturn);
    return () => window.removeEventListener("pageshow", replayOnReturn);
  }, []);

  useEffect(() => {
    if (!playIntro) return;
    const path = splashRoute.current;
    const ship = splashShip.current;
    const length = path.getTotalLength();
    const start = performance.now();
    let frame = 0;
    function moveShip(now) {
      const progress = Math.max(0, Math.min(1, (now - start - 600) / 1800));
      const { x, y } = path.getPointAtLength(length * progress);
      path.style.strokeDashoffset = String(1 - progress);
      ship.setAttribute("transform", `translate(${x} ${y})`);
      if (progress < 1) frame = window.requestAnimationFrame(moveShip);
    }
    frame = window.requestAnimationFrame(moveShip);
    const timeout = window.setTimeout(() => setPlayIntro(false), 3600);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
    };
  }, [playIntro]);
  const [formMessage, setFormMessage] = useState("");
  const number = String(whatsappNumber || "").replace(/\D/g, "");
  const whatsappReady = /^\d{8,15}$/.test(number);
  const whatsappUrl = whatsappReady ? `https://wa.me/${number}?text=${encodeURIComponent("Hola, me interesa conocer los servicios de E&R Solutions para mi importación.")}` : "#contacto";
  const contactProps = whatsappReady ? { href: whatsappUrl, target: "_blank", rel: "noopener noreferrer" } : { href: "#contacto" };

  function submitConsultation(event) {
    event.preventDefault();
    if (!whatsappReady) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    if (name.length < 2 || !/^\d{8,15}$/.test(phone.replace(/\D/g, ""))) {
      setFormMessage("Ingresá tu nombre y un teléfono válido de 8 a 15 dígitos.");
      return;
    }
    const message = ["Hola, E&R Solutions. Quiero asesoría para mi importación.", `Nombre: ${name}`, `WhatsApp: ${phone}`, `Servicio: ${service}`, `Mi operación: ${String(data.get("operation") || "").trim() || "Me gustaría recibir orientación."}`].join("\n");
    void recordSiteEvent("portada", "whatsapp");
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    setFormMessage("Tu consulta está preparada. Completá el envío del mensaje en WhatsApp para contactar al equipo. Si no se abrió, permití la nueva pestaña y volvé a intentar.");
  }

  return (
    <div className="eyr-commercial" onClickCapture={event => trackPublicLink("portada", event)}>
      <a href="#contenido-comercial" className="ec-skip">Saltar al contenido</a>
      {playIntro && (
        <div className="ec-splash" aria-hidden="true">
          <div className="ec-splash-content">
            <img src={logo} alt="" width="200" height="81" />
            <svg className="ec-splash-map" viewBox="0 0 720 270" aria-hidden="true">
              <path className="ec-map-land" d="M191.2 16.7L192.2 20.2L193.8 21.3L197.4 21.7L202.7 22.8L207.8 24.8L212 24L218.4 25.7L220.1 25.6L224.7 23.7L229.6 26.1L234.7 28.6L238.9 30.8L242.9 32.9L243.4 34.6L244.6 35.3L244.3 35.9L245.7 36.1L246.7 35.4L247 37L248 38L249.5 38L250.2 38.8L249.6 40L255 43L256.1 49L257.1 54.6L255.6 58.5L253.2 62.1L252 64.4L251.9 65.1L252.5 66L254.3 67L255.6 67L261.6 63.5L267 62.5L273.8 59.3L273.9 58.6L273.4 56.6L272.6 55.3L274.9 54.3L280 54.3L284.8 54.3L286.4 51.7L287.1 51.2L292.6 46.5L294.9 45.3L302.8 45.3L312.4 45.3L312.9 43.6L314.6 43.3L316.8 42.3L318.6 39.3L320.2 34.3L324.2 29.3L325.9 31L329.4 29.9L331.7 31.8L331.7 40.7L335.1 44.4L336 46.6L330.5 49.7L325.1 52L319.6 53.9L316.9 57.8L316 59.2L315.9 62.7L317.7 66.2L319.8 66.3L319.3 63.9L320.8 65.4L320.4 67.3L316.9 68.3L314.4 68.2L310.6 69.3L308.3 69.7L305.3 70L300.9 71.9L308.6 70.6L310.1 71.9L302.8 73.8L299.5 73.8L299.7 73L298.1 74.9L299.6 75.2L298.5 79.8L294.7 84.9L294.3 83.2L293.2 82.9L291.5 81.2L292.6 84.7L293.9 85.9L293.9 88.4L292.3 90.9L289.4 96.1L288.9 95.9L290.5 91.4L287.8 88.9L287.2 83.5L286.2 86.3L287.3 90.5L283.9 89.4L287.5 91.5L287.7 97.8L289.2 98.2L289.7 100.5L290.5 107L287.2 111.8L281.8 113.8L278.4 117.6L275.8 118L273.1 120.4L272.4 122.6L266.7 126.8L263.8 130L261.3 133.8L260.5 138.5L261.4 143L263.2 148.6L265.5 153.2L265.5 156L268 163.6L267.8 168L267.6 170.5L266.3 174.5L264.7 175.3L262.2 174.6L261.3 171.7L259.4 170.2L256.6 164.6L254.2 159.6L253.4 157L254.5 152.7L253 149.1L249 143.6L246.9 142.6L241.7 145.6L240.8 145.3L238.2 142.2L235 140.6L229.1 141.4L224.5 140.7L220.5 141.2L218.4 142.2L219.3 143.9L219.2 146.6L220.3 147.9L219.4 148.7L217.4 147.7L215.5 149L211.7 148.8L207.8 145.3L203.3 146.1L199.5 144.6L196.3 145.1L191.9 146.6L187.2 151.5L182 154.3L179.2 157.4L178 160.3L177.9 164.8L178.2 168L179.2 170.2L177.1 170.4L173.5 168.9L169.4 166.9L167.9 163.9L166.8 159.3L163.7 155.6L161.9 151.7L159.3 147.3L155.7 144.7L151.4 144.8L148.1 149.9L143.8 148L141.1 146L139.8 142.4L138.1 139L135 136.2L132.4 134.1L130.5 131.8L121.5 131.8L121.5 134.5L117.3 134.5L107 134.5L95.2 129.9L87.3 126.7L87.8 125.5L81.2 126.2L75.3 126.7L74.4 123.3L71 119.6L68.6 118.8L68.1 116.9L65.1 116.6L63.3 114.8L58.4 114.2L57.1 113.1L56.5 109.6L51.4 103L47.1 93.9L47.3 92.4L45 90.3L41 84.8L40.3 79.5L37.5 75.9L38.6 70.5L38.5 64.9L36.8 59.9L38.8 53.7L39.5 47.8L40.1 41.9L39.2 33.1L37.5 27.6L36 24.5L36.6 23.2L44.1 25.5L46.9 31.6L48.2 29.9L47.4 24.5L45.6 19.2L60.4 19.2L75.8 19.2L80.9 19.2L96.7 19.2L112.1 19.2L127.7 19.2L143.3 19.2L160.9 19.2L178.7 19.2L189.5 19.2L189.5 16.7L191.2 16.7Z" />
              <path className="ec-map-land" d="M605.2 205L586.7 198.5L564.3 197.8L547.8 190.4L528.4 174.9L529.3 164L533.4 155.2L528.3 148.2L545.7 117.7L591.9 117.6L592.9 104.8L587 102.5L583 94.4L569.7 85.7L556.3 73.2L572.6 73.2L572.6 52.1L606.2 52L639.6 52.4L639.3 82.1L636.5 124.4L647.2 124.4L659 131.2L662.1 125.6L672.7 130.4L656.3 144.6L639.2 155.1L636.6 162.3L639.5 169.7L632 179.2L623.6 181.5L625.5 185.9L618.7 190.1L606.4 199.5L605.2 205Z" />
              <path className="ec-splash-guide" d={routePath} />
              <path ref={splashRoute} className="ec-splash-draw" d={routePath} pathLength="1" />
              <circle cx="285.9" cy="82.6" r="8" />
              <circle cx="658.8" cy="131.8" r="8" />
              <g ref={splashShip} className="ec-splash-beacon" transform="translate(285.9 82.6)">
                <g transform="translate(26.2 -37) scale(-.8 .8)">
                  {pageTripArt[2]}
                </g>
              </g>
              <text x="164" y="207" textAnchor="middle">ESTADOS UNIDOS</text>
              <text x="615" y="233" textAnchor="middle">GUATEMALA</text>
            </svg>
          </div>
        </div>
      )}
      {!trackingOpen && <PageJourney />}
      <header className="ec-header">
        <div className="ec-wrap ec-header-inner">
          <a href="/" className="ec-brand" aria-label="E&R Solutions, inicio"><img src={logo} alt="E&R Solutions · Agencia Aduanal" width="200" height="81" /></a>
          <button type="button" className="ec-menu-toggle" aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"} aria-expanded={menuOpen} aria-controls="ec-navigation" onClick={() => setMenuOpen(!menuOpen)}><Icon kind={menuOpen ? "close" : "menu"} /></button>
          <nav id="ec-navigation" className={menuOpen ? "ec-navigation ec-navigation-open" : "ec-navigation"} aria-label="Navegación principal" onClick={() => setMenuOpen(false)}>
            <a href="#inicio">Inicio</a><a href="#servicios">Servicios</a><a href="#como-importar">Cómo importar</a><a href="/cotizador">Cotizador</a><a href="#contacto">Contacto</a><button type="button" className="ec-tracking-nav" data-tracking-trigger onClick={()=>setTrackingOpen(true)}>Seguimiento</button><a href="/portal" className="ec-button ec-button-orange">Portal de clientes <Icon /></a><a href="/app" className="ec-button ec-system-access"><Icon kind="person" /> Acceso a EyR</a>
          </nav>
        </div>
      </header>
      <main id="contenido-comercial">
        <section id="inicio" className="ec-hero-shell" aria-labelledby="ec-title">
          <div className="ec-hero-scene">
            {heroSlides.map((item, index) => <img key={item.image} className={index === scene ? "ec-hero-image ec-scene-active" : "ec-hero-image"} src={asset(item.image)} alt="" fetchPriority={index === 0 ? "high" : "auto"} loading={index === 0 ? "eager" : "lazy"} width="1536" height="1024" />)}
            <div className="ec-hero-overlay" /><div className="ec-port-reflections" aria-hidden="true" />
            <div className="ec-wrap ec-hero">
              <div className="ec-hero-copy">
                <p className="ec-eyebrow"><span className="ec-live-dot" /> E&R Solutions · Guatemala</p>
                <div className="ec-scene-text" key={scene}>
                  <h1 id="ec-title">{currentScene.lead}<br /><em>{currentScene.accent}</em></h1>
                  <p className="ec-hero-description">{currentScene.copy}</p>
                </div>
                <ul className="ec-trust"><li><Icon kind="globe" /> Transporte desde USA</li><li><Icon kind="document" /> Logística y gestión aduanal</li><li><Icon kind="person" /> Atención personalizada</li></ul>
                <div className="ec-entry-actions">
                  <a href="/cotizador"><Icon kind="document" /><span><strong>Quiero importar</strong><small>Abrir el cotizador</small></span><Icon /></a>
                  <button type="button" data-tracking-trigger onClick={() => setTrackingOpen(true)}><Icon kind="globe" /><span><strong>Mi vehículo ya viene</strong><small>Rastrear por VIN</small></span><Icon /></button>
                </div>
              </div>
              <div className="ec-scene-controls"><div className="ec-scene-buttons" role="group" aria-label="Escenas de nuestros servicios">{heroSlides.map((item, index) => <button type="button" key={item.image} aria-label={`Ver ${item.label}`} aria-pressed={scene === index} onClick={() => setScene(index)}><span>0{index + 1}</span><i /></button>)}</div><span className="ec-scene-caption">{currentScene.label}</span></div>
            </div>
          </div>
        </section>
        <section id="servicios" className="ec-section ec-services" aria-labelledby="ec-services-title"><div className="ec-wrap">
          <div className="ec-section-heading"><div><p className="ec-eyebrow">EL RESPALDO QUE NECESITÁS</p><h2 id="ec-services-title">UNA AGENCIA.<br /><em>TODA TU IMPORTACIÓN.</em></h2></div><p>Tu operación tiene distintas etapas.<br />Con E&R, encontrás un equipo para conectarlas.</p></div>
          <div className="ec-service-grid">{services.map((item, index) => <article className="ec-service-card" key={item.name}><div className="ec-service-top"><span className="ec-service-index">0{index + 1}</span><Icon kind={["globe", "arrow", "document"][index]} /></div><h3>{item.name}</h3><p>{item.copy}</p><a href="#contacto" onClick={() => setService(item.name)}>Consultar servicio <Icon /></a></article>)}</div>
          <div className="ec-service-note"><span>¿Solo necesitás una parte del proceso?</span><a href="#contacto" onClick={() => setService("Necesito orientación")}>CONTANOS TU CASO <Icon /></a></div>
        </div></section>
        <TikTokShowcase />
        <section className="ec-section ec-story" aria-labelledby="ec-story-title"><div className="ec-wrap">
          <div className="ec-section-heading"><div><p className="ec-eyebrow">VEHÍCULOS · LOGÍSTICA · ADUANAS</p><h2 id="ec-story-title">CADA ETAPA,<br /><em>CONECTADA.</em></h2></div><p>Desde la coordinación del transporte hasta la documentación en destino. Conocé las áreas en las que podemos acompañarte.</p></div>
          <div className="ec-story-grid"><article className="ec-story-tall"><img src={asset("port")} alt="Ilustración de un buque portacontenedores en puerto" loading="lazy" width="960" height="428" /><div><span>LOGÍSTICA INTERNACIONAL</span><h3>Unimos origen<br />y destino.</h3></div></article><article><img src={asset("transport")} alt="Imagen ilustrativa de transporte de vehículos" loading="lazy" width="960" height="640" /><div><span>TRANSPORTE DESDE USA</span><h3>Tu vehículo en movimiento.</h3></div></article><article className="ec-story-wide"><img src={asset("documents")} alt="Imagen ilustrativa de revisión de documentos de importación" loading="lazy" width="960" height="640" /><div><span>GESTIÓN ADUANAL</span><h3>Documentos con claridad.</h3></div></article></div>
        </div></section>
        <section id="como-importar" className="ec-section ec-process" aria-labelledby="ec-process-title"><div className="ec-wrap"><p className="ec-eyebrow">ASÍ EMPEZAMOS</p><div className="ec-section-heading"><h2 id="ec-process-title">TU IMPORTACIÓN.<br /><em>PASO A PASO.</em></h2><a href="#contacto" className="ec-text-link">REVISEMOS TU OPERACIÓN <Icon /></a></div><ImportJourney /><p className="ec-photo-note">Imágenes ilustrativas del proceso.</p></div></section>
        <section className="ec-quoter" aria-labelledby="ec-quoter-title"><img className="ec-quoter-image" src={asset("hero")} alt="" loading="lazy" width="1536" height="1024" /><div className="ec-wrap ec-quoter-content"><span className="ec-quoter-badge"><Icon kind="document" /> COTIZADOR DE VEHÍCULOS</span><h2 id="ec-quoter-title">ANTES DE IMPORTAR,<br /><em>HACÉ TUS NÚMEROS.</em></h2><p>Consultá una estimación de tributos y flete.<br />Un primer paso para decidir con información.</p><a href="/cotizador" className="ec-button ec-button-orange">ABRIR COTIZADOR <Icon /></a><small>Valores estimados sujetos a revisión.</small></div></section>
        <section className="ec-section ec-faq" aria-labelledby="ec-faq-title"><div className="ec-wrap ec-faq-grid"><div><p className="ec-eyebrow">HABLEMOS CLARO</p><h2 id="ec-faq-title">TUS DUDAS.<br /><em>NUESTRO PUNTO<br />DE PARTIDA.</em></h2><a {...contactProps} className="ec-text-link">CONSULTANOS <Icon /></a></div><div className="ec-questions">{questions.map(([title, answer], index) => <details key={title} open={index === 0 ? true : undefined}><summary>{title}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div></div></section>
        <section id="contacto" className="ec-contact ec-section" aria-labelledby="ec-contact-title"><div className="ec-wrap ec-contact-grid"><div className="ec-contact-copy"><p className="ec-eyebrow">EL SIGUIENTE PASO ES TUYO</p><h2 id="ec-contact-title">HAGAMOS QUE<br />TU IMPORTACIÓN<br /><em>EMPIECE AQUÍ.</em></h2><p>Contanos qué necesitás y en qué etapa estás. Revisemos juntos cómo podemos acompañarte.</p><a {...contactProps} className="ec-button ec-button-outline"><Icon kind="chat" /> ESCRIBIR POR WHATSAPP</a><AgencyContactDetails whatsappUrl={whatsappUrl} whatsappReady={whatsappReady} number={number} /><div className="ec-contact-signature"><img src={logo} alt="E&R Solutions" width="180" height="73" /><span>Transporte de vehículos.<br />Logística internacional.<br />Gestión aduanal.</span></div></div>
            <form className="ec-contact-form" onSubmit={submitConsultation}>
              <div className="ec-form-row"><label htmlFor="ec-name">Nombre<input id="ec-name" name="name" autoComplete="name" placeholder="Tu nombre completo" required minLength={2} maxLength={100} /></label><label htmlFor="ec-phone">WhatsApp<input id="ec-phone" name="phone" type="tel" autoComplete="tel" placeholder="Tu número de WhatsApp" required maxLength={25} /></label></div>
              <label htmlFor="ec-service">Servicio de interés<select id="ec-service" name="service" value={service} onChange={(event) => setService(event.target.value)} required><option value="">Seleccioná un servicio</option>{services.map((item) => <option key={item.name}>{item.name}</option>)}<option>Importación integral</option><option>Necesito orientación</option></select></label>
              <label htmlFor="ec-operation">Contanos sobre tu operación <span>(opcional)</span><textarea id="ec-operation" name="operation" placeholder="Tipo de vehículo, ubicación actual o servicio que necesitás…" rows={3} maxLength={1000} /></label>
              <label className="ec-consent"><input type="checkbox" required /> <span>He leído la <a href="/politica-de-privacidad">Política de Privacidad</a> y acepto compartir estos datos con E&R por WhatsApp.</span></label>
              <button className="ec-button ec-button-orange" type="submit" disabled={!whatsappReady}>Continuar en WhatsApp <Icon /></button><small>Revisá y enviá el mensaje en WhatsApp para completar tu consulta.</small>
              {!whatsappReady && <p className="ec-form-notice" role="status">{settingsLoading ? "Cargando el contacto de E&R…" : settingsError ? "No pudimos cargar el contacto. Recargá la página o consultá nuestro cotizador." : "El contacto de WhatsApp está temporalmente no disponible. Podés usar el cotizador mientras tanto."} {!settingsLoading && <a href="/cotizador">Abrir cotizador</a>}</p>}
              {formMessage && <p className="ec-form-notice" role="status">{formMessage}</p>}
            </form>
          </div></section>
      </main>
      <footer className="ec-footer"><div className="ec-wrap"><div className="ec-footer-top"><a href="/" className="ec-brand"><img src={logo} alt="E&R Solutions · Agencia Aduanal" loading="lazy" width="180" height="73" /></a><p>De Estados Unidos a Guatemala.<br /><strong>Con E&R Solutions.</strong></p><a href="#inicio" className="ec-back-top">VOLVER ARRIBA ↑</a></div><div className="ec-footer-bottom"><nav aria-label="Enlaces del sitio"><a href="/cotizador">Cotizador</a><a href="/verificar-cotizacion">Verificar cotización</a><a href="/portal">Portal de clientes</a><a href="/app">Acceso a EyR</a><a href="/politica-de-privacidad">Política de Privacidad</a><a href="/eliminacion-de-datos">Eliminación de Datos</a></nav><p className="ec-photo-note">Imágenes ilustrativas de servicios logísticos.</p></div></div></footer>
      {trackingOpen&&<Suspense fallback={<p className="ec-tracking-loading" role="status">Abriendo seguimiento…</p>}><VehicleTrackingModal onClose={()=>setTrackingOpen(false)} contactHref="#contacto" /></Suspense>}
      <a {...contactProps} className="ec-floating-chat" aria-label={whatsappReady ? "Contactar a E&R por WhatsApp" : "Ver opciones de contacto"}><Icon kind="chat" /></a>
    </div>
  );
}
