import { useEffect, useState } from "react";
import { createPreviewVerificationQr } from "./quoteVerification";

export default function QuoteVerificationPreview() {
  const [qr, setQr] = useState("");
  useEffect(() => {
    let mounted = true;
    createPreviewVerificationQr().then(image => {
      if (mounted) setQr(image);
    }).catch(error => console.error("No se pudo preparar la vista previa del QR", error));
    return () => { mounted = false; };
  }, []);

  return (
    <section className="quote-verification-document" data-quote-verification-preview>
      {qr && <img src={qr} width="165" height="165" alt="Código QR de muestra" />}
      <div>
        <strong>Verificá tu cotización</strong>
        <span>{qr ? "QR de muestra" : "Vista previa de verificación"}</span>
        <span>El código único se genera al descargar la cotización.</span>
      </div>
    </section>
  );
}
