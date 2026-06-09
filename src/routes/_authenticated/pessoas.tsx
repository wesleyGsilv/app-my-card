import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { requireUserId } from "@/lib/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/pessoas")({
  head: () => ({
    meta: [
      { title: "Pessoas — Gastos no Cartão" },
      { name: "description", content: "Cadastro de pessoas que utilizam o cartão." },
    ],
  }),
  component: PessoasPage,
});

function PessoasPage() {
  const qc = useQueryClient();
  const [fullName, setFullName] = useState("");

  const { data: people = [], isLoading } = useQuery({
    queryKey: ["people"],
    queryFn: async () => {
      const { data, error } = await supabase.from("people").select("*").order("full_name");
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async (name: string) => {
      const user_id = await requireUserId();
      const { error } = await supabase.from("people").insert({ full_name: name, user_id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Pessoa cadastrada");
      setFullName("");
      qc.invalidateQueries({ queryKey: ["people"] });
      qc.invalidateQueries({ queryKey: ["all-data"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("people").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Pessoa removida");
      qc.invalidateQueries({ queryKey: ["people"] });
      qc.invalidateQueries({ queryKey: ["all-data"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pessoas</h1>
        <p className="text-sm text-muted-foreground">Cadastre quem pode utilizar os cartões.</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Nova pessoa</CardTitle></CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (fullName.trim()) create.mutate(fullName.trim());
            }}
          >
            <div className="flex-1">
              <Label htmlFor="name">Nome completo</Label>
              <Input id="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ex: João da Silva" required />
            </div>
            <Button type="submit" disabled={create.isPending}>Cadastrar</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Cadastradas</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-6 text-center text-sm text-muted-foreground">Carregando...</div>
          ) : people.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">Nenhuma pessoa cadastrada ainda.</div>
          ) : (
            <ul className="divide-y">
              {people.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-3">
                  <span className="font-medium">{p.full_name}</span>
                  <Button variant="ghost" size="sm" onClick={() => { if (confirm(`Remover ${p.full_name}?`)) remove.mutate(p.id); }}>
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
