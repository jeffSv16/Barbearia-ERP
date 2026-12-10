/** Exporta tabela para CSV compatível com Excel em português (UTF-8 BOM + ponto e vírgula). */
export function exportToCSV(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>,
): void {
  const escape = (cell: string | number) => {
    const s = String(cell ?? "");
    if (s.includes(";") || s.includes('"') || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [
    headers.map(escape).join(";"),
    ...rows.map((r) => r.map(escape).join(";")),
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
