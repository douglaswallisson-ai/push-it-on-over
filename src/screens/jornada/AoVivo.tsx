import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock, Loader2, Radio, Users } from "lucide-react";
import { Card, Pill, StatTile, type PillTone } from "@/components/ss/ui/data";
import { exemploCecoti } from "@/lib/ajudantes-api";
import { AVISO_MIN, aoVivoQuery, maisUrgente, situacaoAjudante, situacaoMotorista, type AlertaAoVivo, type NivelAoVivo } from "@/lib/jornada-ao-vivo";
import { mensagemErro } from "@/lib/suporte-api";
import { SeloExemplo } from "./Ajudantes";

/**
 * Jornada ao vivo (PROTÓTIPO, só com dados de exemplo): quem precisa parar
 * agora ou nos próximos minutos, com o mais urgente em cima. Regras em
 * `lib/jornada-ao-vivo.ts`.
 */

const NIVEL: Record<NivelAoVivo, { rotulo: string; tom: PillTone }> = {
  passou: { rotulo: "Agir agora", tom: "coral" },
  perto: { rotulo: "Atenção", tom: "gold" },
  ok: { rotulo: "Tudo certo", tom: "green" },
};
const OK: AlertaAoVivo = { nivel: "ok", titulo: "Dentro dos limites", acao: "—", resta: Infinity };
const h = (m: number) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;

export function AoVivo({ g, tipo, filtroTipo }: { g: string; tipo: "todos" | "motorista" | "ajudante" | "cobrador"; filtroTipo: React.ReactNode }) {
  const q = useQuery(aoVivoQuery(g));
  const [agora, setAgora] = useState(() => Date.now());
  const [soAlertas, setSoAlertas] = useState(false);
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  if (!q.data) {
    return q.error ? (
      <p className="rounded-2xl border border-coral-line bg-coral-tint px-5 py-4 text-[13px]">{mensagemErro(q.error)}</p>
    ) : (
      <p className="flex items-center gap-2 rounded-2xl border border-border bg-card px-5 py-8 text-[13px] text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</p>
    );
  }
  const { regra, motoristas, ajudantes } = q.data;
  const linhas = [
    ...(tipo === "todos" || tipo === "motorista" ? motoristas : []).map((m) => {
      const s = situacaoMotorista(m, regra, agora);
      return { id: `m${m.driver_id}`, nome: m.nome, sub: `Motorista · ${m.veiculo}`, jornada: h(s.jornada), extra: s.extra, agora: m.dirigindo_desde ? `Dirigindo há ${h(s.direcao)}` : `Parado há ${h(s.parado)}`, alertas: s.alertas };
    }),
    ...(tipo === "todos" || tipo === "ajudante" ? ajudantes : []).map((a) => {
      const s = situacaoAjudante(a, agora);
      return { id: `a${a.ajudante_id}`, nome: a.nome, sub: `Ajudante · com ${a.motorista} · ${a.veiculo}`, jornada: s.botton == null ? "—" : h(s.botton), extra: 0, agora: s.botton == null ? "Sem sinal do botton" : `Botton ligado há ${h(s.botton)}`, alertas: s.alertas };
    }),
  ]
    .map((l) => ({ ...l, pior: l.alertas[0] ?? OK }))
    .sort((a, b) => maisUrgente(a.pior, b.pior) || 0);
  const quantos = (n: NivelAoVivo) => linhas.filter((l) => l.pior.nivel === n).length;
  const visiveis = soAlertas ? linhas.filter((l) => l.alertas.length) : linhas;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-[13px]">
        {filtroTipo}
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={soAlertas} onChange={(e) => setSoAlertas(e.target.checked)} /> Só quem tem alerta
        </label>
        <span className="ml-auto text-muted-foreground">Atualizado às {new Date(agora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
      </div>
      <p className="rounded-xl border border-gold-line bg-gold-tint px-4 py-2.5 text-[13px]">
        <b>Protótipo com dados de exemplo.</b> Os alertas aparecem só nesta tela; nenhuma mensagem é enviada ao motorista.
      </p>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile icon={Users} label="Em jornada agora" value={String(linhas.length)} />
        <StatTile icon={AlertTriangle} label="Agir agora" value={String(quantos("passou"))} color="var(--coral)" foot="limite passou ou ajudante não confirmado" />
        <StatTile icon={Clock} label="Atenção" value={String(quantos("perto"))} color="var(--gold)" foot={`limite nos próximos ${AVISO_MIN} min ou ajudante sem embarcar`} />
        <StatTile icon={CheckCircle2} label="Tudo certo" value={String(quantos("ok"))} color="var(--leaf)" />
      </div>
      <Card title="Mais urgente primeiro" icon={Radio} action={<SeloExemplo />} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-[13px]">
            <thead className="bg-secondary/60 text-[12px] uppercase tracking-wide text-muted-foreground">
              <tr>{["Situação", "Empregado", "Agora", "Jornada", "Alerta", "O que fazer"].map((x) => <th key={x} className="px-3 py-2.5 text-left font-semibold">{x}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visiveis.map((l) => (
                <tr key={l.id}>
                  <td className="px-3 py-2.5"><Pill tone={NIVEL[l.pior.nivel].tom}>{NIVEL[l.pior.nivel].rotulo}</Pill></td>
                  <td className="px-3 py-2.5"><span className="block font-medium">{l.nome}</span><span className="block text-[12px] text-muted-foreground">{l.sub}</span></td>
                  <td className="px-3 py-2.5 tabular-nums">{l.agora}</td>
                  <td className="px-3 py-2.5 tabular-nums">{l.jornada}{l.extra > 0 && <span className="block text-[12px] text-gold">{h(l.extra)} extra</span>}</td>
                  <td className="px-3 py-2.5">
                    {l.pior.titulo}
                    {l.alertas.slice(1).map((a) => <span key={a.titulo} className="block text-[12px] text-muted-foreground">{a.titulo}</span>)}
                  </td>
                  <td className="px-3 py-2.5 font-medium">{l.pior.acao}</td>
                </tr>
              ))}
              {!visiveis.length && <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">Ninguém nesta situação agora.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="text-[12px] text-muted-foreground">
        Limites: direção sem parar {h(regra.direcao_continua_min)}, refeição antes de 6h de jornada e jornada máxima de {regra.jornada_h + regra.extra_max_h} h. O aviso aparece {AVISO_MIN} min antes.
        {exemploCecoti() && " Nesta empresa aparecem só os ajudantes de exemplo."}
      </p>
    </div>
  );
}
