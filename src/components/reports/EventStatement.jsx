import React, { useRef, useState } from "react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Download, Loader2 } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { summarise } from "@/lib/finance";
import StatementTable from "@/components/reports/StatementTable";

// The statement is always rendered as a light printable document,
// so it reads correctly on screen and in the generated PDF.
const line = "border-slate-200";

function Balance({ amount, className = "" }) {
  const value = Number(amount) || 0;
  return (
    <span className={`${value < 0 ? "text-rose-600" : "text-slate-900"} ${className}`}>
      {value < 0 ? `Deficit: ${formatCurrency(Math.abs(value))}` : formatCurrency(value)}
    </span>
  );
}

const contributionColumns = [
  { label: "Contributor", width: "w-[26%]" },
  { label: "Remarks", width: "w-[34%]" },
  { label: "Amount", align: "right", width: "w-[20%]", nowrap: true },
  { label: "Date", width: "w-[20%]", nowrap: true },
];

const expenseColumns = [
  { label: "Particular", width: "w-[32%]" },
  { label: "Paid By", width: "w-[28%]" },
  { label: "Amount", align: "right", width: "w-[20%]", nowrap: true },
  { label: "Date", width: "w-[20%]", nowrap: true },
];

export default function EventStatement({ event, contributions, expenses }) {
  const statementRef = useRef(null);
  const [downloading, setDownloading] = useState(false);

  // The same shared calculation as the Dashboard and the Reports page.
  const { totals } = summarise({ events: [event], contributions, expenses });
  const totalContributions = totals.contributions;
  const totalExpenses = totals.expenses;
  const balance = totals.balance;

  const contributionRows = contributions.map((c) => [
    <span className="text-slate-900">{c.contributor_name}</span>,
    c.remarks ? (
      <span className="text-slate-600">{c.remarks}</span>
    ) : (
      <span className="text-slate-400">—</span>
    ),
    <span className="text-slate-900">{formatCurrency(c.amount)}</span>,
    <span className="text-slate-600">{formatDate(c.contribution_date)}</span>,
  ]);

  const expenseRows = expenses.map((e) => [
    <span className="text-slate-900">{e.particular}</span>,
    e.paid_by ? (
      <span className="text-slate-600">{e.paid_by}</span>
    ) : (
      <span className="text-slate-400">Not specified</span>
    ),
    <span className="text-slate-900">{formatCurrency(e.amount)}</span>,
    <span className="text-slate-600">{formatDate(e.expense_date)}</span>,
  ]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const canvas = await html2canvas(statementRef.current, { scale: 2, backgroundColor: "#ffffff" });
      const img = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 24;
      const imgW = pageW - margin * 2;
      const imgH = (canvas.height * imgW) / canvas.width;
      const pageContentH = pageH - margin * 2;

      let heightLeft = imgH;
      let position = margin;
      pdf.addImage(img, "PNG", margin, position, imgW, imgH);
      heightLeft -= pageContentH;
      while (heightLeft > 0) {
        position -= pageContentH;
        pdf.addPage();
        pdf.addImage(img, "PNG", margin, position, imgW, imgH);
        heightLeft -= pageContentH;
      }
      pdf.save(`${event.event_name} - Financial Statement.pdf`);
    } catch (err) {
      window.print();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mt-4">
      <div className="mb-4 flex justify-end">
        <Button onClick={handleDownload} disabled={downloading}>
          {downloading ? (
            <>
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Preparing…
            </>
          ) : (
            <>
              <Download className="mr-1.5 h-4 w-4" /> Download PDF
            </>
          )}
        </Button>
      </div>

      <Card className="rounded-xl border-border">
        <CardContent className="p-4 sm:p-6">
          <div ref={statementRef} className="bg-white p-2 text-slate-900">
            <div className={`border-b pb-4 text-center ${line}`}>
              <div className="mx-auto mb-3 h-[3px] w-14 rounded-full bg-primary" />
              <h3 className="text-base font-semibold uppercase tracking-[0.15em] text-slate-900">
                Sri Sathya Sai Seva Organisation
              </h3>
              <p className="mt-1 text-sm text-slate-600">Gubbalala</p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                Event Financial Statement
              </p>
            </div>

            <div className="mt-4">
              <h4 className="text-lg font-semibold text-slate-900">{event.event_name}</h4>
              <p className="mt-1 text-sm text-slate-500">
                {formatDate(event.event_date)} · {event.venue || "—"}
              </p>
            </div>

            <div className="mt-6">
              <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-900">
                Receipts / Contributions
              </h4>
              <StatementTable
                columns={contributionColumns}
                rows={contributionRows}
                empty="No contributions recorded."
                totalLabel="Total Contributions"
                totalAmount={totalContributions}
              />
            </div>

            <div className="mt-6">
              <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-900">Expenditure</h4>
              <StatementTable
                columns={expenseColumns}
                rows={expenseRows}
                empty="No expenses recorded."
                totalLabel="Total Expenditure"
                totalAmount={totalExpenses}
              />
            </div>

            <div className={`mt-6 border-t-2 pt-4 ${line}`}>
              <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-900">
                Financial Summary
              </h4>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Contributions</span>
                  <span className="text-slate-900">{formatCurrency(totalContributions)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Expenditure</span>
                  <span className="text-slate-900">{formatCurrency(totalExpenses)}</span>
                </div>
                <div className={`flex justify-between border-t pt-2 font-semibold ${line}`}>
                  <span className="text-slate-900">Net Balance / Deficit</span>
                  <Balance amount={balance} />
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}