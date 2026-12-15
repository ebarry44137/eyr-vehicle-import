import { jsPDF } from "jspdf";
import { caseStatement, currency } from "./caseStatement.js";

const navy = "#092E4C", gold = "#EE9618", ink = "#142F43", slate = "#536878";
const formatDate = iso => String(iso || "").split("-").reverse().join("/");
const money = cents => currency(cents / 100).replace(/\s/g, " ");

function groupRows(rows, keyFor, labelFor) {
  const groups = new Map();
  for (const row of rows) {
    const key = keyFor(row);
    const group = groups.get(key) ?? { label: labelFor(row), charge: 0, paid: 0 };
    group.charge += row.charge;
    group.paid += row.paid;
    groups.set(key, group);
  }
  return [...groups.values()];
}

function limitRows(rows, limit, label) {
  if (rows.length <= limit) return rows;
  const rest = rows.slice(limit - 1);
  return [...rows.slice(0, limit - 1), ...groupRows(rest, () => "", () => label + " (" + rest.length + ")")];
}

export function statementPdf(record, data, stationery, date, grouped, depositAccounts) {
  const doc = new jsPDF({ unit: "pt", format: "letter", compress: true });
  const summary = caseStatement(record, data, grouped);
  const left = 38, right = 574, bottom = 632, width = right - left;
  const amountColumns = [386, 476, 565];
  const image = depositAccounts && doc.getImageProperties(depositAccounts);
  const charges = summary.lines.map(row => ({
    ...row,
    label: row.date ? row.label + " · " + formatDate(row.date) : row.label,
    concept: row.label,
  }));
  const receipts = summary.receipts.flatMap(receipt => [
    ...receipt.allocations.map(part => ({
      label: formatDate(receipt.date) + " · " + part.label,
      date: receipt.date, charge: 0, paid: part.amount,
    })),
    ...(receipt.credit ? [{
      label: formatDate(receipt.date) + " · Saldo a favor",
      date: receipt.date, charge: 0, paid: receipt.credit,
    }] : []),
  ]);
  const byConcept = groupRows(charges, row => row.concept, row => row.concept);
  const byDate = groupRows(receipts, row => row.date, row => formatDate(row.date) || "Sin fecha");
  const normal = { size: 10, leading: 13, padding: 5, bankWidth: width };
  const compact = { size: 9, leading: 11, padding: 3, bankWidth: 450 };

  function text(value, x, top, size = 10, color = ink, bold = false, align = "left") {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color);
    doc.text(String(value), x, top, { align });
  }

  function box(x, top, w, height, color) {
    doc.setFillColor(color);
    doc.rect(x, top, w, height, "F");
  }

  function wrap(value, maxWidth, size, bold = false) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(String(value ?? ""), maxWidth);
    if (lines.length <= 2) return lines;
    let last = lines[1].trimEnd();
    while (last && doc.getTextWidth(last + "...") > maxWidth) last = last.slice(0, -1);
    return [lines[0], last + "..."];
  }

  const name = wrap(record.client_name || "Sin nombre registrado", width, 15, true);
  const vehicle = wrap([record.model_year, record.make, record.model || record.vehicle_model].filter(Boolean).join(" · "), width, 10);
  const vin = record.vin ? wrap("VIN   " + record.vin, width, 9) : [];
  const infoEnd = 215 + name.length * 17 + vehicle.length * 13 + vin.length * 12 + 7;
  const hasCrane = Number(record.crane_usd) > 0;

  function layout(style, chargeRows, receiptRows, condensed) {
    const measure = rows => rows.map(row => ({
      ...row,
      lines: wrap(row.label, 245, style.size),
    }));
    const listedCharges = measure(summary.credit ? [...chargeRows, {
      label: "Excedente a favor del cliente", charge: 0, paid: summary.credit, credit: true,
    }] : chargeRows);
    const listedReceipts = measure(receiptRows);
    const height = row => row.lines.length * style.leading + style.padding;
    const rowsHeight = rows => rows.reduce((total, row) => total + height(row), 0);
    const bankHeight = image ? style.bankWidth * image.height / image.width : 0;
    const end = infoEnd + 20 + rowsHeight(listedCharges) + 55
      + (hasCrane ? 13 : 0) + (condensed ? 13 : 0)
      + (listedReceipts.length ? 18 + rowsHeight(listedReceipts) : 0)
      + (image ? 10 + bankHeight : 0);
    return { style, listedCharges, listedReceipts, condensed, height, bankHeight, end };
  }

  let plan = layout(normal, charges, receipts, false);
  if (plan.end > bottom) plan = layout(compact, charges, receipts, false);
  if (plan.end > bottom) plan = layout(compact, byConcept, byDate, true);
  for (let limit = 8; plan.end > bottom && limit >= 1; limit--) {
    plan = layout(compact, limitRows(byConcept, limit, "Otros conceptos agrupados"),
      limitRows(byDate, limit, "Otros abonos agrupados"), true);
  }

  doc.addImage(stationery, "PNG", -1.5, -1.5, 615, 795, "eyr-letterhead", "FAST");
  text("Estado de cuenta", left, 162, 27, navy, true);
  text(record.case_code, left, 181, 11, slate, true);
  text("Emitido el " + formatDate(date), right, 181, 10, slate, false, "right");
  box(left, 191, width, 1.4, gold);
  text("CLIENTE", left, 207, 8, slate, true);
  let y = 215;

  function linesAt(lines, size, leading, color, bold = false) {
    for (const line of lines) {
      text(line, left, y + size, size, color, bold);
      y += leading;
    }
  }

  linesAt(name, 15, 17, navy, true);
  linesAt(vehicle, 10, 13, ink);
  linesAt(vin, 9, 12, slate);
  y += 7;
  box(left, y, width, 20, navy);
  text("Concepto", left + 9, y + 14, 9, "#FFFFFF", true);
  ["Cargo", "Pagado", "Pendiente"].forEach((label, i) =>
    text(label, amountColumns[i], y + 14, 9, "#FFFFFF", true, "right"));
  y += 20;

  function renderRow(row, amounts, index) {
    const { size, leading } = plan.style;
    if (index % 2 === 0) box(left, y, width, plan.height(row), "#F2F5F7");
    row.lines.forEach((line, i) => text(line, left + 9, y + size + 2 + i * leading, size));
    amounts.forEach((amount, i) => {
      if (amount !== null) text(amount, amountColumns[i], y + size + 2, size, ink, i === 2, "right");
    });
    y += plan.height(row);
  }

  plan.listedCharges.forEach((row, i) =>
    renderRow(row, [row.credit ? "—" : money(row.charge), money(row.paid), money(row.charge - row.paid)], i));

  box(left, y, width, 21, "#FDF1D9");
  text("Total", left + 9, y + 14, 10, navy, true);
  [summary.charge, summary.paid, summary.balance].forEach((value, i) =>
    text(money(value), amountColumns[i], y + 14, 10, navy, true, "right"));
  y += 24;
  box(left, y, width, 29, navy);
  box(left, y, 4, 29, gold);
  text(summary.balance < 0 ? "Saldo a favor" : "Saldo pendiente", left + 12, y + 19, 12, "#FFFFFF", true);
  text(money(Math.abs(summary.balance)), right - 12, y + 20, 16, "#FFFFFF", true, "right");
  y += 31;

  if (hasCrane) linesAt(["Grúa cotizada por separado en USD: US$ " + Number(record.crane_usd).toFixed(2)], 9, 13, slate);
  if (plan.condensed) linesAt(["Resumen de movimientos. Consultá el detalle completo en el portal."], 9, 13, slate);
  if (plan.listedReceipts.length) {
    text("Abonos recibidos", left, y + 13, 11, navy, true);
    y += 18;
    plan.listedReceipts.forEach((row, i) => renderRow(row, [null, null, money(row.paid)], i));
  }
  if (image) {
    doc.addImage(depositAccounts, "PNG", left + (width - plan.style.bankWidth) / 2, y + 10,
      plan.style.bankWidth, plan.bankHeight, "eyr-deposit-accounts", "FAST");
  }
  text("1 / 1", right, 651, 8, slate, false, "right");
  doc.setProperties({ title: "Estado de cuenta " + record.case_code, author: "EyR Solutions" });
  return doc;
}
