/* eslint-disable prettier/prettier */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function hoje() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }

export const Route = createFileRoute("/_authenticated/_admin/registrar-confronto")({
  validateSearch: (s: Record<string, unknown>): { id?: string } => typeof s.id === "string" && UUID.test(s.id) ? { id: s.id } : {},
  loaderDeps: ({search}) => ({id:search.id}),
  loader: async ({deps}) => {
    if (!deps.id) return null;
    const {data,error}=await supabase.from("confrontos").select("*").eq("id",deps.id).single();
    if(error) throw error;
    return data;
  },
  head: () => ({meta:[{title:"Registrar Confronto — Racha do Amanhecer"},{name:"robots",content:"noindex"}]}),
  component: RegistrarConfronto,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function RegistrarConfronto() {
  const existente=Route.useLoaderData();
  const navigate=useNavigate();
  const client=useQueryClient();
  const [data,setData]=useState(existente?.data_partida ?? hoje());
  const [amarelo,setAmarelo]=useState(String(existente?.gols_amarelo ?? ""));
  const [cinza,setCinza]=useState(String(existente?.gols_cinza ?? ""));
  const salvar=useMutation({
    mutationFn:async()=>{
      if(!data) throw new Error("Informe a data.");
      if(!/^\\d{1,4}$/.test(amarelo) || !/^\\d{1,4}$/.test(cinza)) throw new Error("Informe gols inteiros, de zero a 9999.");
      const payload={data_partida:data,gols_amarelo:Number(amarelo),gols_cinza:Number(cinza)};
      const result=existente ? await supabase.from("confrontos").update(payload).eq("id",existente.id) : await supabase.from("confrontos").insert(payload);
      if(result.error) throw result.error;
    },
    onSuccess:async()=>{await client.invalidateQueries({queryKey:["confrontos"]});toast.success(existente?"Confronto atualizado.":"Confronto registrado.");await navigate({to:"/partidas"});},
    onError:(e:Error)=>toast.error(e.message || "Não foi possível salvar o confronto. Confira se sua conta é administradora."),
  });
  const a=Number(amarelo), c=Number(cinza);
  const resultado=amarelo!=="" && cinza!=="" && /^\\d+$/.test(amarelo) && /^\\d+$/.test(cinza) ? a>c?"Vitória do Amarelo":c>a?"Vitória do Cinza":"Empate" : "Preencha o placar";
  return <main className="mx-auto max-w-2xl px-4 py-8"><PageHeader titulo={existente?"Editar Confronto":"Registrar Confronto"} descricao="Informe o placar oficial entre as equipes Amarelo e Cinza."/><form className="grid gap-5 rounded-2xl border bg-card p-5 shadow-card" onSubmit={e=>{e.preventDefault();salvar.mutate();}}><div className="grid gap-1.5"><Label htmlFor="data-confronto">Data da partida</Label><Input id="data-confronto" type="date" required value={data} onChange={e=>setData(e.target.value)}/></div><div className="grid grid-cols-2 gap-3"><div className="grid gap-2 rounded-xl border-2 border-[#FFC928] bg-[#FFC928]/10 p-3"><Label htmlFor="gols-amarelo">AMARELO</Label><Input id="gols-amarelo" type="number" min="0" max="9999" step="1" required value={amarelo} onChange={e=>setAmarelo(e.target.value)} className="h-16 text-center text-4xl font-bold tabular-nums"/></div><div className="grid gap-2 rounded-xl border-2 border-[#A6A6A6] bg-[#A6A6A6]/10 p-3"><Label htmlFor="gols-cinza">CINZA</Label><Input id="gols-cinza" type="number" min="0" max="9999" step="1" required value={cinza} onChange={e=>setCinza(e.target.value)} className="h-16 text-center text-4xl font-bold tabular-nums"/></div></div><div className="rounded-lg bg-muted p-4 text-center"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Resultado calculado automaticamente</p><p className="mt-1 text-lg font-bold">{resultado}</p></div><div className="flex justify-end gap-2"><Button asChild type="button" variant="outline"><Link to="/partidas">Cancelar</Link></Button><Button type="submit" disabled={salvar.isPending}>{salvar.isPending?"Salvando...":existente?"Salvar alterações":"Registrar confronto"}</Button></div></form></main>;
}
