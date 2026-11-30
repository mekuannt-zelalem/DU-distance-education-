import { CreditCard } from "lucide-react";
import type { RoleDashboardProps } from "../../types";
import Overview from "../../components/Overview";
import { useInvoices } from "../../hooks/useData";
import { DataError, TableSkeleton } from "../../components/ui/DataState";

const fmt = (n: number) => `ETB ${n.toLocaleString()}`;

export default function FinanceDashboard({ role, studentsCount, onNavigate, onNotify }: RoleDashboardProps) {
  const { items, isLoading, isError, refetch, update } = useInvoices();
  const invoices = items.slice(0, 6);

  const verify = (id: string) => {
    void update(id, { status: "Verified" })
      .then(() => onNotify(`Invoice ${id} verified.`))
      .catch(() => onNotify("Couldn't verify the invoice. Please try again."));
  };

  return <>
    <Overview role={role} studentsCount={studentsCount} onNavigate={onNavigate} />
    <div className="panel table-panel" style={{ marginTop: 20 }}>
      <div className="table-toolbar"><div><h3>Recent invoices</h3><p>Payment records and verification status</p></div><button className="primary-btn" onClick={() => onNavigate("finance")}><CreditCard size={16} /> Create invoice</button></div>
      {isError ? <DataError onRetry={refetch} /> : isLoading ? <TableSkeleton rows={5} /> : <div className="table-scroll"><table>
        <thead><tr><th>INVOICE</th><th>STUDENT</th><th>AMOUNT</th><th>STATUS</th><th>ACTION</th></tr></thead>
        <tbody>
          {invoices.map(invoice => <tr key={invoice.id}>
            <td className="id-cell">{invoice.id}</td><td>{invoice.student}</td><td>{fmt(invoice.amount)}</td>
            <td><span className={`status-pill ${invoice.status === "Verified" ? "active-pill" : "pending-pill"}`}>{invoice.status}</span></td>
            <td><button className="secondary-btn" disabled={invoice.status === "Verified"} onClick={() => verify(invoice.id)}>Verify</button></td>
          </tr>)}
          {invoices.length === 0 && <tr><td colSpan={5} className="empty-cell">No invoices have been issued yet.</td></tr>}
        </tbody>
      </table></div>}
    </div>
  </>;
}
