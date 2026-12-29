import type { DiaAjudante, EspelhoAjudante } from "@/lib/ajudantes-api";
import type { Espelho } from "@/lib/jornada-api";

/**
 * Fechamento do mês (PROTÓTIPO): extras, banco de horas, DSR e diárias a partir
 * do espelho de ponto. Funções puras, para portar ao backend.
 *
 * Só horas: valor em dinheiro depende do salário, que é da folha. Exceção: a
 * diária, que tem valor fixo. Regras, a confirmar com o jurídico e com a
 * convenção de cada cliente:
 * - 8 h por dia; acima disso, extra de 50% (CF art. 7º, XVI);
 * - domingo e feriado trabalhado: horas em 100% (Lei 605/1949; Súmula 146 TST);
 * - reflexo no DSR = extras de 50% ÷ dias úteis × domingos e feriados (Súmula 172 TST);
 * - falta sem justificativa perde o descanso da semana (Lei 605/1949, art. 6º).
 * SUPOSIÇÃO: não olha o limite de 44 h na semana nem escalas como 12x36, e só
 * conhece os feriados nacionais.
 */

export type ParametrosFechamento = { extras: "pagar" | "banco"; diaria: number; diaria_min_h: number };
export const PARAMETROS_PADRAO: ParametrosFechamento = { extras: "pagar", diaria: 45, diaria_min_h: 6 };

const DIA_MIN = 480;

export type DiaFicha = {
  dia: string;
  entrada: string;
  saida: string;
  trabalhado: number;
  extra50: number;
  extra100: number;
  /** Quanto faltou para as 8 h. */
  menos: number;
  noturno: number;
  situacao: "trabalhado" | "falta" | "abonado";
  obs: string;
};
export type PendenciaFicha = { dia: string; motivo: string; ajudante?: DiaAjudante };
export type Ficha = { nome: string; matricula: string; dias: DiaFicha[]; pendencias: PendenciaFicha[] };

const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const semanaDe = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();

/** Domingo de Páscoa (Meeus), para achar a Sexta-feira Santa. */
function pascoa(ano: number): Date {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(Date.UTC(ano, Math.floor(n / 31) - 1, (n % 31) + 1, 12));
}

export function feriadoNacional(dia: string): boolean {
  if (["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"].includes(dia.slice(5))) return true;
  const santa = pascoa(Number(dia.slice(0, 4)));
  santa.setUTCDate(santa.getUTCDate() - 2);
  return santa.toISOString().slice(0, 10) === dia;
}
const descanso = (dia: string) => semanaDe(dia) === 0 || feriadoNacional(dia);

function trabalhou(dia: string, min: number, entrada: string, saida: string, noturno = 0, obs = ""): DiaFicha {
  const especial = descanso(dia);
  return {
    dia, entrada, saida, trabalhado: min, noturno, situacao: "trabalhado",
    extra50: especial ? 0 : Math.max(0, min - DIA_MIN),
    extra100: especial ? min : 0,
    menos: especial ? 0 : Math.max(0, DIA_MIN - min),
    obs: [especial && (feriadoNacional(dia) ? "Feriado" : "Domingo"), obs].filter(Boolean).join(" · "),
  };
}
const ausente = (dia: string, situacao: "falta" | "abonado", obs: string): DiaFicha => ({ dia, entrada: "", saida: "", trabalhado: 0, extra50: 0, extra100: 0, menos: 0, noturno: 0, situacao, obs });

export function fichaMotorista(e: Espelho, nome: string, matricula: string | null): Ficha {
  const f: Ficha = { nome, matricula: matricula ?? "", dias: [], pendencias: [] };
  for (const { dia, jornada: j, escala, justificativa } of e.dias) {
    if (j?.a_conferir) f.pendencias.push({ dia, motivo: "Jornada acima de 16 h: confira a identificação" });
    else if (j) f.dias.push(trabalhou(dia, Math.round(j.jornada_h * 60), j.inicio.slice(11, 16), j.fim.slice(11, 16), Math.round(j.noturno_h * 60)));
    else if (escala?.situacao === "falta" && !justificativa?.folga) f.dias.push(ausente(dia, justificativa ? "abonado" : "falta", justificativa?.motivo ?? "Falta"));
  }
  return f;
}

/** `minutosValidos`: horas confirmadas por foto, ou o que o DP decidiu. */
export function fichaAjudante(e: EspelhoAjudante, decidido: (r: DiaAjudante) => boolean, minutosValidos: (r: DiaAjudante) => number): Ficha {
  const f: Ficha = { nome: e.nome, matricula: e.matricula, dias: [], pendencias: [] };
  for (const { dia, registro: r } of e.dias) {
    if (!r) continue;
    const a = r.apuracao;
    if (a.alertas.length && !decidido(r)) f.pendencias.push({ dia, motivo: a.alertas[0].titulo, ajudante: r });
    else if (!minutosValidos(r) || a.entrada == null || a.saida == null) f.dias.push(ausente(dia, "falta", "Falta confirmada pelo DP"));
    else f.dias.push(trabalhou(dia, minutosValidos(r), hhmm(a.entrada), hhmm(a.saida), 0, a.alertas.length ? "Aceito pelo DP" : ""));
  }
  return f;
}

/** `diasPeriodo`: todos os dias do período, para contar úteis e descansos. */
export function totalizar(f: Ficha, diasPeriodo: string[], p: ParametrosFechamento) {
  const soma = (k: "trabalhado" | "extra50" | "extra100" | "menos" | "noturno") => f.dias.reduce((s, d) => s + d[k], 0);
  const trabalhados = f.dias.filter((d) => d.situacao === "trabalhado");
  const faltas = f.dias.filter((d) => d.situacao === "falta");
  const descansos = diasPeriodo.filter(descanso).length;
  const uteis = diasPeriodo.length - descansos;
  const extra50 = soma("extra50");
  const diarias = trabalhados.filter((d) => d.trabalhado >= p.diaria_min_h * 60).length;
  // Segunda-feira da semana: uma falta ou cinco na mesma semana perdem um descanso só.
  const semana = (dia: string) => Date.parse(`${dia}T12:00:00Z`) / 86_400_000 - ((semanaDe(dia) + 6) % 7);
  return {
    dias: trabalhados.length,
    trabalhado: soma("trabalhado"),
    noturno: soma("noturno"),
    extra50,
    extra100: soma("extra100"),
    menos: soma("menos"),
    /** Reflexo só existe quando a extra é paga; no banco ela vira folga. */
    dsr: p.extras === "pagar" && uteis ? Math.round((extra50 / uteis) * descansos) : 0,
    banco: p.extras === "banco" ? extra50 - soma("menos") : 0,
    faltas: faltas.length,
    abonados: f.dias.length - trabalhados.length - faltas.length,
    dsr_perdidos: new Set(faltas.map((d) => semana(d.dia))).size,
    diarias,
    diarias_valor: diarias * p.diaria,
  };
}
export type TotaisFicha = ReturnType<typeof totalizar>;

/* ------------------------------------------------------------ assinatura */

export type Assinatura = {
  situacao: "enviado" | "assinado" | "contestado";
  /** O espelho exatamente como estava; se mudar, a assinatura não vale mais. */
  conteudo: string;
  em: string;
  codigo?: string;
  desenho?: string;
  contestacao?: string;
};

/** Texto do que o empregado confere e assina. Muda se qualquer dia mudar. */
export const conteudoEspelho = (f: Ficha, periodo: string) =>
  [periodo, f.nome, f.matricula, ...f.dias.map((d) => [d.dia, d.situacao, d.entrada, d.saida, d.trabalhado, d.extra50, d.extra100, d.menos].join(","))].join("\n");

export type SituacaoFicha = "pendente" | "pronto" | "enviado" | "assinado" | "contestado" | "mudou";
export function situacaoFicha(f: Ficha, periodo: string, a?: Assinatura): SituacaoFicha {
  if (a && a.conteudo !== conteudoEspelho(f, periodo)) return "mudou";
  if (f.pendencias.length) return "pendente";
  return a?.situacao ?? "pronto";
}

/** Impressão digital do que foi assinado (SHA-256), para provar que nada mudou. */
export async function codigoDe(texto: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
