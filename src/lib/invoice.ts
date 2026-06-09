// Helpers para cálculo de fatura

export type Purchase = {
  id: string;
  card_id: string;
  person_id: string;
  description: string;
  total_amount: number;
  installments: number;
  purchase_date: string; // YYYY-MM-DD
};

export type Card = {
  id: string;
  name: string;
  closing_day: number;
  due_day: number;
  color: string;
};

export type Person = { id: string; full_name: string };

export type InstallmentItem = {
  purchase: Purchase;
  installmentNumber: number; // 1..N
  installmentValue: number;
};

/**
 * Retorna o "mês de fatura" de uma compra (ano e mês 0-11).
 * Se a compra foi feita após o dia de fechamento do cartão,
 * a 1ª parcela cai na fatura do mês seguinte.
 */
function firstInvoiceMonth(purchaseDate: Date, closingDay: number) {
  const day = purchaseDate.getDate();
  const y = purchaseDate.getFullYear();
  const m = purchaseDate.getMonth();
  if (day > closingDay) {
    const d = new Date(y, m + 1, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  }
  return { year: y, month: m };
}

export function getInstallmentsForInvoice(
  purchases: Purchase[],
  card: Card,
  invoiceYear: number,
  invoiceMonth: number, // 0-11
): InstallmentItem[] {
  const items: InstallmentItem[] = [];
  for (const p of purchases) {
    if (p.card_id !== card.id) continue;
    const pd = new Date(p.purchase_date + "T00:00:00");
    const first = firstInvoiceMonth(pd, card.closing_day);
    for (let i = 0; i < p.installments; i++) {
      const y = first.year;
      const m = first.month + i;
      const date = new Date(y, m, 1);
      if (
        date.getFullYear() === invoiceYear &&
        date.getMonth() === invoiceMonth
      ) {
        items.push({
          purchase: p,
          installmentNumber: i + 1,
          installmentValue: Math.round((p.total_amount / p.installments) * 100) / 100,
        });
      }
    }
  }
  return items;
}

export function formatBRL(n: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(n);
}

export function formatDateBR(s: string) {
  const d = new Date(s + "T00:00:00");
  return d.toLocaleDateString("pt-BR");
}

export const MONTHS_PT = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
