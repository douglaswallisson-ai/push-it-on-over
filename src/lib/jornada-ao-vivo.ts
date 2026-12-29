import { queryOptions } from "@tanstack/react-query";
import { exemploCecoti, temAjudantes, type Ocupante } from "@/lib/ajudantes-api";
import { api } from "@/lib/api";
import { respostaFicticia } from "@/lib/ficticio";

/**
 * Alertas de jornada ao vivo (PROTÓTIPO): avisa antes de o limite estourar.
 * Contrato proposto para o backend (`/jornada/ao-vivo`) e regras puras, para
 * portar. Hoje quem responde é `lib/ficticio/jornada-ao-vivo.ts`. Horários em ISO.
 */

export type MotoristaAoVivo = {
  driver_id: number;
  nome: string;
  veiculo: string;
  inicio: string;
  /** Começo da direção sem parar; null = parado agora. */
  dirigindo_desde: string | null;
  parado_desde: string | null;
  refeicao_min: number;
};
export type AjudanteAoVivo = {
  ajudante_id: number;
  nome: string;
  motorista: string;
  veiculo: string;
  previsto: string;
  botton_desde: string | null;
  foto: { em: string; ocupante: Ocupante } | null;
};
export type JornadaAoVivo = {
  regra: { jornada_h: number; extra_max_h: number; direcao_continua_min: number; refeicao_min: number };
  motoristas: MotoristaAoVivo[];
  ajudantes: AjudanteAoVivo[];
};

export type NivelAoVivo = "passou" | "perto" | "ok";
export type AlertaAoVivo = { nivel: NivelAoVivo; titulo: string; acao: string; /** Minutos até o limite; negativo = passou. */ resta: number };

/** Avisa com esta antecedência. */
export const AVISO_MIN = 30;
/** Sem intervalo de refeição, ninguém trabalha mais que isto (CLT art. 71). */
const REFEICAO_ATE_MIN = 360;
/** Botton sem o ajudante no banco por mais que isto vira alerta. */
const TOLERANCIA_AJUDANTE_MIN = 15;

const min = (iso: string, agora: number) => Math.floor((agora - Date.parse(iso)) / 60_000);
const horaDaqui = (agora: number, m: number) => new Date(agora + m * 60_000).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m} min`);
const ordem: Record<NivelAoVivo, number> = { passou: 0, perto: 1, ok: 2 };
export const maisUrgente = (a: AlertaAoVivo, b: AlertaAoVivo) => ordem[a.nivel] - ordem[b.nivel] || a.resta - b.resta;

export function situacaoMotorista(m: MotoristaAoVivo, r: JornadaAoVivo["regra"], agora: number) {
  const jornada = Math.max(0, min(m.inicio, agora) - m.refeicao_min);
  const direcao = m.dirigindo_desde ? min(m.dirigindo_desde, agora) : 0;
  const parado = m.parado_desde ? min(m.parado_desde, agora) : 0;
  const alertas: AlertaAoVivo[] = [];
  const limite = (resta: number, passou: string, perto: string, acao: (hora: string) => string, agir: string) => {
    if (resta < 0) alertas.push({ nivel: "passou", titulo: passou, acao: agir, resta });
    else if (resta <= AVISO_MIN) alertas.push({ nivel: "perto", titulo: perto, acao: acao(horaDaqui(agora, resta)), resta });
  };
  if (m.dirigindo_desde) {
    const resta = r.direcao_continua_min - direcao;
    limite(resta, `Dirigindo há ${dur(direcao)} sem parar`, `Faltam ${resta} min para o limite de direção`, (h) => `Parar para descanso até ${h}`, "Parar agora no primeiro local seguro");
  }
  // Parado sem refeição registrada: pode estar almoçando agora, então não cobra.
  if (m.refeicao_min < r.refeicao_min && !m.parado_desde) {
    const resta = REFEICAO_ATE_MIN - jornada;
    limite(resta, `${dur(jornada)} de jornada sem refeição`, `Faltam ${resta} min para a refeição obrigatória`, (h) => `Parar para refeição até ${h}`, "Parar para refeição agora");
  }
  const maximo = (r.jornada_h + r.extra_max_h) * 60;
  limite(maximo - jornada, `Jornada de ${dur(jornada)}, acima do máximo`, `Faltam ${maximo - jornada} min para o fim da jornada`, (h) => `Encerrar até ${h}`, "Encerrar a jornada e trocar o motorista");
  alertas.sort(maisUrgente);
  return { jornada, direcao, parado, extra: Math.max(0, jornada - r.jornada_h * 60), alertas };
}

export function situacaoAjudante(a: AjudanteAoVivo, agora: number) {
  const botton = a.botton_desde ? min(a.botton_desde, agora) : null;
  const alertas: AlertaAoVivo[] = [];
  const ausente = a.foto?.ocupante === "vazio";
  if (botton != null && ausente && botton > TOLERANCIA_AJUDANTE_MIN) {
    alertas.push({ nivel: "passou", titulo: `Botton ligado há ${dur(botton)} e banco vazio`, acao: "Ligar para o motorista: o ajudante embarcou?", resta: TOLERANCIA_AJUDANTE_MIN - botton });
  } else if (botton != null && a.foto?.ocupante === "outra_pessoa") {
    alertas.push({ nivel: "passou", titulo: "Outra pessoa no lugar do ajudante", acao: "Conferir a foto e ligar para o motorista", resta: -botton });
  } else if (botton == null) {
    const atraso = min(a.previsto, agora);
    if (atraso > TOLERANCIA_AJUDANTE_MIN) alertas.push({ nivel: "perto", titulo: `Não embarcou: previsto há ${dur(atraso)}`, acao: "Confirmar se faltou ou se esqueceu o botton", resta: 0 });
  }
  return { botton, alertas };
}

export const aoVivoQuery = (g: string) =>
  queryOptions({
    queryKey: ["jornada", "ao-vivo", g],
    queryFn: () => {
      const caminho = `/api/v1/jornada/ao-vivo?group_id=${g}`;
      return exemploCecoti() ? respostaFicticia<JornadaAoVivo>("GET", `${caminho}&neutro=1`) : api.get<JornadaAoVivo>(caminho);
    },
    enabled: temAjudantes(),
    refetchInterval: 60_000,
  });
