import { STATUS_LABELS } from "@/lib/options";

export default function Status({ status }) {
  const cls = status === "completed" ? "completed" : status === "failed" ? "failed" : "active";
  return <span className={`status ${cls}`}><span className="dot" />{STATUS_LABELS[status] || status}</span>;
}
