import { useQueries } from "@tanstack/react-query";
import { espelhoAjudanteQuery } from "@/lib/ajudantes-api";
import { espelhoQuery } from "@/lib/jornada-api";

export type EmpregadoLista = { tipo: "motorista" | "ajudante"; id: number; nome: string; matricula: string | null };

/** Espelho de vários empregados no mesmo período (até 31 dias). */
export function useEspelhos(g: string, pessoas: EmpregadoLista[], inicio: string, fim: string) {
  const motoristas = pessoas.filter((x) => x.tipo === "motorista");
  const ajudantes = pessoas.filter((x) => x.tipo === "ajudante");
  const qm = useQueries({ queries: motoristas.map((x) => espelhoQuery(g, x.id, inicio, fim)) });
  const qa = useQueries({ queries: ajudantes.map((x) => espelhoAjudanteQuery(g, x.id, inicio, fim)) });
  const todas = [...qm, ...qa];
  const pronto = todas.every((q) => q.data);
  return {
    erro: todas.find((q) => q.error)?.error,
    pronto,
    motoristas: pronto ? qm.map((q, i) => ({ pessoa: motoristas[i], espelho: q.data! })) : [],
    ajudantes: pronto ? qa.map((q, i) => ({ pessoa: ajudantes[i], espelho: q.data! })) : [],
  };
}
