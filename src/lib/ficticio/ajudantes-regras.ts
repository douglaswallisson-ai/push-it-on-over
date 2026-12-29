/**
 * Regras da presença do ajudante (PROTÓTIPO) — função pura, para portar ao
 * backend. Recebe o que o equipamento manda no dia (sinais do botton e fotos) e
 * devolve marcações, fotos a guardar e alertas.
 *
 * Princípio: o botton diz QUANDO, a foto diz QUEM. Botton sem o ajudante na
 * foto nunca vira hora confirmada — é o caso do motorista que carrega o botton
 * do ajudante.
 */
import type { AlertaAjudante, Apuracao, Foto, FotoGuardada, MotivoFoto, Ponto, RegraAjudante, SituacaoAjudante } from "@/lib/ajudantes-api";

export type Sinal = { min: number; lat: number; lng: number };
export type EntradaDia = { ponto: Ponto; previsto: number; sinais: Sinal[]; fotos: Foto[] };

export const REGRA: RegraAjudante = {
  ausencia_min: 30,
  almoco_min: 60,
  almoco_apos_min: 360,
  tolerancia_min: 15,
  raio_embarque_m: 300,
  foto_programada_min: 60,
};

export const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const duracao = (min: number) => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
const distanciaTexto = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(m)} m`);

export function distanciaM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

type Bloco = { de: number; ate: number };
const somar = (bs: Bloco[]) => bs.reduce((s, b) => s + b.ate - b.de, 0);

/** Junta sinais em períodos; ausência maior que o limite abre outro período. */
function emBlocos(sinais: Sinal[], ausencia: number): Bloco[] {
  const blocos: Bloco[] = [];
  for (const { min } of sinais) {
    const u = blocos[blocos.length - 1];
    if (u && min - u.ate <= ausencia) u.ate = min;
    else blocos.push({ de: min, ate: min });
  }
  return blocos;
}

/**
 * Trechos em que fotos seguidas mostram o ajudante. Uma foto indefinida não
 * confirma nem derruba; banco vazio ou outra pessoa encerra o trecho.
 */
function trechosConfirmados(fotos: Foto[], blocos: Bloco[]): Bloco[] {
  const trechos: Bloco[] = [];
  for (const b of blocos) {
    let atual: Bloco | null = null;
    for (const f of fotos) {
      if (f.min < b.de || f.min > b.ate || f.ocupante === "indefinido") continue;
      if (f.ocupante !== "ajudante") atual = null;
      else if (atual) atual.ate = f.min;
      else trechos.push((atual = { de: f.min, ate: f.min }));
    }
  }
  return trechos;
}

export function apurarDia(e: EntradaDia, r: RegraAjudante = REGRA): Apuracao {
  const sinais = [...e.sinais].sort((a, b) => a.min - b.min);
  const fotos = [...e.fotos].sort((a, b) => a.min - b.min);
  const doBotton = fotos.filter((f) => f.origem === "botton");
  const blocos = emBlocos(sinais, r.ausencia_min);
  const alertas: AlertaAjudante[] = [];
  const alerta = (codigo: AlertaAjudante["codigo"], gravidade: AlertaAjudante["gravidade"], titulo: string, detalhe: string) =>
    alertas.push({ codigo, gravidade, titulo, detalhe });

  const guardadas = new Map<Foto, MotivoFoto[]>();
  const guardar = (f: Foto | undefined, motivo: MotivoFoto) => {
    if (f) guardadas.set(f, [...(guardadas.get(f) ?? []), motivo]);
  };
  const fechar = (a: Omit<Apuracao, "fotos" | "fotos_tiradas" | "alertas" | "blocos">): Apuracao => ({
    ...a,
    blocos,
    fotos: [...guardadas].map(([f, motivos]): FotoGuardada => ({ ...f, motivos })).sort((x, y) => x.min - y.min),
    fotos_tiradas: fotos.length,
    alertas: alertas.sort((x, y) => Number(y.gravidade === "grave") - Number(x.gravidade === "grave")),
  });

  /* ---------- sem botton no dia: valem só as fotos programadas ---------- */
  if (!blocos.length) {
    const vistas = fotos.filter((f) => f.ocupante === "ajudante");
    if (!vistas.length) {
      const semVisao = fotos.length === 0 || fotos.every((f) => f.ocupante === "indefinido");
      guardar(fotos[0], "entrada");
      if (fotos.length > 1) guardar(fotos[fotos.length - 1], "saida");
      if (semVisao) alerta("camera_obstruida", "atencao", "Sem botton e sem foto que sirva", "Não dá para afirmar presença nem falta. Confira com o motorista e a câmera.");
      else alerta("falta", "grave", "Ajudante não embarcou", `O botton não apareceu e nenhuma das ${fotos.length} fotos do dia mostra o ajudante.`);
      return fechar({ situacao: semVisao ? "sem_prova" : "falta", base: null, entrada: null, almoco: null, saida: null, confirmados: [], minutos_botton: 0, minutos_confirmados: 0, distancia_embarque_m: null });
    }
    const a = vistas[0];
    const z = vistas[vistas.length - 1];
    guardar(a, "entrada");
    if (z !== a) guardar(z, "saida");
    alerta("botton_esquecido", "atencao", "Botton esquecido", `O ajudante aparece em ${vistas.length} fotos, mas o botton não foi lido. Horário aproximado: a câmera fotografa a cada ${r.foto_programada_min} min, e o almoço precisa ser informado.`);
    // Fotos espaçadas não provam o que houve entre elas: as horas ficam para o DP confirmar.
    return fechar({ situacao: "botton_esquecido", base: "fotos", entrada: a.min, almoco: null, saida: z.min, confirmados: [], minutos_botton: 0, minutos_confirmados: 0, distancia_embarque_m: null });
  }

  /* ---------------------------- com botton ------------------------------ */
  const entrada = blocos[0].de;
  const saida = blocos[blocos.length - 1].ate;
  // O almoço é a maior ausência do dia.
  let almoco: Bloco | null = null;
  for (let i = 1; i < blocos.length; i += 1) {
    const vao = { de: blocos[i - 1].ate, ate: blocos[i].de };
    if (!almoco || vao.ate - vao.de > almoco.ate - almoco.de) almoco = vao;
  }

  const primeiraEm = (min: number) => doBotton.find((f) => f.min >= min);
  const ultimaAte = (min: number) => [...doBotton].reverse().find((f) => f.min <= min);
  guardar(primeiraEm(entrada), "entrada");
  if (almoco) {
    guardar(ultimaAte(almoco.de), "saida_almoco");
    guardar(primeiraEm(almoco.ate), "volta_almoco");
  }
  guardar(ultimaAte(saida), "saida");

  const confirmados = trechosConfirmados(doBotton, blocos);
  const minutos_botton = somar(blocos);
  const minutos_confirmados = somar(confirmados);
  const semProva = minutos_botton - minutos_confirmados;
  const vistas = doBotton.filter((f) => f.ocupante === "ajudante");
  const divergentes = doBotton.filter((f) => f.ocupante === "vazio" || f.ocupante === "outra_pessoa");
  const estranho = divergentes.find((f) => f.ocupante === "outra_pessoa");

  let situacao: SituacaoAjudante;
  if (!vistas.length && !divergentes.length) situacao = "sem_prova";
  else if (!vistas.length) situacao = estranho ? "outra_pessoa" : "botton_sem_ajudante";
  else situacao = divergentes.length && semProva > r.tolerancia_min ? "parcial" : "confirmado";

  if (situacao === "sem_prova") {
    alerta("camera_obstruida", "atencao", "Câmera sem visão do banco", "O botton foi lido, mas nenhuma foto permite ver quem estava no banco do ajudante.");
  }
  if (situacao === "botton_sem_ajudante") {
    alerta("botton_sem_ajudante", "grave", "Botton no veículo sem o ajudante", `O botton ficou ligado por ${duracao(minutos_botton)}, e o banco do ajudante está vazio nas ${divergentes.length} fotos que servem.`);
  }
  if (situacao === "outra_pessoa") {
    guardar(estranho, "divergencia");
    alerta("outra_pessoa", "grave", "Outra pessoa no lugar do ajudante", "Há alguém no banco, mas não é o ajudante cadastrado para este botton.");
  }
  if (situacao === "parcial") {
    guardar(divergentes[0], "divergencia");
    guardar(vistas[0], "primeira_confirmacao");
    guardar(vistas[vistas.length - 1], "ultima_confirmacao");
    alerta("presenca_parcial", "grave", "Botton ligado sem o ajudante em parte do dia", `As fotos confirmam o ajudante das ${hhmm(vistas[0].min)} às ${hhmm(vistas[vistas.length - 1].min)}, mas o botton marcou das ${hhmm(entrada)} às ${hhmm(saida)}: ${duracao(semProva)} sem prova.`);
  }

  // Onde o botton ligou × onde o ajudante apareceu na foto pela primeira vez.
  const distBotton = distanciaM(sinais[0], e.ponto);
  const distancia_embarque_m = vistas.length ? Math.round(distanciaM(vistas[0], e.ponto)) : null;
  if (distBotton > r.raio_embarque_m && situacao !== "confirmado") {
    alerta("botton_longe", "grave", "Botton ligou longe do ponto combinado", `Primeiro sinal às ${hhmm(entrada)}, a ${distanciaTexto(distBotton)} de ${e.ponto.nome}. Indica que o botton já estava com o motorista.`);
  }
  if (distancia_embarque_m != null && distancia_embarque_m > r.raio_embarque_m) {
    alerta("embarque_fora", "atencao", "Embarque fora do ponto combinado", `O ajudante aparece pela primeira vez às ${hhmm(vistas[0].min)}, a ${distanciaTexto(distancia_embarque_m)} de ${e.ponto.nome}.`);
  }
  if (vistas.length && vistas[0].min - e.previsto > r.tolerancia_min) {
    alerta("atraso", "atencao", "Embarque atrasado", `Previsto ${hhmm(e.previsto)}, ajudante visto às ${hhmm(vistas[0].min)}.`);
  }
  // Intervalo só faz sentido para quem comprovadamente trabalhou.
  if (minutos_confirmados > 0) {
    if (!almoco && minutos_botton > r.almoco_apos_min) {
      alerta("sem_almoco", "atencao", "Sem intervalo de almoço", `Nenhuma ausência do botton maior que ${r.ausencia_min} min em ${duracao(minutos_botton)}.`);
    } else if (almoco && minutos_botton > r.almoco_apos_min && almoco.ate - almoco.de < r.almoco_min) {
      alerta("almoco_curto", "atencao", "Almoço curto", `Intervalo de ${almoco.ate - almoco.de} min; o mínimo é ${r.almoco_min} min.`);
    }
  }
  return fechar({ situacao, base: "botton", entrada, almoco, saida, confirmados, minutos_botton, minutos_confirmados, distancia_embarque_m });
}
