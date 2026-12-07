export function csvCell(value: unknown) {
  let text = String(value ?? "");
  // Spreadsheet programs may execute formulas even in quoted cells.
  if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function toCsv(rows: unknown[][]) {
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
export function downloadFile(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function dueDate(month: string, day: number) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("Invalid month");
  const year = Number(month.slice(0, 4)),
    m = Number(month.slice(5, 7));
  const last = new Date(year, m, 0).getDate();
  return `${month}-${String(Math.min(last, Math.max(1, day))).padStart(2, "0")}`;
}
export function localDate(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
export function goalProgress(saved: number, target: number) {
  return Math.max(0, Math.min(100, target > 0 ? (saved / target) * 100 : 0));
}
