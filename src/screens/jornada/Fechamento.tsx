import { useState, type Dispatch, type SetStateAction } from "react";
import { AlertTriangle, Banknote, Clock, Download, FileText, Loader2, Smartphone, Users } from "lucide-react";
import { toast } from "sonner";
import { Card, Pill, StatTile, type PillTone } from "@/components/ss/ui/data";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { exemploCecoti } from "@/lib/ajudantes-api";
import { exportarCSV } from "@/lib/export";
import {
  PARAMETROS_PADRAO,
  conteudoEspelho,
  fichaAjudante,
  fichaMotorista,
  situacaoFicha,
  totalizar,
  type Assinatura,
  type Ficha,
  type SituacaoFicha,
  type TotaisFicha,
} from "@/lib/fechamento";
import { mensagemErro } from "@/lib/suporte-api";
import { SeloExemplo, chave, horasValidas, type Abrir, type Decisoes } from "./Ajudantes";
import { AssinarEspelho } from "./AssinarEspelho";
import { useEspelhos, type EmpregadoLista } from "./use-espelhos";

/**
 * Fechamento do mês (PROTÓTIPO, só com dados de exemplo): o que vai para a
 * folha, quem ainda tem dia para conferir e quem já assinou o espelho. Regras
 * em `lib/fechamento.ts`.
 */

export type Assinaturas = Record<string, Assinatura>;
type Props = {
  g: string;
  pessoas: EmpregadoLista[];
  /** Último dia com jornada apurada (ontem). */
  ate: string;
  filtroTipo: React.ReactNode;
  decisoes: Decisoes;
  onAjudante: Abrir;
  assinaturas: Assinaturas;
  setAssinaturas: Dispatch<SetStateAction<Assinaturas>>;
};

const SITUACAO: Record<SituacaoFicha, { rotulo: string; tom: PillTone }> = {
  pendente: { rotulo: "Falta conferir", tom: "coral" },
  pronto: { rotulo: "Pronto para assinar", tom: "sky" },
  enviado: { rotulo: "Aguardando assinatura", tom: "gold" },
  assinado: { rotulo: "Assinado", tom: "green" },
  contestado: { rotulo: "Contestado", tom: "coral" },
  mudou: { rotulo: "Mudou: assinar de novo", tom: "coral" },
};

const campo = "h-9 rounded-lg border border-border bg-white px-3 text-[13px]";
const h = (m: number) => `${m < 0 ? "-" : ""}${Math.floor(Math.abs(m) / 60)}h${String(Math.abs(m) % 60).padStart(2, "0")}`;
const ouTraco = (m: number) => (m ? h(m) : "—");
const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const dm = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;

/** Todos os dias de `inicio` a `fim`, em ISO. */
function dias(inicio: string, fim: string): string[] {
  const n = (Date.parse(fim) - Date.parse(inicio)) / 86_400_000 + 1;
  return Array.from({ length: Math.max(0, n) }, (_, i) => new Date(Date.parse(inicio) + i * 86_400_000).toISOString().slice(0, 10));
}

type Linha = { id: string; tipo: EmpregadoLista["tipo"]; ficha: Ficha; t: TotaisFicha; situacao: SituacaoFicha; regra?: Parameters<Abrir>[1] };

export function Fechamento({ g, pessoas, ate, filtroTipo, decisoes, onAjudante, assinaturas, setAssinaturas }: Props) {
  const [mes, setMes] = useState(ate.slice(0, 7));
  const [p, setP] = useState(PARAMETROS_PADRAO);
  const [aberto, setAberto] = useState<string | null>(null);
  const [assinando, setAssinando] = useState<string | null>(null);

  const mesBom = /^\d{4}-\d{2}$/.test(mes) && mes <= ate.slice(0, 7);
  const inicio = mesBom ? `${mes}-01` : ate;
  const ultimo = new Date(Date.UTC(Number(inicio.slice(0, 4)), Number(inicio.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const fim = ultimo < ate ? ultimo : ate;
  const parcial = fim < ultimo;
  const periodo = `${inicio} a ${fim}`;
  const e = useEspelhos(g, mesBom ? pessoas : [], inicio, fim);

  const montar = (x: EmpregadoLista, ficha: Ficha, regra?: Linha["regra"]): Linha => {
    const id = `${x.tipo}:${x.id}|${mes}`;
    return { id, tipo: x.tipo, ficha, regra, t: totalizar(ficha, dias(inicio, fim), p), situacao: situacaoFicha(ficha, periodo, assinaturas[id]) };
  };
  const linhas: Linha[] = [
    ...e.motoristas.map(({ pessoa, espelho }) => montar(pessoa, fichaMotorista(espelho, pessoa.nome, pessoa.matricula))),
    ...e.ajudantes.map(({ pessoa, espelho }) =>
      montar(pessoa, fichaAjudante(espelho, (r) => Boolean(decisoes[chave(r)]), (r) => horasValidas(r.apuracao, espelho.regra, decisoes[chave(r)])), espelho.regra),
    ),
  ];
  const soma = (f: (t: TotaisFicha) => number) => linhas.reduce((s, l) => s + f(l.t), 0);
  const pendencias = linhas.reduce((s, l) => s + l.ficha.pendencias.length, 0);
  const assinados = linhas.filter((l) => l.situacao === "assinado").length;
  const banco = p.extras === "banco";
  const detalhe = linhas.find((l) => l.id === aberto);
  const paraAssinar = linhas.find((l) => l.id === assinando);

  const enviar = (ls: Linha[]) => {
    const em = new Date().toISOString();
    setAssinaturas((a) => ({ ...a, ...Object.fromEntries(ls.map((l) => [l.id, { situacao: "enviado" as const, conteudo: conteudoEspelho(l.ficha, periodo), em }])) }));
    toast.success(`${ls.length} ${ls.length === 1 ? "espelho aguardando" : "espelhos aguardando"} assinatura. No protótipo, nenhuma mensagem é enviada.`);
  };
  const podeEnviar = (l: Linha) => !parcial && !l.ficha.pendencias.length && ["pronto", "mudou", "contestado"].includes(l.situacao);
  const prontos = linhas.filter((l) => podeEnviar(l) && l.situacao !== "contestado");

  const baixar = () => {
    const col = (cabecalho: string, valor: (l: Linha) => string | number) => ({ cabecalho, valor });
    exportarCSV(
      linhas,
      [
        col("Matrícula", (l) => l.ficha.matricula),
        col("Empregado", (l) => l.ficha.nome),
        col("Tipo", (l) => l.tipo),
        col("Período", () => `${dm(inicio)} a ${dm(fim)}${parcial ? " (parcial)" : ""}`),
        col("Dias trabalhados", (l) => l.t.dias),
        col("Horas trabalhadas", (l) => h(l.t.trabalhado)),
        col("Extra 50%", (l) => h(l.t.extra50)),
        col("Extra 100%", (l) => h(l.t.extra100)),
        col("Destino da extra 50%", () => (banco ? "Banco de horas" : "Pagar")),
        col("Reflexo no DSR", (l) => h(l.t.dsr)),
        col("Saldo do banco no mês", (l) => (banco ? h(l.t.banco) : "")),
        col("Horas a menos", (l) => h(l.t.menos)),
        col("Noturno", (l) => h(l.t.noturno)),
        col("Faltas", (l) => l.t.faltas),
        col("Faltas abonadas", (l) => l.t.abonados),
        col("DSR perdidos", (l) => l.t.dsr_perdidos),
        col("Diárias", (l) => l.t.diarias),
        col("Valor das diárias", (l) => l.t.diarias_valor.toFixed(2).replace(".", ",")),
        col("Dias para conferir", (l) => l.ficha.pendencias.length),
        col("Situação", (l) => SITUACAO[l.situacao].rotulo),
      ],
      `EXEMPLO-fechamento-${mes}`,
    );
    toast.success("Fechamento baixado.");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-[13px]">
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">Mês</span>
          <input type="month" value={mes} max={ate.slice(0, 7)} onChange={(ev) => setMes(ev.target.value)} className={campo} />
        </label>
        {filtroTipo}
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">Horas extras</span>
          <select value={p.extras} onChange={(ev) => setP({ ...p, extras: ev.target.value as typeof p.extras })} className={campo}>
            <option value="pagar">Pagar na folha</option>
            <option value="banco">Banco de horas</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">Diária (R$)</span>
          <input type="number" min={0} step={1} value={p.diaria} onChange={(ev) => setP({ ...p, diaria: Math.max(0, Number(ev.target.value)) })} className={`${campo} w-20`} />
        </label>
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">a partir de</span>
          <select value={p.diaria_min_h} onChange={(ev) => setP({ ...p, diaria_min_h: Number(ev.target.value) })} className={campo}>
            {[4, 6, 8].map((n) => <option key={n} value={n}>{n} h no dia</option>)}
          </select>
        </label>
        <button type="button" onClick={baixar} disabled={!linhas.length} className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-2 font-medium hover:bg-secondary disabled:opacity-40">
          <Download className="h-4 w-4" /> Baixar (CSV)
        </button>
      </div>

      {!mesBom ? (
        <p className="rounded-2xl border border-border bg-card px-5 py-8 text-center text-[13px] text-muted-foreground">Escolha um mês que já tenha jornada.</p>
      ) : !pessoas.length ? (
        <p className="rounded-2xl border border-border bg-card px-5 py-8 text-center text-[13px] text-muted-foreground">Ainda não há empregados deste tipo com registro nesta empresa.</p>
      ) : e.erro ? (
        <p className="rounded-2xl border border-coral-line bg-coral-tint px-5 py-4 text-[13px]">{mensagemErro(e.erro)}</p>
      ) : !e.pronto ? (
        <p className="flex items-center gap-2 rounded-2xl border border-border bg-card px-5 py-8 text-[13px] text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Somando o mês…</p>
      ) : (
        <>
          <p className="rounded-xl border border-gold-line bg-gold-tint px-4 py-2.5 text-[13px]">
            <b>Protótipo com dados de exemplo.</b>{" "}
            {parcial ? `Mês em andamento: soma até ${dm(fim)}. A assinatura abre quando o mês fechar; para testar, escolha o mês anterior.` : "Decisões e assinaturas somem ao recarregar a página."}
          </p>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatTile icon={Users} label="Espelhos assinados" value={`${assinados} de ${linhas.length}`} color="var(--leaf)" />
            <StatTile icon={AlertTriangle} label="Dias para conferir" value={String(pendencias)} color="var(--coral)" foot="ficam fora da soma até alguém decidir" />
            <StatTile icon={Clock} label="Extras de 50%" value={h(soma((t) => t.extra50))} color="var(--gold)" foot={banco ? "vão para o banco de horas" : `mais ${h(soma((t) => t.dsr))} de reflexo no DSR`} />
            <StatTile icon={Clock} label="Extras de 100%" value={h(soma((t) => t.extra100))} color="var(--gold)" foot="domingos e feriados nacionais" />
            <StatTile icon={Banknote} label="Diárias" value={reais(soma((t) => t.diarias_valor))} color="var(--brand-navy)" foot={`${soma((t) => t.diarias)} diárias`} />
          </div>
          <Card
            title="Fechamento por empregado"
            icon={FileText}
            action={
              <>
                <SeloExemplo />
                <button type="button" onClick={() => enviar(prontos)} disabled={!prontos.length} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-navy px-3 py-1.5 text-[13px] font-medium text-white disabled:opacity-40">
                  <Smartphone className="h-4 w-4" /> Pedir assinatura dos prontos ({prontos.length})
                </button>
              </>
            }
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-[13px]">
                <thead className="bg-secondary/60 text-[12px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-semibold">Empregado</th>
                    {["Dias", "Horas", "Extra 50%", "Extra 100%", banco ? "Saldo do banco" : "Reflexo DSR", "A menos", "Faltas", "Diárias"].map((x) => (
                      <th key={x} className="px-3 py-2.5 text-right font-semibold">{x}</th>
                    ))}
                    <th className="px-3 py-2.5 text-left font-semibold">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {linhas.map((l) => (
                    <tr key={l.id} className="hover:bg-secondary/40">
                      <td className="px-4 py-2.5">
                        <button type="button" onClick={() => setAberto(l.id)} className="text-left font-medium hover:underline">{l.ficha.nome}</button>
                        <span className="block text-[12px] capitalize text-muted-foreground">{l.tipo} · {l.ficha.matricula || "sem matrícula"}</span>
                      </td>
                      {[String(l.t.dias), h(l.t.trabalhado), ouTraco(l.t.extra50), ouTraco(l.t.extra100), ouTraco(banco ? l.t.banco : l.t.dsr), ouTraco(l.t.menos), l.t.faltas ? String(l.t.faltas) : "—", String(l.t.diarias)].map((v, i) => (
                        <td key={i} className="px-3 py-2.5 text-right tabular-nums">{v}</td>
                      ))}
                      <td className="px-3 py-2.5">
                        <Pill tone={SITUACAO[l.situacao].tom}>{SITUACAO[l.situacao].rotulo}{l.situacao === "pendente" ? ` (${l.ficha.pendencias.length})` : ""}</Pill>
                        <Acao l={l} pode={podeEnviar(l)} onEnviar={() => enviar([l])} onAssinar={() => setAssinando(l.id)} onVer={() => setAberto(l.id)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <p className="text-[12px] text-muted-foreground">
            Jornada de 8 h por dia. Reflexo no DSR: extras de 50% ÷ dias úteis × domingos e feriados. Só feriados nacionais; o limite de 44 h na semana e escalas como 12x36
            ainda não entram. Valor em dinheiro das horas fica para a folha. Confirme as regras com o jurídico e com a convenção do cliente.
            {exemploCecoti() && " Nesta empresa aparecem só os ajudantes de exemplo; os motoristas reais ficam de fora."}
          </p>
        </>
      )}

      <Dialog open={detalhe != null} onOpenChange={(o) => !o && setAberto(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {detalhe && (
            <Detalhe
              l={detalhe}
              assinatura={assinaturas[detalhe.id]}
              onReenviar={podeEnviar(detalhe) ? () => { setAberto(null); enviar([detalhe]); } : undefined}
              onConferir={(r) => {
                setAberto(null);
                onAjudante(r, detalhe.regra!);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      {paraAssinar && (
        <AssinarEspelho
          ficha={paraAssinar.ficha}
          t={paraAssinar.t}
          periodo={periodo}
          onFechar={() => setAssinando(null)}
          onConcluir={(a) => setAssinaturas((x) => ({ ...x, [paraAssinar.id]: a }))}
        />
      )}
    </div>
  );
}

function Acao({ l, pode, onEnviar, onAssinar, onVer }: { l: Linha; pode: boolean; onEnviar: () => void; onAssinar: () => void; onVer: () => void }) {
  const link = "mt-1 block font-medium text-brand-blue hover:underline";
  if (l.situacao === "enviado") return <button type="button" onClick={onAssinar} className={link}>Abrir como empregado</button>;
  if (l.situacao === "assinado") return <button type="button" onClick={onVer} className={link}>Ver assinatura</button>;
  if (l.situacao === "contestado") return <button type="button" onClick={onVer} className={link}>Ver contestação</button>;
  if (pode) return <button type="button" onClick={onEnviar} className={link}>Pedir assinatura</button>;
  return <button type="button" onClick={onVer} className={link}>{l.ficha.pendencias.length ? "Conferir" : "Ver dias"}</button>;
}

function Detalhe({ l, assinatura: a, onReenviar, onConferir }: { l: Linha; assinatura?: Assinatura; onReenviar?: () => void; onConferir: (r: Parameters<Abrir>[0]) => void }) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>{l.ficha.nome}</DialogTitle>
        <DialogDescription>{l.t.dias} dias trabalhados · {h(l.t.trabalhado)} · {l.t.faltas} faltas · {l.t.abonados} abonadas</DialogDescription>
      </DialogHeader>
      <div className="space-y-4 text-[13px]">
        {l.situacao === "mudou" && <p className="rounded-lg border border-coral-line bg-coral-tint px-4 py-3">Um dia mudou depois que o espelho foi enviado. O que existia antes não vale mais: peça a assinatura de novo.</p>}
        {a?.situacao === "contestado" && (
          <div className="rounded-lg border border-coral-line bg-coral-tint px-4 py-3">
            <p><b>O empregado contestou:</b> {a.contestacao}</p>
            {onReenviar && <button type="button" onClick={onReenviar} className="mt-2 font-medium text-brand-blue hover:underline">Já conferi: pedir assinatura de novo</button>}
          </div>
        )}
        {a?.situacao === "assinado" && l.situacao === "assinado" && (
          <div className="rounded-lg border border-leaf-line bg-leaf-tint px-4 py-3">
            <p><b>Assinado</b> em {new Date(a.em).toLocaleString("pt-BR")}</p>
            <img src={a.desenho} alt={`Assinatura de ${l.ficha.nome}`} className="my-2 h-20 rounded bg-white" />
            <p className="break-all text-[12px] text-muted-foreground">Código do documento: {a.codigo}</p>
          </div>
        )}
        {l.ficha.pendencias.length > 0 && (
          <div>
            <p className="mb-1 font-semibold">Dias para conferir</p>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {l.ficha.pendencias.map((d) => (
                <li key={d.dia} className="flex items-center gap-3 px-3 py-2">
                  <span className="tabular-nums">{dm(d.dia)}</span>
                  <span className="flex-1">{d.motivo}</span>
                  {d.ajudante && <button type="button" onClick={() => onConferir(d.ajudante!)} className="font-medium text-brand-blue hover:underline">Conferir</button>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <table className="w-full">
          <thead className="text-[12px] uppercase tracking-wide text-muted-foreground">
            <tr>{["Dia", "Horário", "Horas", "Extra", "Obs."].map((x) => <th key={x} className="py-1.5 text-left font-semibold">{x}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-border">
            {l.ficha.dias.map((d) => (
              <tr key={d.dia}>
                <td className="py-1.5 tabular-nums">{dm(d.dia)}</td>
                <td className="py-1.5 tabular-nums">{d.entrada ? `${d.entrada} – ${d.saida}` : "—"}</td>
                <td className="py-1.5 tabular-nums">{ouTraco(d.trabalhado)}</td>
                <td className="py-1.5 tabular-nums">{d.extra100 ? `${h(d.extra100)} (100%)` : ouTraco(d.extra50)}</td>
                <td className="py-1.5">{d.obs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
