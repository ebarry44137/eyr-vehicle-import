const officialUrl = "https://www.eyrsolutionsgt.com/verificar-cotizacion";
export const quoteDateGT = value => new Date(value).toLocaleDateString("es-GT", { timeZone: "America/Guatemala" });
export const formatVerificationCode = code => code.toUpperCase().match(/.{1,8}/g).join("-");
export const createPreviewVerificationQr = () => verificationQr(officialUrl);

export async function issueQuoteVerification(db, details) {
  const { data, error } = await db.rpc("eyr_issue_quote_verification", details);
  if (error) throw new Error(error.message);
  if (!data?.code || !data?.issued_at || !data?.expires_at) {
    throw new Error("No se registró el código de verificación de la cotización.");
  }
  return { ...data, qr: await verificationQr(officialUrl + "#" + data.code) };
}

export function abbreviatedName(name) {
  const words = String(name || "").normalize("NFC").match(/[\p{L}’'-]+/gu) || [];
  return words.length >= 2 ? `${words[0].slice(0, 60)} ${Array.from(words[1])[0].toUpperCase()}.` : null;
}

async function verificationQr(url) {
  const { default: encoder } = await import("qrcode");
  const { modules } = encoder.create(url, { errorCorrectionLevel: "H" });
  const n = modules.size;
  const unit = 18;
  const margin = 4 * unit;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = (n + 8) * unit;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const finders = [[0, 0], [0, n - 7], [n - 7, 0]];
  const inFinder = (y, x) => finders.some(([fy, fx]) => y >= fy && y < fy + 7 && x >= fx && x < fx + 7);
  const dark = (y, x) => y < n && x < n && modules.get(y, x) && !inFinder(y, x);
  const disc = (x, y, r) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const gradient = ctx.createLinearGradient(margin, 0, margin + n * unit, 0);
  gradient.addColorStop(0, "#007BBB");
  gradient.addColorStop(1, "#191921");
  ctx.fillStyle = gradient;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!dark(y, x)) continue;
      const px = margin + x * unit, py = margin + y * unit;
      disc(px + unit / 2, py + unit / 2, unit / 2);
      if (dark(y, x + 1)) ctx.fillRect(px + unit / 2, py, unit, unit);
      if (dark(y + 1, x)) ctx.fillRect(px, py + unit / 2, unit, unit);
      if (dark(y + 1, x) && dark(y, x + 1) && dark(y + 1, x + 1)) {
        ctx.fillRect(px + unit / 2, py + unit / 2, unit, unit);
      }
    }
  }
  for (const [y, x] of finders) {
    const cx = margin + (x + 3.5) * unit, cy = margin + (y + 3.5) * unit;
    ctx.fillStyle = "#191921";
    disc(cx, cy, 3.5 * unit);
    ctx.fillStyle = "#fff";
    disc(cx, cy, 2.5 * unit);
    ctx.fillStyle = "#096994";
    disc(cx, cy, 1.5 * unit);
  }

  const logo = new Image();
  logo.src = "/branding/icon-192.png";
  await logo.decode();
  const center = canvas.width / 2;
  const panelSize = 7 * unit;
  const logoSize = 5.5 * unit;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(center - panelSize / 2, center - panelSize / 2, panelSize, panelSize, unit);
  ctx.fill();
  ctx.drawImage(logo, center - logoSize / 2, center - logoSize / 2, logoSize, logoSize);
  return canvas.toDataURL("image/png");
}

export async function appendQuoteVerification(clone, issue) {
  if (!issue) return;
  const doc = clone.ownerDocument;
  const preview = clone.querySelector("[data-quote-verification-preview]");
  const section = doc.createElement("section");
  section.className = "quote-verification-document";
  const image = doc.createElement("img");
  image.src = issue.qr;
  image.alt = "Código QR para verificar la cotización";
  image.width = 165;
  image.height = 165;
  const copy = doc.createElement("div");
  const heading = doc.createElement("strong");
  heading.textContent = "Verificá tu cotización";
  const code = doc.createElement("code");
  code.textContent = formatVerificationCode(issue.code);
  const domain = doc.createElement("b");
  domain.textContent = "eyrsolutionsgt.com/verificar-cotizacion";
  const direction = doc.createElement("span");
  direction.textContent = "Compará el folio, el monto y los datos de pago antes de depositar.";
  copy.append(heading, code, domain, direction);
  if (issue.recipient) {
    const recipient = doc.createElement("span");
    recipient.textContent = "Emitida para " + issue.recipient;
    copy.append(recipient);
  }
  section.append(image, copy);
  preview.replaceWith(section);
  clone.querySelector("[data-quote-issued-date]").textContent = quoteDateGT(issue.issued_at);
  clone.querySelector("[data-quote-issued-folio]").textContent = issue.folio;
  clone.querySelector("[data-quote-expiry]").textContent = quoteDateGT(issue.expires_at);
  await image.decode();
}
