import { useMemo, useState } from "react";
import { Check, CreditCard, ExternalLink, Plus, ReceiptText, Search } from "lucide-react";
import type { Invoice } from "../types";
import { useInvoices } from "../hooks/useData";
import { useAuth } from "../hooks/useAuth";
import { DataError, TableSkeleton } from "./ui/DataState";
import Modal from "./ui/Modal";
import { PAYMENT_METHOD_LABELS, initiatePayment, type PaymentMethod } from "../services/finance";
import { USE_REMOTE_API } from "../services/resource";

const tabs = ["All", "Pending", "Verified", "Overdue"];
const pillFor: Record<Invoice["status"], string> = { Verified: "active-pill", Pending: "pending-pill", Overdue: "inactive-pill" };
const fmt = (n: number) => `ETB ${n.toLocaleString()}`;

export default function FinanceModule({ onNotify }: { onNotify: (message: string) => void }) {
  const { items: rows, isLoading, isError, refetch, create, update } = useInvoices();
  const { role } = useAuth();
  const canManage = role !== "Student";
  const [tab, setTab] = useState("All");
  const [query, setQuery] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [student, setStudent] = useState("");
  const [description, setDescription] = useState("Semester registration fee");
  const [amount, setAmount] = useState("4500");

  const [payTarget, setPayTarget] = useState<Invoice | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("MOBILE_MONEY");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [paying, setPaying] = useState(false);

  const shown = useMemo(() => rows.filter(r =>
    (tab === "All" || r.status === tab) &&
    `${r.id} ${r.student} ${r.description}`.toLowerCase().includes(query.toLowerCase())
  ), [rows, tab, query]);

  const total = rows.reduce((s, r) => s + r.amount, 0);
  const verified = rows.filter(r => r.status === "Verified").reduce((s, r) => s + r.amount, 0);
  const pending = rows.filter(r => r.status !== "Verified");
  const outstanding = pending.reduce((s, r) => s + r.amount, 0);

  const verify = (id: string) => {
    void update(id, { status: "Verified" }).catch(() => onNotify("Couldn't verify the invoice. Please try again."));
    onNotify(`Invoice ${id} verified.`);
  };

  const openPay = (invoice: Invoice) => {
    setPayTarget(invoice);
    setMethod("MOBILE_MONEY");
    setReference("");
    setNotes("");
  };

  const submitPayment = async () => {
    if (!payTarget) return;
    if (!USE_REMOTE_API) { onNotify("Online payments require the connected server."); return; }
    setPaying(true);
    try {
      const result = await initiatePayment({
        invoiceId: payTarget.id,
        paymentMethod: method,
        referenceNumber: reference.trim(),
        notes: notes.trim()
      });
      if (result.checkoutUrl) {
        window.open(result.checkoutUrl, "_blank", "noopener");
        onNotify("Opening the secure checkout…");
      } else {
        onNotify(`Payment submitted for verification on ${payTarget.id}.`);
      }
      setPayTarget(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Couldn't start the payment. Please try again.");
    } finally {
      setPaying(false);
    }
  };

  const submit = () => {
    if (student.trim().length < 2) { onNotify("Enter the student's name."); return; }
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) { onNotify("Enter a valid amount."); return; }
    const record: Invoice = { id: `DU-INV-${1043 + rows.length}`, student: student.trim(), studentId: "Pending assignment", description, amount: value, issued: "Today", due: "In 14 days", status: "Pending" };
    void create(record).catch(() => onNotify("Couldn't create the invoice. Please try again."));
    setStudent(""); setShowNew(false); setTab("Pending");
    onNotify("Invoice created.");
  };

  return <>
    <div className="mini-stats">
      <div className="mini-stat"><span>Total invoiced</span><strong>{fmt(total)}</strong><small>Current academic year</small></div>
      <div className="mini-stat accent-green"><span>Verified</span><strong>{fmt(verified)}</strong><small>Confirmed payments</small></div>
      <div className="mini-stat accent-amber"><span>Pending verification</span><strong>{rows.filter(r => r.status === "Pending").length}</strong><small>Awaiting review</small></div>
      <div className="mini-stat accent-blue"><span>Outstanding</span><strong>{fmt(outstanding)}</strong><small>Across accounts</small></div>
    </div>

    <div className="panel table-panel">
      <div className="table-toolbar">
        <div><h3>Invoices &amp; payments</h3><p>{canManage ? "Manage invoices, verify payments and track balances" : "Review your invoices and pay outstanding balances"}</p></div>
        {canManage && <button className="primary-btn" onClick={() => setShowNew(true)}><Plus size={16} /> Create invoice</button>}
      </div>
      <div className="table-filters">
        <div className="tabs">{tabs.map(t => <button className={tab === t ? "tab-active" : ""} key={t} onClick={() => setTab(t)}>{t}</button>)}</div>
        <label className="table-search"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search invoices..." /></label>
      </div>
      {isError ? <DataError onRetry={refetch} /> : isLoading ? <TableSkeleton rows={6} /> : <div className="table-scroll"><table>
        <thead><tr><th>INVOICE</th><th>STUDENT</th><th>DESCRIPTION</th><th>AMOUNT</th><th>DUE</th><th>STATUS</th><th>ACTION</th></tr></thead>
        <tbody>
          {shown.map(r => <tr key={r.id}>
            <td className="id-cell">{r.id}</td>
            <td><div><strong>{r.student}</strong><span className="sub-text">{r.studentId}</span></div></td>
            <td>{r.description}</td>
            <td><b className="amount-cell">{fmt(r.amount)}</b></td>
            <td>{r.due}</td>
            <td><span className={`status-pill ${pillFor[r.status]}`}>{r.status}</span></td>
            <td>{r.status === "Verified"
              ? <span className="muted-inline">Cleared</span>
              : canManage
                ? <button className="text-btn verify-btn" onClick={() => verify(r.id)}><Check size={14} /> Verify</button>
                : <button className="text-btn" onClick={() => openPay(r)}><CreditCard size={14} /> Pay</button>}</td>
          </tr>)}
          {shown.length === 0 && <tr><td colSpan={7} className="empty-cell">No invoices match this filter.</td></tr>}
        </tbody>
      </table></div>}
      <div className="table-bottom"><span>Showing {shown.length} of {rows.length} records</span><span className="table-hint"><ReceiptText size={14} /> Amounts in Ethiopian Birr (ETB)</span></div>
    </div>

    {showNew && <Modal eyebrow="FINANCE MANAGEMENT" title="Create invoice" description="Create a new invoice for a student account." onClose={() => setShowNew(false)}
      footer={<><button className="secondary-btn" onClick={() => setShowNew(false)}>Cancel</button><button className="primary-btn" onClick={submit}><Plus size={16} /> Create invoice</button></>}>
      <label className="field-label">Student name<input value={student} onChange={e => setStudent(e.target.value)} placeholder="e.g. Samuel Girma" /></label>
      <label className="field-label">Description<input value={description} onChange={e => setDescription(e.target.value)} /></label>
      <label className="field-label">Amount (ETB)<input type="number" value={amount} onChange={e => setAmount(e.target.value)} /></label>
    </Modal>}

    {payTarget && <Modal eyebrow="SECURE PAYMENT" title={`Pay ${payTarget.id}`} description={`${payTarget.description} · ${fmt(payTarget.amount)}`} onClose={() => setPayTarget(null)}
      footer={<><button className="secondary-btn" onClick={() => setPayTarget(null)} disabled={paying}>Cancel</button>
        <button className="primary-btn" onClick={() => void submitPayment()} disabled={paying}>{paying ? "Processing…" : <><ExternalLink size={16} /> Pay {fmt(payTarget.amount)}</>}</button></>}>
      <label className="field-label">Payment method
        <select value={method} onChange={e => setMethod(e.target.value as PaymentMethod)}>
          {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="field-label">Payment reference
        <input value={reference} onChange={e => setReference(e.target.value)} placeholder="e.g. bank slip or mobile money receipt no." />
      </label>
      <label className="field-label">Notes (optional)
        <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Anything the finance office should know" />
      </label>
      <p className="muted-inline">If an online gateway is enabled you'll be redirected to a secure checkout. Otherwise, enter the reference from your transfer receipt so finance can verify it.</p>
    </Modal>}
  </>;
}
