import React from "react";
import { formatCurrency } from "@/lib/format";

const line = "border-slate-200";

const alignClass = (align) =>
  align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";

// One printable table with its total row — used by every statement section.
export default function StatementTable({ columns, rows, empty, totalLabel, totalAmount }) {
  return (
    <>
      <table className="mt-3 w-full table-fixed text-sm">
        <thead>
          <tr className={`border-b text-xs uppercase tracking-wide ${line} text-slate-500`}>
            {columns.map((col) => (
              <th
                key={col.label}
                className={`px-3 py-2 font-medium ${alignClass(col.align)} ${col.width || ""}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={`divide-y ${line}`}>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td
                  key={j}
                  className={`px-3 py-2 align-top ${alignClass(columns[j]?.align)} ${
                    columns[j]?.nowrap ? "whitespace-nowrap" : "break-words"
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="py-3 text-slate-500">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <div className={`mt-3 flex justify-between border-t pt-3 text-sm font-semibold text-slate-900 ${line}`}>
        <span>{totalLabel}</span>
        <span>{formatCurrency(totalAmount)}</span>
      </div>
    </>
  );
}