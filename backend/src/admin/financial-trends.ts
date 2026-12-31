export type FinancialDay = {
  day: string;
  recharges: number;
  commissions: number;
  adminCredits: number;
  adminDebits: number;
  refunds: number;
  operations: number;
};

export type FinancialRow = {
  day: string;
  type: string;
  amount: bigint | number;
  count: number;
};

// Source amounts are signed wallet ledger entries in whole XOF.
// Commissions and administrative debits are displayed as positive outflows.
// Refunds and credits retain their signed amounts; these are not revenue.
export function summarizeFinancialDays(days: string[], rows: FinancialRow[]): FinancialDay[] {
  const byDay = new Map(days.map(day => [day, {
    day, recharges: 0, commissions: 0, adminCredits: 0, adminDebits: 0, refunds: 0, operations: 0,
  }]));
  for (const row of rows) {
    const target = byDay.get(row.day);
    if (!target) continue;
    const value = Number(row.amount);
    switch (row.type) {
      case "RECHARGE": target.recharges += value; break;
      case "COMMISSION": target.commissions -= value; break;
      case "ADMIN_CREDIT": target.adminCredits += value; break;
      case "ADMIN_DEBIT": target.adminDebits -= value; break;
      case "REFUND": target.refunds += value; break;
      default: continue;
    }
    target.operations += row.count;
  }
  return Array.from(byDay.values());
}
