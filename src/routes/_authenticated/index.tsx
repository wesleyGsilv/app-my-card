import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  getInstallmentsForInvoice,
  formatBRL,
  MONTHS_PT,
  type Card as CardT,
  type Person,
  type Purchase,
} from "@/lib/invoice";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Fatura — Gastos no Cartão" },
      { name: "description", content: "Fechamento de fatura do cartão de crédito por mês." },
    ],
  }),
  component: FaturaPage,
});

async function fetchAll() {
  const [c, p, pu] = await Promise.all([
    supabase.from("cards").select("*").order("name"),
    supabase.from("people").select("*").order("full_name"),
    supabase.from("purchases").select("*").order("purchase_date", { ascending: false }),
  ]);
  if (c.error) throw c.error;
  if (p.error) throw p.error;
  if (pu.error) throw pu.error;
  return {
    cards: c.data as CardT[],
    people: p.data as Person[],
    purchases: pu.data as Purchase[],
  };
}

function FaturaPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [cardId, setCardId] = useState<string | undefined>(undefined);

  const { data, isLoading } = useQuery({ queryKey: ["all-data"], queryFn: fetchAll });

  const cards = data?.cards ?? [];
  const people = data?.people ?? [];
  const purchases = data?.purchases ?? [];

  const selectedCard = useMemo(
    () => cards.find((c) => c.id === (cardId ?? cards[0]?.id)),
    [cards, cardId],
  );

  const items = useMemo(() => {
    if (!selectedCard) return [];
    return getInstallmentsForInvoice(purchases, selectedCard, year, month);
  }, [purchases, selectedCard, year, month]);

  const total = items.reduce((s, i) => s + i.installmentValue, 0);

  const totalsByPerson = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of items) {
      map.set(it.purchase.person_id, (map.get(it.purchase.person_id) ?? 0) + it.installmentValue);
    }
    return Array.from(map.entries()).map(([pid, value]) => ({
      person: people.find((p) => p.id === pid),
      value,
    }));
  }, [items, people]);

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Fechamento de Fatura</h1>
        <p className="text-sm text-muted-foreground">
          Selecione o cartão e o mês para ver as parcelas que compõem a fatura.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-wrap gap-3 pt-6">
          <div className="min-w-48">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Cartão</label>
            <Select
              value={selectedCard?.id}
              onValueChange={(v) => setCardId(v)}
              disabled={cards.length === 0}
            >
              <SelectTrigger>
                <SelectValue placeholder={cards.length ? "Selecione" : "Cadastre um cartão"} />
              </SelectTrigger>
              <SelectContent>
                {cards.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    <span className="inline-flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color }} />
                      {c.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-40">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Mês</label>
            <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {MONTHS_PT.map((m, i) => (
                  <SelectItem key={m} value={String(i)}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-32">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Ano</label>
            <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {years.map((y) => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">Total da fatura</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold tabular-nums">{formatBRL(total)}</div>
            <div className="mt-1 text-xs text-muted-foreground">
              {items.length} parcela(s) · {MONTHS_PT[month]} {year}
            </div>
          </CardContent>
        </Card>
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">Por comprador</CardTitle>
          </CardHeader>
          <CardContent>
            {totalsByPerson.length === 0 ? (
              <div className="text-sm text-muted-foreground">Sem lançamentos.</div>
            ) : (
              <ul className="space-y-2">
                {totalsByPerson
                  .sort((a, b) => b.value - a.value)
                  .map((t) => (
                    <li key={t.person?.id ?? "?"} className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2">
                      <span className="text-sm">{t.person?.full_name ?? "—"}</span>
                      <span className="font-medium tabular-nums">{formatBRL(t.value)}</span>
                    </li>
                  ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Lançamentos da fatura</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Carregando...</div>
          ) : items.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Nenhuma parcela nesta fatura.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Comprador</TableHead>
                  <TableHead>Parcela</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((it, idx) => (
                  <TableRow key={it.purchase.id + idx}>
                    <TableCell className="font-medium">{it.purchase.description}</TableCell>
                    <TableCell>
                      {people.find((p) => p.id === it.purchase.person_id)?.full_name ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{it.installmentNumber}/{it.purchase.installments}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatBRL(it.installmentValue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
