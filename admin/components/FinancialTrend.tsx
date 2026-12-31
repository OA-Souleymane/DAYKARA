"use client";

import { useState } from "react";
import { formatWalletAmount, type FinancialDay, type WalletDashboard } from "../services/admin-wallets.service";

const SERIES = [
  { key: "commissions", label: "Commissions débitées", color: "#2563eb" },
  { key: "recharges", label: "Recharges confirmées", color: "#059669" },
  { key: "adminCredits", label: "Crédits administratifs", color: "#d97706" },
  { key: "adminDebits", label: "Débits administratifs", color: "#dc2626" },
  { key: "refunds", label: "Remboursements", color: "#7c3aed" },
] as const;
type SeriesKey = typeof SERIES[number]["key"];

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", timeZone: "UTC" });
const tickFormat = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });
const dayLabel = (day: string) => dateFormat.format(new Date(day + "T00:00:00Z"));

function totalsOf(rows: FinancialDay[]) {
  return rows.reduce((total, row) => ({
    recharges: total.recharges + row.recharges,
    commissions: total.commissions + row.commissions,
    adminCredits: total.adminCredits + row.adminCredits,
    adminDebits: total.adminDebits + row.adminDebits,
    refunds: total.refunds + row.refunds,
    operations: total.operations + row.operations,
  }), { recharges: 0, commissions: 0, adminCredits: 0, adminDebits: 0, refunds: 0, operations: 0 });
}

export default function FinancialTrend({ trend }: { trend: WalletDashboard["financialTrend"] }) {
  const [period, setPeriod] = useState<7 | 30 | 90>(30);
  const [cumulative, setCumulative] = useState(true);
  const [visible, setVisible] = useState<SeriesKey[]>(["commissions", "recharges", "adminCredits"]);
  const rows = (trend?.days ?? []).slice(-period);
  const totals = totalsOf(rows);
  const series = SERIES.filter(item => visible.includes(item.key)).map(item => {
    let running = 0;
    return { ...item, values: rows.map(row => cumulative ? (running += row[item.key]) : row[item.key]) };
  });
  const chartValues = series.flatMap(item => item.values);
  const minValue = Math.min(0, ...chartValues);
  const maxValue = Math.max(0, ...chartValues);
  const magnitude = Math.max(1, maxValue - minValue);
  const stepPower = 10 ** Math.floor(Math.log10(magnitude / 4));
  const step = Math.max(1, Math.ceil(magnitude / 4 / stepPower) * stepPower);
  const low = Math.floor(minValue / step) * step;
  const high = Math.max(low + step, Math.ceil(maxValue / step) * step);
  const width = 760, height = 274, left = 72, right = 28, top = 18, bottom = 37;
  const x = (index: number) => left + index / Math.max(1, rows.length - 1) * (width - left - right);
  const y = (value: number) => top + (high - value) / (high - low) * (height - top - bottom);
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + step * i);
  const dateIndices = [...new Set([0, ...[1,2,3].map(i => Math.round((rows.length - 1) * i / 4)), rows.length - 1])].filter(i => i >= 0 && i < rows.length);
  const selectedClass = (selected: boolean) => `rounded-md px-3 py-1.5 text-xs font-semibold ${selected ? "bg-white text-[#005BC4] shadow-sm" : "text-slate-500"}`;

  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#082354]">Évolution financière</h2>
          <p className="mt-1 text-xs text-slate-500">Opérations enregistrées sur les portefeuilles, en FCFA (heure du Mali).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1" aria-label="Période">
            {([7, 30, 90] as const).map(value => <button key={value} type="button" aria-pressed={period === value} className={selectedClass(period === value)} onClick={() => setPeriod(value)}>{value} j</button>)}
          </div>
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
            <button type="button" aria-pressed={!cumulative} className={selectedClass(!cumulative)} onClick={() => setCumulative(false)}>Par jour</button>
            <button type="button" aria-pressed={cumulative} className={selectedClass(cumulative)} onClick={() => setCumulative(true)}>Cumul</button>
          </div>
        </div>
      </div>
      {!trend || rows.length === 0 ? (
        <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">Historique financier indisponible.</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5">
            {SERIES.map(item => (
              <button key={item.key} type="button" aria-pressed={visible.includes(item.key)}
                onClick={() => setVisible(current => current.includes(item.key)
                  ? current.length > 1 ? current.filter(key => key !== item.key) : current
                  : [...current, item.key])}
                className={`rounded-xl border p-3 text-left transition-colors ${visible.includes(item.key) ? "border-slate-300 bg-slate-50" : "border-slate-100 bg-white opacity-70"}`}>
                <span className="flex items-center gap-2 text-xs font-medium text-slate-600">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.label}
                </span>
                <strong className="mt-1 block break-words text-base text-[#082354]">{formatWalletAmount(totals[item.key])}</strong>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">{dayLabel(rows[0].day)} – {dayLabel(rows[rows.length - 1].day)} · {totals.operations.toLocaleString("fr-FR")} opérations · {cumulative ? "Cumul depuis le début de la période" : "Montants quotidiens"}</p>
          <div className="mt-2 min-w-0 overflow-x-auto">
            <svg viewBox={`0 0 ${width} ${height}`} className="h-auto min-w-[580px] w-full" role="img" aria-label={`Évolution financière ${cumulative ? "cumulée" : "quotidienne"} sur ${period} jours. Les valeurs exactes sont disponibles dans le tableau.`}>
              {ticks.map(tick => <g key={tick}>
                <line x1={left} x2={width-right} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? "#94a3b8" : "#e2e8f0"} strokeDasharray={tick === 0 ? undefined : "4 4"} />
                <text x={left-9} y={y(tick)+4} textAnchor="end" fill="#64748b" fontSize="12">{tickFormat.format(tick)}</text>
              </g>)}
              {dateIndices.map(index => <text key={index} x={x(index)} y={height-9} textAnchor={index === 0 ? "start" : index === rows.length-1 ? "end" : "middle"} fill="#64748b" fontSize="12">{dayLabel(rows[index].day)}</text>)}
              {series.map(item => <g key={item.key}>
                <polyline points={item.values.map((value,index) => `${x(index)},${y(value)}`).join(" ")} fill="none" stroke={item.color} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
                {item.values.map((value,index) => <circle key={rows[index].day} cx={x(index)} cy={y(value)} r={rows.length > 30 ? 2 : 3} fill={item.color}><title>{dayLabel(rows[index].day)} — {item.label} : {formatWalletAmount(value)}</title></circle>)}
              </g>)}
            </svg>
          </div>
          <p className="mt-2 text-xs text-slate-500">Sélectionnez les cartes pour afficher ou masquer leurs courbes. Les recharges et les crédits ne constituent pas des revenus ; les commissions affichées sont les débits comptabilisés, pas un bénéfice net ni un solde bancaire.</p>
          <details className="mt-4 border-t border-slate-100 pt-3">
            <summary className="cursor-pointer text-sm font-semibold text-[#005BC4]">Détail des opérations par jour</summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr><th scope="col" className="p-3">Date</th>{SERIES.map(item => <th key={item.key} scope="col" className="p-3 text-right">{item.label}</th>)}<th scope="col" className="p-3 text-right">Opérations</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...rows].reverse().map(row => <tr key={row.day}><th scope="row" className="whitespace-nowrap p-3 font-medium">{row.day}</th>{SERIES.map(item => <td key={item.key} className="whitespace-nowrap p-3 text-right tabular-nums">{formatWalletAmount(row[item.key])}</td>)}<td className="p-3 text-right">{row.operations}</td></tr>)}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
