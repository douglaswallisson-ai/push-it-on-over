/**
 * Copiloto IA do CCO — PROTÓTIPO DE CONCEITO (pedido do PM, 21/12/2026).
 *
 * A ideia: o operador não olha a fila bruta de alarmes; olha o que a IA triou.
 * Cada card é um problema com contexto (telemetria + relevo + histórico) e uma
 * ação sugerida; o painel direito mostra COMO o copiloto chegou naquilo, porque
 * sugestão sem evidência não gera confiança. Em cima, o resumo do turno; em
 * baixo, a passagem de plantão pronta para o operador que entra.
 *
 * Nada aqui é calculado: é a tela de referência para o PM avaliar antes de o
 * backend existir (triagem via LLM sobre alarm_violation + dev_status + relevo).
 * Sem fonte real → ModuloSemFonte, como manda o CLAUDE.md de screens.
 */
import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  BrainCircuit,
  CheckCheck,
  ClipboardCopy,
  Filter,
  MapPin,
  MessageSquareText,
  ShieldAlert,
  ThumbsDown,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { Card, Pill, StatTile } from "@/components/ss/ui/data";
import { ModuloSemFonte } from "@/components/ss/ui/SeloDadosExemplo";
import { cn } from "@/lib/utils";

type Prioridade = "critico" | "atencao" | "observar";

type CardTriado = {
  id: string;
  prioridade: Prioridade;
  veiculo: string;
  ha: string;
  titulo: string;
  resumo: string;
  /** Evidências que levaram o copiloto à conclusão, na ordem em que pesaram. */
  evidencias: { fonte: string; fato: string }[];
  acao: string;
};

const PRIORIDADE: Record<Prioridade, { rotulo: string; tom: "coral" | "gold" | "sky" }> = {
  critico: { rotulo: "Crítico", tom: "coral" },
  atencao: { rotulo: "Atenção", tom: "gold" },
  observar: { rotulo: "Observar", tom: "sky" },
};

/** Fila fictícia — placas e nomes inventados, nada de cliente real. */
const FILA: CardTriado[] = [
  {
    id: "c1",
    prioridade: "critico",
    veiculo: "RTX-2B41",
    ha: "há 4 min",
    titulo: "3 freadas bruscas em 12 min na descida da Serra Azul",
    resumo:
      "Motorista está há 9 dias na empresa e é a primeira vez dele nesta rota. O trecho tem 6,2 km de descida a −8% e concentra os eventos graves da linha. Velocidade chegou a 82 km/h onde a frota desce a 58.",
    evidencias: [
      { fonte: "Alarmes", fato: "3 freadas bruscas entre 14:02 e 14:14, mesma sequência de curvas" },
      { fonte: "Relevo", fato: "Descida de 6,2 km a −8% (km 212–218 da BR-000)" },
      { fonte: "Histórico da rota", fato: "4 dos 5 eventos graves da linha em 2026 foram neste trecho" },
      { fonte: "Cadastro", fato: "Motorista admitido há 9 dias; primeira viagem nesta linha" },
    ],
    acao: "Ligar para o motorista agora e orientar a descida; registrar contato preventivo.",
  },
  {
    id: "c2",
    prioridade: "critico",
    veiculo: "PZK-7C15",
    ha: "há 11 min",
    titulo: "Temperatura do motor subindo há 3 dias — hoje passou de 98 °C",
    resumo:
      "A mediana de temperatura subiu 4 °C por dia desde terça, sempre nas mesmas subidas e com carga parecida. Hoje bateu 98 °C. O padrão aponta arrefecimento (não sensor): a pressão de óleo e a rotação seguem normais.",
    evidencias: [
      { fonte: "Telemetria (3 dias)", fato: "Mediana 86 → 90 → 94 °C; hoje pico de 98 °C às 13:40" },
      { fonte: "Comparação", fato: "Mesmo trecho e carga: os outros 4 veículos da linha seguem em 84–88 °C" },
      { fonte: "Plausibilidade", fato: "Óleo e RPM normais — descarta leitura de sensor estourada" },
    ],
    acao: "Recolher para inspeção do arrefecimento antes da viagem de amanhã às 05:00.",
  },
  {
    id: "c3",
    prioridade: "atencao",
    veiculo: "Linha 42",
    ha: "há 7 min",
    titulo: "No ritmo atual, a entrega estoura a janela em ~25 min",
    resumo:
      "A viagem saiu 18 min atrasada e o trânsito no anel está 22% acima do normal. Mantido o ritmo, a chegada fica às 17:55 — a janela do cliente fecha às 17:30.",
    evidencias: [
      { fonte: "Viagem", fato: "Saída 06:48 (programado 06:30); 62% do percurso rodado" },
      { fonte: "Ritmo", fato: "Média do trecho 12% abaixo do planejado nas últimas 2 h" },
    ],
    acao: "Avisar o cliente da nova previsão ou transferir a última coleta para o RTX-9D02.",
  },
  {
    id: "c4",
    prioridade: "atencao",
    veiculo: "QWD-0F88",
    ha: "há 20 min",
    titulo: "ARLA saltando 90 → 5 → 88% em 3 min: é sensor, não consumo",
    resumo:
      "O nível de ARLA não cai 85 pontos andando a 92 km/h. O padrão de vai-e-vem é o mesmo já visto em outros sensores com defeito; os 6 alarmes de \"ARLA no fim\" deste veículo hoje são falsos.",
    evidencias: [
      { fonte: "Telemetria", fato: "7 saltos de mais de 30 pontos nas últimas 24 h" },
      { fonte: "Regra da frota", fato: "Vai-e-vem ≥ 10 pontos 3×/24 h = dois sinais misturados (sensor)" },
    ],
    acao: "Silenciar alarmes de ARLA deste veículo e abrir OS de troca do sensor.",
  },
  {
    id: "c5",
    prioridade: "atencao",
    veiculo: "2 veículos",
    ha: "há 3 min",
    titulo: "Excesso de velocidade com pista molhada na mesma rodovia",
    resumo:
      "RTX-5H11 e QWD-2A30 excederam a velocidade de chuva no mesmo trecho da BR-000 nos últimos 15 min. Está chovendo na região desde as 13:30 — vale um aviso para todos os 11 veículos na rodovia.",
    evidencias: [
      { fonte: "Alarmes", fato: "2 excessos nível chuva no raio de 30 km, 15 min" },
      { fonte: "Clima", fato: "Chuva na região desde 13:30" },
    ],
    acao: "Mandar alerta de pista molhada aos 11 veículos na BR-000 agora.",
  },
  {
    id: "c6",
    prioridade: "observar",
    veiculo: "FLM-3A07",
    ha: "hoje",
    titulo: "km/l caiu 12% nesta semana em relação à média do próprio veículo",
    resumo:
      "Sem mudança de rota, carga ou motorista. Queda gradual, não um degrau — padrão compatível com início de problema mecânico (filtro, injeção) e não com leitura impossível de sensor.",
    evidencias: [
      { fonte: "Consumo", fato: "2,08 → 1,83 km/l em 7 dias, mesma linha e carga" },
      { fonte: "Conduta", fato: "Faixa verde do motorista estável (não é condução)" },
    ],
    acao: "Incluir na próxima preventiva; acompanhar até sexta.",
  },
  {
    id: "c7",
    prioridade: "observar",
    veiculo: "RTX-8C77",
    ha: "ontem 23h",
    titulo: "Parada de 18 min às 23h em área sem cadastro",
    resumo:
      "Parada com motor ligado fora de posto, garagem ou cliente, em trecho sem histórico de parada da frota. Pode ser descanso — mas o horário e o local fogem do padrão do motorista.",
    evidencias: [
      { fonte: "Paradas", fato: "18 min motor ligado, 23:02–23:20, km 88 da SP-000" },
      { fonte: "Padrão", fato: "Nenhuma parada da frota neste ponto nos últimos 90 dias" },
    ],
    acao: "Perguntar ao motorista no fim da viagem; marcar o ponto para observação.",
  },
];

const RESUMO_TURNO =
  "Turno com 214 alarmes brutos, triados para 7 situações reais. Dois críticos: conduta em descida de serra (RTX-2B41, motorista novo) e arrefecimento do PZK-7C15 — recolher hoje evita quebra na viagem das 05:00. A chuva na BR-000 pede alerta coletivo. Os 6 alarmes de ARLA do QWD-0F88 são sensor com defeito: já estão silenciados na fila, com OS sugerida.";

const PLANTAO = [
  "PZK-7C15 recolhido? Se não, segurar a saída das 05:00 até inspecionar o arrefecimento.",
  "RTX-2B41: contato preventivo feito às 14:20; motorista orientado. Observar a volta (18:30).",
  "QWD-0F88 com sensor de ARLA em OS — ignorar alarmes de nível até a troca.",
  "Linha 42: cliente avisado da nova janela (17:55). Sem pendência.",
];

function BotaoAcao({ icone: Icone, children }: { icone: typeof MapPin; children: string }) {
  return (
    <button
      type="button"
      onClick={() => toast.info("Protótipo de conceito", { description: `No produto, este botão faria: ${children.toLowerCase()}.` })}
      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1.5 text-[13px] font-semibold text-foreground transition-colors hover:bg-secondary"
    >
      <Icone className="h-3.5 w-3.5 text-muted-foreground" />
      {children}
    </button>
  );
}

export function CopilotoCCO() {
  const [selId, setSelId] = useState(FILA[0].id);
  const sel = FILA.find((c) => c.id === selId) ?? FILA[0];

  return (
    <div className="min-h-0 flex-1 overflow-auto bg-canvas p-4">
      <ModuloSemFonte
        titulo="Copiloto IA do CCO"
        motivo="Conceito em avaliação: a triagem, os textos e as sugestões viriam da IA sobre os alarmes, a telemetria e o relevo. O cálculo ainda não existe no backend."
      >
        <div className="mx-auto max-w-[1360px] space-y-3">
          {/* Resumo do turno + números da triagem */}
          <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
            <Card title="Resumo do turno — escrito pelo copiloto" icon={BrainCircuit}>
              <p className="text-[14px] leading-relaxed text-foreground">{RESUMO_TURNO}</p>
            </Card>
            <div className="grid grid-cols-2 gap-3 lg:w-[360px]">
              <StatTile icon={BellRing} label="Alarmes no turno" value="214" foot="fila bruta" />
              <StatTile icon={Filter} label="Depois da triagem" value="7" color="var(--leaf)" foot="−97% de ruído" />
              <StatTile icon={ShieldAlert} label="Críticos agora" value="2" color="var(--coral)" />
              <StatTile icon={Wrench} label="Risco de parada" value="1" color="var(--gold)" foot="PZK-7C15" />
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
            {/* Fila triada */}
            <Card title="Fila triada por prioridade" icon={AlertTriangle} bodyClassName="p-0">
              <div className="divide-y divide-border">
                {FILA.map((c) => {
                  const p = PRIORIDADE[c.prioridade];
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelId(c.id)}
                      className={cn(
                        "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/60",
                        selId === c.id && "bg-brand-sky/10",
                      )}
                    >
                      <Pill tone={p.tom}>{p.rotulo}</Pill>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-[13px] font-bold tabular-nums">{c.veiculo}</span>
                          <span className="text-[12px] text-muted-foreground">{c.ha}</span>
                        </div>
                        <div className="mt-0.5 text-[14px] font-semibold leading-snug text-foreground">{c.titulo}</div>
                        <div className="mt-0.5 truncate text-[13px] text-muted-foreground">{c.acao}</div>
                      </div>
                      <ArrowRight className={cn("mt-1 h-4 w-4 shrink-0", selId === c.id ? "text-brand-blue" : "text-muted-foreground/40")} />
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Detalhe: por que o copiloto priorizou isto */}
            <div className="space-y-3">
              <Card title={`${sel.veiculo} — por que está na fila`} icon={BrainCircuit}>
                <p className="text-[14px] leading-relaxed text-foreground">{sel.resumo}</p>
                <ul className="mt-3 space-y-2">
                  {sel.evidencias.map((e, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-[13px] leading-snug">
                      <span className="mt-0.5 shrink-0 rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {e.fonte}
                      </span>
                      <span className="text-foreground">{e.fato}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 rounded-xl border border-leaf/40 bg-leaf/10 px-4 py-3">
                  <div className="text-[12px] font-bold uppercase tracking-wide text-leaf">Ação sugerida</div>
                  <p className="mt-1 text-[14px] font-semibold leading-snug text-foreground">{sel.acao}</p>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <BotaoAcao icone={CheckCheck}>Tratar agora</BotaoAcao>
                  <BotaoAcao icone={MapPin}>Ver no mapa</BotaoAcao>
                  <BotaoAcao icone={MessageSquareText}>Mensagem ao motorista</BotaoAcao>
                  <BotaoAcao icone={ThumbsDown}>Descartar (ensina o copiloto)</BotaoAcao>
                </div>
              </Card>

              <Card title="Passagem de plantão — rascunho pronto" icon={ClipboardCopy}>
                <ol className="list-decimal space-y-1.5 pl-5 text-[13px] leading-relaxed text-foreground">
                  {PLANTAO.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ol>
                <div className="mt-3">
                  <BotaoAcao icone={ClipboardCopy}>Copiar para o grupo do turno</BotaoAcao>
                </div>
                <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground">
                  O copiloto lê os alarmes, a telemetria, o relevo e o histórico — e escreve o que o operador
                  faria à mão. Toda ação fica registrada; nada é executado sem gente apertar o botão.
                </p>
              </Card>
            </div>
          </div>
        </div>
      </ModuloSemFonte>
    </div>
  );
}
