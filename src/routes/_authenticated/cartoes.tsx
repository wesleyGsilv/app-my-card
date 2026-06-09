import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { requireUserId } from "@/lib/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trash2, CreditCard } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/cartoes")({
  head: () => ({
    meta: [
      { title: "Cartões — Gastos no Cartão" },
      { name: "description", content: "Cadastro de cartões de crédito." },
    ],
  }),
  component: CartoesPage,
});

const COLORS = ["#6366f1", "#0891b2", "#16a34a", "#dc2626", "#f59e0b", "#7c3aed", "#db2777", "#0f172a"];

function CartoesPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [closingDay, setClosingDay] = useState(1);
  const [dueDay, setDueDay] = useState(10);
  const [color, setColor] = useState(COLORS[0]);

  const { data: cards = [], isLoading } = useQuery({
    queryKey: ["cards"],
    queryFn: async () => {
      const { data, error } = await supabase.from("cards").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      const user_id = await requireUserId();
      const { error } = await supabase.from("cards").insert({
        name, closing_day: closingDay, due_day: dueDay, color, user_id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Cartão cadastrado");
      setName(""); setClosingDay(1); setDueDay(10);
      qc.invalidateQueries({ queryKey: ["cards"] });
      qc.invalidateQueries({ queryKey: ["all-data"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("cards").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Cartão removido");
      qc.invalidateQueries({ queryKey: ["cards"] });
      qc.invalidateQueries({ queryKey: ["all-data"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cartões</h1>
        <p className="text-sm text-muted-foreground">Cadastre seus cartões e os dias de fechamento e vencimento da fatura.</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Novo cartão</CardTitle></CardHeader>
        <CardContent>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) create.mutate(); }}>
            <div className="sm:col-span-2">
              <Label htmlFor="cname">Nome do cartão</Label>
              <Input id="cname" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Nubank, Itaú Visa..." required />
            </div>
            <div>
              <Label htmlFor="closing">Dia de fechamento</Label>
              <Input id="closing" type="number" min={1} max={28} value={closingDay} onChange={(e) => setClosingDay(Number(e.target.value))} required />
            </div>
            <div>
              <Label htmlFor="due">Dia de vencimento</Label>
              <Input id="due" type="number" min={1} max={28} value={dueDay} onChange={(e) => setDueDay(Number(e.target.value))} required />
            </div>
            <div className="sm:col-span-2">
              <Label>Cor</Label>
              <div className="mt-1 flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={c}
                    onClick={() => setColor(c)}
                    className={`h-8 w-8 rounded-full ring-2 ring-offset-2 transition ${color === c ? "ring-foreground" : "ring-transparent"}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={create.isPending}>Cadastrar cartão</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Cartões cadastrados</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-6 text-center text-sm text-muted-foreground">Carregando...</div>
          ) : cards.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">Nenhum cartão cadastrado.</div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {cards.map((c) => (
                <li key={c.id} className="flex items-center justify-between rounded-lg border bg-card p-4">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 place-items-center rounded-md text-white" style={{ backgroundColor: c.color }}>
                      <CreditCard className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-medium">{c.name}</div>
                      <div className="text-xs text-muted-foreground">Fecha dia {c.closing_day} · Vence dia {c.due_day}</div>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => { if (confirm(`Remover ${c.name}? Todas as compras serão apagadas.`)) remove.mutate(c.id); }}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
