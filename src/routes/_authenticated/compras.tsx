import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { requireUserId } from "@/lib/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatBRL, formatDateBR } from "@/lib/invoice";

export const Route = createFileRoute("/_authenticated/compras")({
  head: () => ({
    meta: [
      { title: "Compras — Gastos no Cartão" },
      { name: "description", content: "Lançamento de compras feitas no cartão de crédito." },
    ],
  }),
  component: ComprasPage,
});

function ComprasPage() {
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [installments, setInstallments] = useState(1);
  const [purchaseDate, setPurchaseDate] = useState(today);
  const [cardId, setCardId] = useState<string>("");
  const [personId, setPersonId] = useState<string>("");

  const { data: cards = [] } = useQuery({
    queryKey: ["cards"],
    queryFn: async () => {
      const { data, error } = await supabase.from("cards").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });
  const { data: people = [] } = useQuery({
    queryKey: ["people"],
    queryFn: async () => {
      const { data, error } = await supabase.from("people").select("*").order("full_name");
      if (error) throw error;
      return data;
    },
  });
  const { data: purchases = [], isLoading } = useQuery({
    queryKey: ["purchases"],
    queryFn: async () => {
      const { data, error } = await supabase.from("purchases").select("*").order("purchase_date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const user_id = await requireUserId();
      const value = Number(amount.replace(",", "."));
      const { error } = await supabase.from("purchases").insert({
        description,
        total_amount: value,
        installments,
        purchase_date: purchaseDate,
        card_id: cardId,
        person_id: personId,
        user_id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Compra lançada");
      setDescription(""); setAmount(""); setInstallments(1);
      qc.invalidateQueries({ queryKey: ["purchases"] });
      qc.invalidateQueries({ queryKey: ["all-data"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("purchases").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Compra removida");
      qc.invalidateQueries({ queryKey: ["purchases"] });
      qc.invalidateQueries({ queryKey: ["all-data"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const canSubmit = description.trim() && amount && cardId && personId && installments >= 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Compras</h1>
        <p className="text-sm text-muted-foreground">Lance cada compra com valor, número de parcelas, data e quem comprou.</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Nova compra</CardTitle></CardHeader>
        <CardContent>
          {cards.length === 0 || people.length === 0 ? (
            <div className="rounded-md bg-muted p-4 text-sm text-muted-foreground">
              Cadastre ao menos um cartão e uma pessoa para lançar compras.
            </div>
          ) : (
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (canSubmit) create.mutate(); }}>
              <div className="sm:col-span-2">
                <Label htmlFor="desc">Descrição</Label>
                <Input id="desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex: Supermercado, Netflix..." required />
              </div>
              <div>
                <Label htmlFor="amt">Valor total (R$)</Label>
                <Input id="amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" required />
              </div>
              <div>
                <Label htmlFor="inst">Parcelas</Label>
                <Input id="inst" type="number" min={1} max={60} value={installments} onChange={(e) => setInstallments(Number(e.target.value))} required />
              </div>
              <div>
                <Label htmlFor="date">Data da compra</Label>
                <Input id="date" type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} required />
              </div>
              <div>
                <Label>Cartão</Label>
                <Select value={cardId} onValueChange={setCardId}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {cards.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Label>Quem comprou</Label>
                <Select value={personId} onValueChange={setPersonId}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>
                    {people.map((p) => <SelectItem key={p.id} value={p.id}>{p.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={!canSubmit || create.isPending}>Lançar compra</Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Histórico</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-6 text-center text-sm text-muted-foreground">Carregando...</div>
          ) : purchases.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">Nenhuma compra lançada.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Cartão</TableHead>
                  <TableHead>Comprador</TableHead>
                  <TableHead>Parcelas</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {purchases.map((p) => {
                  const card = cards.find((c) => c.id === p.card_id);
                  const person = people.find((pe) => pe.id === p.person_id);
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="whitespace-nowrap">{formatDateBR(p.purchase_date)}</TableCell>
                      <TableCell className="font-medium">{p.description}</TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: card?.color }} />
                          {card?.name ?? "—"}
                        </span>
                      </TableCell>
                      <TableCell>{person?.full_name ?? "—"}</TableCell>
                      <TableCell><Badge variant="secondary">{p.installments}x</Badge></TableCell>
                      <TableCell className="text-right tabular-nums">{formatBRL(Number(p.total_amount))}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm" onClick={() => { if (confirm("Remover compra?")) remove.mutate(p.id); }}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
