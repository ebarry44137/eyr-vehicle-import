import { jsPDF } from "jspdf";
import { currency } from "./caseStatement.js";

const navy = "#092E4C";
const money = amount => currency(amount).replace(/\s/g, " ");
const date = iso => iso ? iso.split("-").reverse().join("/") : "—";

export function dispatchReportPdf({ rows, monthly, title, range, summary, stationery, sample = false }) {
  const doc = new jsPDF({ unit: "pt", format: "letter", compress: true });
  const x = 38;
  const width = 536;
  const columns = monthly
    ? [["Fecha de pago", 68], ["Salida de puerto", 75], ["Expediente / vehículo", 145], ["Cliente", 108], ["Empleado", 72], ["Pagado", 68]]
    : [["Salida de puerto", 70], ["Expediente / vehículo", 120], ["Cliente", 105], ["Empleado", 72], ["Cargo", 55], ["Pagado", 55], ["Pendiente", 59]];
  let y;

  function page() {
    doc.addImage(stationery, "PNG", -1.5, -1.5, 615, 795, "eyr-letterhead", "FAST");
    doc.setTextColor(navy);
    doc.setFont("helvetica", "bold").setFontSize(21).text(title, x, 160);
    doc.setFont("helvetica", "normal").setFontSize(10).text(
      (monthly ? "Fecha de pago · " : "Lunes a sábado · ") + range, x, 180
    );
    if (sample) doc.text("Datos de ejemplo", x + width, 180, { align: "right" });
    doc.setDrawColor("#EE9618").setLineWidth(1.6).line(x, 190, x + width, 190);
    doc.setFillColor(navy).rect(x, 204, width, 23, "F");
    doc.setTextColor("#FFFFFF").setFont("helvetica", "bold").setFontSize(9);
    let cell = x;
    for (const [label, size] of columns) {
      doc.text(label, cell + 5, 219);
      cell += size;
    }
    y = 227;
  }

  page();
  for (const [index, row] of rows.entries()) {
    doc.setFont("helvetica", "normal").setFontSize(9);
    const vehicleColumn = monthly ? 2 : 1;
    const vehicle = doc.splitTextToSize([row.case_code, row.vehicle, "VIN " + (row.vin || "—")].join("\n"), columns[vehicleColumn][1] - 10);
    const client = doc.splitTextToSize(row.client_name?.trim() || "—", columns[vehicleColumn + 1][1] - 10);
    const employee = doc.splitTextToSize(row.employee_name || "—", columns[vehicleColumn + 2][1] - 10);
    const values = monthly
      ? [date(row.payment_date), date(row.exit_date), vehicle, client, employee, money(row.paid)]
      : [date(row.exit_date), vehicle, client, employee, money(row.charge), money(row.paid), money(row.pending)];
    const height = Math.max(39, Math.max(vehicle.length, client.length, employee.length) * 11 + 12);
    if (y + height > 637) {
      doc.addPage();
      page();
    }
    if (index % 2 === 0) doc.setFillColor("#EDF3F8").rect(x, y, width, height, "F");
    doc.setTextColor(navy).setFont("helvetica", "normal").setFontSize(9);
    let cell = x;
    values.forEach((value, column) => {
      const size = columns[column][1];
      if (column > vehicleColumn + 2) doc.text(value, cell + size - 5, y + 14, { align: "right" });
      else doc.text(value, cell + 5, y + 14);
      cell += size;
    });
    y += height;
  }
  if (y + 32 > 655) {
    doc.addPage();
    page();
  }
  doc.setFillColor(navy).rect(x, y + 6, width, 26, "F");
  doc.setTextColor("#FFFFFF").setFont("helvetica", "bold").setFontSize(11);
  doc.text(summary, x + 8, y + 23);
  return doc;
}
