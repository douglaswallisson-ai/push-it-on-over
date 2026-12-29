import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, BadgeCheck, CalendarDays, Camera, Clock, Download, FileText, Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { MapaCliente } from "@/components/ss/mapa/MapaCliente";
import { Card, Pill, StatTile, type PillTone } from "@/components/ss/ui/data";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  ajudantesDiaQuery,
  duplasQuery,
  exemploCecoti,
  espelhoAjudanteQuery,
  type AjudantesDia,
  type Apuracao,
  type DiaAjudante,
  type RegraAjudante,
  type SituacaoAjudante,
} from "@/lib/ajudantes-api";
import { exportarCSV } from "@/lib/export";
import { mensagemErro } from "@/lib/suporte-api";
import { cn } from "@/lib/utils";
import { FotoCabine } from "./FotoCabine";

/**
 * Ajudante dentro da jornada e do espelho de ponto (PROTÓTIPO): o botton marca o
 * horário e a foto da cabine confirma quem embarcou. Regras em
 * `lib/ficticio/ajudantes-regras.ts`.
 */

const SITUACAO: Record<SituacaoAjudante, { rotulo: string; tom: PillTone }> = {
  confirmado: { rotulo: "Confirmado", tom: "green" },
  parcial: { rotulo: "Confirmado em parte", tom: "coral" },
  botton_sem_ajudante: { rotulo: "Botton sem ajudante", tom: "coral" },
  outra_pessoa: { rotulo: "Outra pessoa", tom: "coral" },
  falta: { rotulo: "Falta", tom: "coral" },
  botton_esquecido: { rotulo: "Botton esquecido", tom: "gold" },
  sem_prova: { rotulo: "Sem imagem", tom: "gold" },
};

type Decisao = { aceita: boolean; motivo: string };
export type Decisoes = Record<string, Decisao>;
export const chave = (r: DiaAjudante) => `${r.ajudante_id}|${r.dia}`;

const hora = (m: number | null) => (m == null ? "—" : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
const duracao = (m: number) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
const dataBr = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
const semana = (s: string) => ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][new Date(`${s}T12:00`).getDay()];

/** Tempo marcado no dia; só com fotos, desconta o almoço padrão. */
const marcado = (a: Apuracao, r: RegraAjudante) =>
  a.base === "fotos" ? Math.max(0, a.saida! - a.entrada! - (a.saida! - a.entrada! > r.almoco_apos_min ? r.almoco_min : 0)) : a.minutos_botton;
/** Horas para o DP: as confirmadas por foto, ou o que o DP decidiu. */
export const horasValidas = (a: Apuracao, r: RegraAjudante, d?: Decisao) => (d ? (d.aceita ? marcado(a, r) : 0) : a.minutos_confirmados);
/** Ainda precisa de alguém olhar? */
export const pendente = (r: DiaAjudante, d?: Decisao) => r.apuracao.alertas.length > 0 && !d;

const campo = "h-9 rounded-lg border border-border bg-white px-3 text-[13px]";
const th = "px-3 py-2.5 text-left font-semibold";

export type AjudanteAberto = { registro: DiaAjudante; regra: RegraAjudante };

/** Painel lateral com as provas do dia e a decisão do DP. */
export function PainelAjudante({ aberto, decisoes, setDecisoes, onClose, onEspelho }: { aberto: AjudanteAberto | null; decisoes: Decisoes; setDecisoes: Dispatch<SetStateAction<Decisoes>>; onClose: () => void; onEspelho: (id: number) => void }) {
  return (
    <Sheet open={aberto != null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-[720px]">
        {aberto && (
          <Detalhe
            key={chave(aberto.registro)}
            r={aberto.registro}
            regra={aberto.regra}
            decisao={decisoes[chave(aberto.registro)]}
            onDecidir={(d) => setDecisoes((x) => ({ ...x, [chave(aberto.registro)]: d }))}
            onEspelho={() => onEspelho(aberto.registro.ajudante_id)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Aviso obrigatório onde o exemplo aparece dentro de um cliente real. */
export function SeloExemplo() {
  return exemploCecoti() ? <Pill tone="gold">exemplo</Pill> : null;
}

/** Linhas dos ajudantes na MESMA tabela da jornada do dia dos motoristas. */
export function LinhasAjudantes({ dados, linhas, decisoes, onAbrir }: { dados: AjudantesDia; linhas: DiaAjudante[]; decisoes: Decisoes; onAbrir: Abrir }) {
  return linhas.map((r) => {
    const a = r.apuracao;
    const pausa = a.almoco ? `${a.almoco.ate - a.almoco.de} min` : "—";
    return (
      <tr key={`a-${r.ajudante_id}`} className="cursor-pointer hover:bg-secondary/40" onClick={() => onAbrir(r, dados.regra)}>
        <td className="px-4 py-2.5">
          <span className="flex items-center gap-1.5">
            <button type="button" className="text-left font-medium hover:underline">{r.nome}</button> <SeloExemplo />
          </span>
          <span className="block text-[12px] text-muted-foreground">Ajudante · com {r.motorista}</span>
        </td>
        <td className="px-3 py-2.5 font-mono text-[13px]">{a.base === "fotos" && "≈ "}{hora(a.entrada)} – {hora(a.saida)}</td>
        <td className="px-3 py-2.5 text-right font-mono">{duracao(horasValidas(a, dados.regra, decisoes[chave(r)]))}</td>
        <td className="px-3 py-2.5 text-right text-muted-foreground">—</td>
        <td className="px-3 py-2.5 text-right text-muted-foreground">—</td>
        <td className="px-3 py-2.5 text-right font-mono">{pausa}</td>
        <td className="px-3 py-2.5 text-right text-muted-foreground">—</td>
        <td className="px-4 py-2.5"><PillsSituacao r={r} d={decisoes[chave(r)]} /></td>
      </tr>
    );
  });
}

export type Abrir = (r: DiaAjudante, regra: RegraAjudante) => void;

function Carregando({ erro }: { erro: unknown }) {
  return erro ? (
    <p className="rounded-2xl border border-coral-line bg-coral-tint px-5 py-4 text-[13px]">{mensagemErro(erro)}</p>
  ) : (
    <p className="flex items-center gap-2 rounded-2xl border border-border bg-card px-5 py-8 text-[13px] text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
    </p>
  );
}

function PillsSituacao({ r, d }: { r: DiaAjudante; d?: Decisao }) {
  const s = SITUACAO[r.apuracao.situacao];
  return (
    <span className="flex flex-wrap gap-1">
      <Pill tone={s.tom}>{s.rotulo}</Pill>
      {d && <Pill tone="sky">{d.aceita ? "Aceito pelo DP" : "Recusado pelo DP"}</Pill>}
    </span>
  );
}

/* ------------------------------------------------------ conferência do dia */

/** Jornada do dia só com ajudantes (filtro "Ajudante"). */
export function DiaAjudantes({ g, dia, decisoes, onAbrir, onEspelho }: { g: string; dia: string; decisoes: Decisoes; onAbrir: Abrir; onEspelho: (id: number) => void }) {
  const q = useQuery(ajudantesDiaQuery(g, dia));
  const duplas = useQuery(duplasQuery(g));
  const [soPendentes, setSoPendentes] = useState(false);
  const regra = q.data?.regra;
  const todas = q.data?.linhas ?? [];
  const pendentes = todas.filter((r) => pendente(r, decisoes[chave(r)]));
  const linhas = soPendentes ? pendentes : todas;
  const semProva = todas.reduce((s, r) => s + r.apuracao.minutos_botton - r.apuracao.minutos_confirmados, 0);

  return (
    <>
      {!regra ? (
        <Carregando erro={q.error} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile icon={Users} label="Ajudantes escalados" value={String(todas.length)} foot={`em ${dataBr(dia)}`} />
            <StatTile icon={BadgeCheck} label="Presença confirmada" value={String(todas.filter((r) => r.apuracao.situacao === "confirmado").length)} color="var(--leaf)" foot="botton e foto concordam" />
            <StatTile icon={AlertTriangle} label="Para conferir" value={String(pendentes.length)} color="var(--coral)" foot="com alerta e sem decisão do DP" />
            <StatTile icon={Clock} label="Horas de botton sem prova" value={duracao(semProva)} color="var(--gold)" foot="botton ligado, ajudante não confirmado" />
          </div>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={soPendentes} onChange={(e) => setSoPendentes(e.target.checked)} /> Só o que falta conferir
          </label>
          <Card title="Ajudantes do dia" icon={Users} action={<SeloExemplo />} bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-[13px]">
                <thead className="bg-secondary/60 text-[12px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    {["Ajudante", "Motorista e veículo", "Entrada", "Almoço", "Saída", "Confirmado", "Situação", "Alertas"].map((h) => (
                      <th key={h} className={th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {linhas.map((r) => {
                    const a = r.apuracao;
                    return (
                      <tr key={r.ajudante_id} className="cursor-pointer hover:bg-secondary/40" onClick={() => onAbrir(r, regra)}>
                        <td className="px-3 py-2.5">
                          <button type="button" className="text-left font-medium hover:underline">{r.nome}</button>
                          <span className="block text-[12px] text-muted-foreground">{r.ponto.nome} · {hora(r.previsto)}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          {r.motorista}
                          <span className="block text-[12px] text-muted-foreground">{r.veiculo}</span>
                        </td>
                        <Horarios a={a} />
                        <td className="px-3 py-2.5 font-mono font-semibold">{duracao(a.minutos_confirmados)}</td>
                        <td className="px-3 py-2.5"><PillsSituacao r={r} d={decisoes[chave(r)]} /></td>
                        <td className="max-w-[260px] px-3 py-2.5 text-[12px] text-muted-foreground">{a.alertas.map((x) => x.titulo).join(" · ") || "—"}</td>
                      </tr>
                    );
                  })}
                  {!linhas.length && (
                    <tr>
                      <td colSpan={8} className="px-4 py-6 text-center text-muted-foreground">{todas.length ? "Tudo conferido neste dia." : "Nenhum ajudante escalado neste dia."}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
          {duplas.data && duplas.data.length > 0 && (
            <Card title="Duplas com mais divergência nos últimos 30 dias" icon={AlertTriangle} action={<SeloExemplo />} bodyClassName="p-0">
              <ul className="divide-y divide-border text-[13px]">
                {duplas.data.map((d) => (
                  <li key={d.ajudante_id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
                    <span className="min-w-[260px] font-medium">{d.motorista} <span className="text-muted-foreground">com</span> {d.ajudante}</span>
                    <span>{d.divergentes} de {d.dias} dias com divergência</span>
                    <span className="text-muted-foreground">{duracao(d.minutos_sem_prova)} sem prova</span>
                    <button type="button" onClick={() => onEspelho(d.ajudante_id)} className="ml-auto text-brand-blue hover:underline">Ver espelho</button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <NotaRegra r={regra} />
        </>
      )}
    </>
  );
}

function Horarios({ a }: { a: Apuracao }) {
  const aprox = a.base === "fotos" ? "≈ " : "";
  return (
    <>
      <td className="whitespace-nowrap px-3 py-2.5 font-mono">{a.entrada != null && aprox}{hora(a.entrada)}</td>
      <td className="whitespace-nowrap px-3 py-2.5 font-mono">{a.almoco ? `${hora(a.almoco.de)} – ${hora(a.almoco.ate)}` : "—"}</td>
      <td className="whitespace-nowrap px-3 py-2.5 font-mono">{a.saida != null && aprox}{hora(a.saida)}</td>
    </>
  );
}

function NotaRegra({ r }: { r: RegraAjudante }) {
  return (
    <p className="text-[12px] leading-relaxed text-muted-foreground">
      O botton marca o horário e a foto confirma a pessoa. Só entra como confirmado o trecho em que o ajudante aparece na foto. Mais de {r.ausencia_min} min sem o
      botton conta como intervalo. O sistema guarda a primeira foto, a última antes do almoço, a primeira da volta e a última do dia, além das que mostram divergência;
      as outras são descartadas. Sem o botton, a câmera continua fotografando a cada {r.foto_programada_min} min. Embarque aceito até {r.raio_embarque_m} m do ponto
      combinado. É conferência para o DP, não substitui o registro oficial de ponto. Protótipo: as
      imagens são ilustrações e a decisão do DP some ao sair desta tela.
    </p>
  );
}

/* ---------------------------------------------------------------- detalhe */

const MOTIVOS = ["Conferido com o motorista", "Conferido com o ajudante", "Botton esquecido ou com defeito", "Câmera com defeito", "Ajudante não trabalhou", "Outro"];

function Detalhe({ r, regra, decisao, onDecidir, onEspelho }: { r: DiaAjudante; regra: RegraAjudante; decisao?: Decisao; onDecidir: (d: Decisao) => void; onEspelho: () => void }) {
  const a = r.apuracao;
  const [motivo, setMotivo] = useState(decisao?.motivo ?? "");
  // O mapa dentro do painel lateral só monta depois da animação.
  const [mapa, setMapa] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMapa(true), 400);
    return () => clearTimeout(t);
  }, []);
  const decidir = (aceita: boolean) => {
    onDecidir({ aceita, motivo });
    toast.success(aceita ? "Horas aceitas no espelho." : "Horas recusadas no espelho.");
  };
  return (
    <>
      <SheetHeader>
        <SheetTitle className="flex items-center gap-2">{r.nome} <SeloExemplo /></SheetTitle>
        <p className="text-[13px] text-muted-foreground">{dataBr(r.dia)} · com {r.motorista} · {r.veiculo}</p>
      </SheetHeader>
      <div className="mt-5 space-y-5">
        <PillsSituacao r={r} d={decisao} />
        {a.alertas.map((x) => (
          <p key={x.codigo} className={cn("rounded-lg px-3 py-2 text-[13px]", x.gravidade === "grave" ? "bg-coral-tint" : "bg-gold-tint")}>
            <b>{x.titulo}:</b> {x.detalhe}
          </p>
        ))}
        <LinhaDoTempo a={a} />
        <section>
          <h3 className="mb-2 flex items-center gap-2 text-[13px] font-semibold">
            <Camera className="h-4 w-4 text-brand-navy" /> Fotos guardadas
            <span className="font-normal text-muted-foreground">{a.fotos.length} de {a.fotos_tiradas} tiradas no dia</span>
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {a.fotos.map((f) => <FotoCabine key={f.min} foto={f} veiculo={r.veiculo} />)}
          </div>
        </section>
        <section>
          <h3 className="mb-1 text-[13px] font-semibold">Onde as fotos foram tiradas</h3>
          <p className="mb-2 text-[12px] text-muted-foreground">
            Combinado: {r.ponto.nome}, {hora(r.previsto)}
            {a.distancia_embarque_m != null && ` · ajudante visto pela primeira vez a ${a.distancia_embarque_m.toLocaleString("pt-BR")} m`}
          </p>
          {mapa ? (
            <MapaCliente
              veiculos={[]}
              selecionado={null}
              onSelect={() => {}}
              altura="h-[260px]"
              camadas={false}
              percurso={[r.ponto, ...a.fotos].map((p) => [p.lat, p.lng])}
              eventos={[
                ...a.fotos.map((f) => ({ lat: f.lat, lng: f.lng, cor: f.ocupante === "ajudante" ? "#78c052" : f.ocupante === "indefinido" ? "#d08a2e" : "#c0392b", titulo: "Foto", hora: hora(f.min) })),
                // Por último, para ficar por cima das fotos.
                { ...r.ponto, cor: "#1B3A6B", titulo: "Ponto combinado", hora: hora(r.previsto), detalhe: r.ponto.nome },
              ]}
            />
          ) : (
            <div className="h-[260px] rounded-xl bg-secondary/60" />
          )}
        </section>
        <section className="space-y-3 rounded-xl border border-border p-4">
          <h3 className="text-[13px] font-semibold">Decisão do DP</h3>
          <p className="text-[13px] text-muted-foreground">
            Confirmado por foto: <b className="text-foreground">{duracao(a.minutos_confirmados)}</b>
            {a.entrada != null && <> · horário marcado: <b className="text-foreground">{duracao(marcado(a, regra))}</b>{a.base === "fotos" && ` (já descontado o almoço de ${regra.almoco_min} min)`}</>}
          </p>
          <select value={motivo} onChange={(e) => setMotivo(e.target.value)} aria-label="Motivo da decisão" className={cn(campo, "w-full")}>
            <option value="">Escolha o motivo</option>
            {MOTIVOS.map((m) => <option key={m}>{m}</option>)}
          </select>
          <div className="flex flex-wrap gap-2">
            {a.entrada != null && (
              <button type="button" disabled={!motivo} onClick={() => decidir(true)} className="rounded-lg bg-brand-navy px-4 py-2 text-[13px] font-semibold text-white disabled:opacity-40">Aceitar horário marcado</button>
            )}
            <button type="button" disabled={!motivo} onClick={() => decidir(false)} className="rounded-lg border border-border bg-white px-4 py-2 text-[13px] font-semibold disabled:opacity-40">Recusar o dia</button>
            <button type="button" onClick={onEspelho} className="ml-auto text-[13px] text-brand-blue hover:underline">Ver espelho do ajudante</button>
          </div>
        </section>
      </div>
    </>
  );
}

/** Botton × foto na mesma régua: a diferença entre as barras é o que falta provar. */
function LinhaDoTempo({ a }: { a: Apuracao }) {
  const de = 5 * 60;
  const total = 13 * 60;
  const pct = (m: number) => Math.max(0, Math.min(100, ((m - de) / total) * 100));
  const Faixa = ({ rotulo, blocos, cor }: { rotulo: string; blocos: { de: number; ate: number }[]; cor: string }) => (
    <div className="flex items-center gap-3">
      <span className="w-28 shrink-0 text-[12px] text-muted-foreground">{rotulo}</span>
      <div className="relative h-5 flex-1 rounded bg-secondary">
        {blocos.map((b) => (
          <div key={b.de} title={`${hora(b.de)} às ${hora(b.ate)}`} className={cn("absolute inset-y-0 min-w-[3px] rounded", cor)} style={{ left: `${pct(b.de)}%`, width: `${pct(b.ate) - pct(b.de)}%` }} />
        ))}
      </div>
    </div>
  );
  return (
    <div className="space-y-1.5">
      <Faixa rotulo="Sinal do botton" blocos={a.blocos} cor="bg-brand-navy/70" />
      <Faixa rotulo="Visto na foto" blocos={a.base === "fotos" ? [{ de: a.entrada!, ate: a.entrada! }, { de: a.saida!, ate: a.saida! }] : a.confirmados} cor="bg-leaf" />
      <div className="ml-[124px] flex justify-between font-mono text-[12px] text-muted-foreground">
        {["05h", "09h20", "13h40", "18h"].map((h) => <span key={h}>{h}</span>)}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- espelho */

/** Espelho de ponto quando o empregado escolhido é ajudante. */
export function EspelhoAjudante({ g, quem, inicio, fim, decisoes, onAbrir }: { g: string; quem: number; inicio: string; fim: string; decisoes: Decisoes; onAbrir: Abrir }) {
  const q = useQuery(espelhoAjudanteQuery(g, quem, inicio, fim));
  const e = q.data;
  const dias = (e?.dias ?? []).flatMap((d) => d.registro ?? []);
  const nPendentes = dias.filter((r) => pendente(r, decisoes[chave(r)])).length;
  const soma = (f: (r: DiaAjudante) => number) => duracao(dias.reduce((s, r) => s + f(r), 0));
  const periodoRuim = !inicio || !fim || inicio > fim || (Date.parse(fim) - Date.parse(inicio)) / 86_400_000 > 30;

  const baixar = () => {
    if (!e) return;
    const col = (cabecalho: string, valor: (r: DiaAjudante) => string) => ({ cabecalho, valor: (d: (typeof e.dias)[number]) => (d.registro ? valor(d.registro) : "") });
    exportarCSV(
      e.dias,
      [
        { cabecalho: "Matrícula", valor: () => e.matricula },
        { cabecalho: "Ajudante", valor: () => e.nome },
        { cabecalho: "Dia", valor: (d) => dataBr(d.dia) },
        col("Motorista", (r) => r.motorista),
        col("Veículo", (r) => r.veiculo),
        col("Ponto combinado", (r) => r.ponto.nome),
        col("Entrada", (r) => (r.apuracao.entrada == null ? "" : hora(r.apuracao.entrada))),
        col("Saída almoço", (r) => (r.apuracao.almoco ? hora(r.apuracao.almoco.de) : "")),
        col("Volta almoço", (r) => (r.apuracao.almoco ? hora(r.apuracao.almoco.ate) : "")),
        col("Saída", (r) => (r.apuracao.saida == null ? "" : hora(r.apuracao.saida))),
        col("Horas de botton", (r) => duracao(r.apuracao.minutos_botton)),
        col("Horas confirmadas por foto", (r) => duracao(r.apuracao.minutos_confirmados)),
        col("Horas válidas", (r) => duracao(horasValidas(r.apuracao, e.regra, decisoes[chave(r)]))),
        col("Situação", (r) => SITUACAO[r.apuracao.situacao].rotulo),
        col("Alertas", (r) => r.apuracao.alertas.map((x) => `${x.titulo}: ${x.detalhe}`).join(" | ")),
        col("Decisão do DP", (r) => {
          const d = decisoes[chave(r)];
          return d ? `${d.aceita ? "Aceito" : "Recusado"} - ${d.motivo}` : r.apuracao.alertas.length ? "Pendente" : "";
        }),
      ],
      `espelho-ponto-${exemploCecoti() ? "exemplo-" : ""}${e.nome.replace(/\s+/g, "-").toLowerCase()}`,
    );
    toast.success("Espelho baixado.");
  };

  return (
    <>
      {periodoRuim ? (
        <p className="rounded-2xl border border-border bg-card px-5 py-8 text-center text-[13px] text-muted-foreground">
          Escolha um período de até 31 dias, com a data inicial antes da final.
        </p>
      ) : !e ? (
        <Carregando erro={q.error} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile icon={CalendarDays} label="Dias escalados" value={String(dias.length)} />
            <StatTile icon={BadgeCheck} label="Horas válidas" value={soma((r) => horasValidas(r.apuracao, e.regra, decisoes[chave(r)]))} color="var(--leaf)" foot="confirmadas por foto ou aceitas pelo DP" />
            <StatTile icon={Clock} label="Horas de botton" value={soma((r) => r.apuracao.minutos_botton)} color="var(--gold)" foot="o que o botton marcou sozinho" />
            <StatTile icon={AlertTriangle} label="Dias para conferir" value={String(nPendentes)} color="var(--coral)" foot="com alerta e sem decisão" />
          </div>
          <Card
            title={`Espelho de ponto · ${e.nome} · ajudante · matrícula ${e.matricula}`}
            icon={FileText}
            action={
              <>
                <SeloExemplo />
                <button type="button" onClick={baixar} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-[13px] font-medium hover:bg-secondary">
                  <Download className="h-4 w-4" /> Baixar para a folha (CSV)
                </button>
              </>
            }
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-[13px]">
                <thead className="bg-secondary/60 text-[12px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    {["Dia", "Entrada", "Almoço", "Saída", "Botton", "Válidas", "Situação", "Alertas"].map((h) => <th key={h} className={th}>{h}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {e.dias.map(({ dia, registro: r }) =>
                    r ? (
                      <tr key={dia} className="cursor-pointer hover:bg-secondary/40" onClick={() => onAbrir(r, e.regra)}>
                        <td className="whitespace-nowrap px-3 py-2"><button type="button" className="hover:underline">{semana(dia)} {dataBr(dia).slice(0, 5)}</button></td>
                        <Horarios a={r.apuracao} />
                        <td className="px-3 py-2 font-mono">{duracao(r.apuracao.minutos_botton)}</td>
                        <td className="px-3 py-2 font-mono font-semibold">{duracao(horasValidas(r.apuracao, e.regra, decisoes[chave(r)]))}</td>
                        <td className="px-3 py-2"><PillsSituacao r={r} d={decisoes[chave(r)]} /></td>
                        <td className="max-w-[280px] px-3 py-2 text-[12px] text-muted-foreground">{r.apuracao.alertas.map((x) => x.titulo).join(" · ") || "—"}</td>
                      </tr>
                    ) : (
                      <tr key={dia} className="bg-secondary/30 text-muted-foreground">
                        <td className="px-3 py-2">{semana(dia)} {dataBr(dia).slice(0, 5)}</td>
                        <td colSpan={7} className="px-3 py-2">Sem escala</td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          </Card>
          <NotaRegra r={e.regra} />
        </>
      )}
    </>
  );
}
