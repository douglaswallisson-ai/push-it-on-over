import type { DiaAjudante, EspelhoAjudante } from "@/lib/ajudantes-api";
import type { Espelho, Jornada } from "@/lib/jornada-api";

/**
 * Arquivo de marcações para o Ponto Eletrônico do Protheus (PROTÓTIPO).
 * Funções puras, para portar ao backend.
 *
 * NÃO é AFD: o AFD da Portaria 671 só pode sair de um registrador de ponto
 * (REP). Aqui é texto de posição fixa, lido por um relógio cadastrado no
 * Protheus com leiaute personalizado. Vão só as batidas; quem calcula horas é o
 * Protheus. Dia que ainda precisa de conferência fica de fora.
 */

export type LeiauteProtheus = { relogio: string; tamanhoMatricula: number };
export const LEIAUTE_PADRAO: LeiauteProtheus = { relogio: "001", tamanhoMatricula: 6 };

/** Refeição mínima: pausa menor não é tratada como almoço. */
const REFEICAO_MIN = 60;
/** Jornada até aqui não exige refeição de 1 hora. */
const SEM_REFEICAO_ATE_MIN = 360;

/** `dia` ISO e minutos desde a meia-noite dele (acima de 1440 = dia seguinte). */
type Batida = { dia: string; min: number };
export type DiaFora = { dia: string; motivo: string; ajudante?: DiaAjudante };
export type PessoaMarcacoes = { nome: string; matricula: string | null; batidas: Batida[][]; fora: DiaFora[] };

export function deAjudante(e: EspelhoAjudante, decisao: (r: DiaAjudante) => { aceita: boolean } | undefined): PessoaMarcacoes {
  const p: PessoaMarcacoes = { nome: e.nome, matricula: e.matricula, batidas: [], fora: [] };
  for (const { dia, registro: r } of e.dias) {
    if (!r) continue;
    const a = r.apuracao;
    const d = decisao(r);
    const fora = (motivo: string) => p.fora.push({ dia, motivo, ajudante: r });
    if (a.alertas.length && !d) fora(`Falta a decisão do DP: ${a.alertas[0].titulo.toLowerCase()}`);
    else if (d && !d.aceita) fora("Recusado pelo DP");
    else if (a.entrada == null || a.saida == null) fora("Sem horário de entrada e saída");
    else if (a.base === "fotos" && a.saida - a.entrada > SEM_REFEICAO_ATE_MIN) fora("Botton esquecido: falta a hora do almoço, lance direto no Protheus");
    else p.batidas.push([a.entrada, ...(a.almoco ? [a.almoco.de, a.almoco.ate] : []), a.saida].map((min) => ({ dia, min })));
  }
  return p;
}

const minutosDe = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

function batidasMotorista(j: Jornada): Batida[] | null {
  const dia = j.inicio.slice(0, 10);
  const inicio = minutosDe(j.inicio.slice(11));
  const fim = minutosDe(j.fim.slice(11)) + Math.round((Date.parse(j.fim.slice(0, 10)) - Date.parse(dia)) / 60_000);
  // A pausa vem só com a hora; antes da entrada = já passou da meia-noite.
  const naJornada = (h: string) => (minutosDe(h) < inicio ? minutosDe(h) + 1440 : minutosDe(h));
  const maior = j.pausas.reduce<Jornada["pausas"][number] | null>((m, x) => (!m || x.min > m.min ? x : m), null);
  if (maior && maior.min >= REFEICAO_MIN) return [inicio, naJornada(maior.de), naJornada(maior.ate), fim].map((min) => ({ dia, min }));
  return fim - inicio > SEM_REFEICAO_ATE_MIN ? null : [inicio, fim].map((min) => ({ dia, min }));
}

export function deMotorista(e: Espelho, nome: string, matricula: string | null): PessoaMarcacoes {
  const p: PessoaMarcacoes = { nome, matricula, batidas: [], fora: [] };
  for (const { dia, jornada: j } of e.dias) {
    if (!j) continue;
    if (j.a_conferir) {
      p.fora.push({ dia, motivo: "Jornada acima de 16 h: confira a identificação" });
      continue;
    }
    const b = batidasMotorista(j);
    if (b) p.batidas.push(b);
    else p.fora.push({ dia, motivo: "Sem pausa de 1 hora para a refeição: confira o almoço" });
  }
  return p;
}

/** Campos na ordem do arquivo, com a posição que se informa no Protheus. */
export function campos(l: LeiauteProtheus) {
  let pos = 1;
  return ([["Matrícula ou crachá", l.tamanhoMatricula], ["Relógio", 3], ["Dia", 2], ["Mês", 2], ["Ano", 4], ["Hora", 2], ["Minuto", 2]] as [string, number][]).map(([nome, tamanho]) => {
    const de = pos;
    pos += tamanho;
    return { nome, de, ate: pos - 1 };
  });
}

/** Por que a matrícula não serve; null = serve. Nunca corta nem adivinha. */
export function problemaMatricula(m: string | null, l: LeiauteProtheus): string | null {
  const s = (m ?? "").trim();
  if (!s) return "sem matrícula no cadastro";
  if (!/^\d+$/.test(s)) return `matrícula "${s}" tem letra ou símbolo`;
  return s.length > l.tamanhoMatricula ? `matrícula ${s} é maior que ${l.tamanhoMatricula} posições` : null;
}

export function gerarArquivo(pessoas: PessoaMarcacoes[], l: LeiauteProtheus) {
  const linhas: string[] = [];
  let dias = 0;
  for (const p of pessoas) {
    if (problemaMatricula(p.matricula, l)) continue;
    const quem = p.matricula!.trim().padStart(l.tamanhoMatricula, "0") + l.relogio.padStart(3, "0");
    dias += p.batidas.length;
    for (const { dia, min } of p.batidas.flat()) {
      // Conta em UTC para o horário de verão não mexer na batida.
      const [data, hora] = new Date(Date.parse(`${dia}T00:00:00Z`) + min * 60_000).toISOString().split("T");
      const [ano, mes, d] = data.split("-");
      linhas.push(quem + d + mes + ano + hora.slice(0, 2) + hora.slice(3, 5));
    }
  }
  return { linhas, dias, texto: linhas.map((x) => `${x}\r\n`).join("") };
}
