const SEPARATOR = ";";
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value) {
    let s = value == null ? "" : String(value);
    if (FORMULA_START.test(s)) s = `'${s}`;
    if (/[;"\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
    return s;
}

/** columns: [{ header, value: (row) => any }] */
export function toCsv(columns, rows) {
    const head = columns.map((c) => csvCell(c.header)).join(SEPARATOR);
    const body = rows.map((row) => columns.map((c) => csvCell(c.value(row))).join(SEPARATOR));
    return "﻿" + [head, ...body].join("\r\n");
}

export function downloadCsv(filename, csv) {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
