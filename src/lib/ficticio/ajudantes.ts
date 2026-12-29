/**
 * Cliente fictício — presença do ajudante. Simula o que o equipamento mandaria
 * (sinal do botton e foto a cada 5 min, foto programada de hora em hora) e
 * passa pelas regras de verdade em `ajudantes-regras.ts`. Com `neutro=1` (CECOTI),
 * motorista, veículo e ponto também são genéricos: exemplo de fraude nunca cita
 * gente ou veículo real.
 */
import type { DiaAjudante, DuplaDivergente, Foto, Ocupante, Ponto } from "@/lib/ajudantes-api";
import { feriadoNacional } from "@/lib/fechamento";
import { apurarDia, REGRA, type Sinal } from "./ajudantes-regras";
import { diasAtras, diasEntre, FROTA_F, rota } from "./base";

type Cenario =
  | "normal"
  | "botton_com_motorista"
  | "embarcou_depois"
  | "saiu_antes"
  | "outra_pessoa"
  | "esqueceu"
  | "fora_do_ponto"
  | "camera_tapada"
  | "sem_almoco"
  | "almoco_curto"
  | "falta";

const GARAGEM: Ponto = { nome: "Garagem Matriz", lat: -19.8889, lng: -44.0535 };
const ELDORADO: Ponto = { nome: "Estação Eldorado", lat: -19.9386, lng: -44.0289 };
const PRACA: Ponto = { nome: "Praça da Glória", lat: -19.9317, lng: -44.0536 };
const PADARIA: Ponto = { nome: "Av. João César de Oliveira", lat: -19.9246, lng: -44.0402 };
const ENTREGAS: Ponto[] = [
  { nome: "Barreiro", lat: -19.9752, lng: -44.0239 },
  { nome: "Centro de Betim", lat: -19.9678, lng: -44.1983 },
  { nome: "Savassi", lat: -19.9386, lng: -43.9336 },
];

/** `recente` é o caso do último dia útil; `repete` volta a cada `cada` dias úteis. */
const AJUDANTES: { id: number; nome: string; matricula: string; ponto: Ponto; recente: Cenario; repete: Cenario; cada: number }[] = [
  { id: 801, nome: "Ajudante 1", matricula: "4101", ponto: ELDORADO, recente: "normal", repete: "almoco_curto", cada: 9 },
  { id: 802, nome: "Ajudante 2", matricula: "4102", ponto: PRACA, recente: "botton_com_motorista", repete: "botton_com_motorista", cada: 4 },
  { id: 803, nome: "Ajudante 3", matricula: "4103", ponto: ELDORADO, recente: "esqueceu", repete: "esqueceu", cada: 11 },
  { id: 804, nome: "Ajudante 4", matricula: "4104", ponto: PADARIA, recente: "fora_do_ponto", repete: "sem_almoco", cada: 8 },
  { id: 805, nome: "Ajudante 5", matricula: "4105", ponto: PRACA, recente: "falta", repete: "normal", cada: 7 },
  { id: 806, nome: "Ajudante 6", matricula: "4106", ponto: ELDORADO, recente: "embarcou_depois", repete: "saiu_antes", cada: 5 },
  { id: 807, nome: "Ajudante 7", matricula: "4107", ponto: PADARIA, recente: "outra_pessoa", repete: "normal", cada: 6 },
  { id: 808, nome: "Ajudante 8", matricula: "4108", ponto: PRACA, recente: "camera_tapada", repete: "camera_tapada", cada: 13 },
];
type Ajudante = (typeof AJUDANTES)[number];

const PREVISTO = 6 * 60 + 20;
const fimDeSemana = (dia: string) => [0, 6].includes(new Date(`${dia}T12:00:00`).getDay());

/** Dias úteis entre `dia` e ontem: 0 = último dia útil. */
const uteisAtras = (dia: string) => diasEntre(dia, diasAtras(1), 400).filter((d) => !fimDeSemana(d)).length - 1;

function simular(a: Ajudante, i: number, n: number): { sinais: Sinal[]; fotos: Foto[] } {
  const c: Cenario = n === 0 ? a.recente : n % a.cada === 0 ? a.repete : "normal";
  const varia = (n * 5 + i * 3) % 10;
  const inicio = PREVISTO - 35; // caminhão sai da garagem
  const embarque = c === "embarcou_depois" ? 8 * 60 + 40 : PREVISTO + varia;
  const almocoDe = 11 * 60 + 50 + varia;
  const almocoAte = almocoDe + (c === "sem_almoco" ? 0 : c === "almoco_curto" ? 40 : 65);
  const fim = 15 * 60 + 45 + varia;
  const desceu = c === "saiu_antes" ? 14 * 60 : fim;
  const local = c === "fora_do_ponto" ? GARAGEM : a.ponto;
  const entrega = ENTREGAS[i % ENTREGAS.length];

  const rotaDoDia: [number, Ponto][] = [
    [inicio, GARAGEM],
    [PREVISTO + varia - 5, local],
    [PREVISTO + varia + 5, local],
    [8 * 60 + 30, entrega],
    [almocoDe, entrega],
    [almocoAte, entrega],
    [fim, a.ponto],
  ];
  const posicao = (t: number) => {
    const k = Math.max(1, rotaDoDia.findIndex(([m]) => m >= t));
    const [t0, p0] = rotaDoDia[k - 1];
    const [t1, p1] = rotaDoDia[k];
    const f = t1 === t0 ? 0 : Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    return { lat: p0.lat + (p1.lat - p0.lat) * f, lng: p0.lng + (p1.lng - p0.lng) * f };
  };

  const noAlmoco = (t: number) => t > almocoDe && t < almocoAte;
  const trouxeAntes = c === "botton_com_motorista" || c === "embarcou_depois";
  const temBotton = (t: number) => c !== "esqueceu" && c !== "falta" && t >= (trouxeAntes ? inicio : embarque) && t <= fim && !noAlmoco(t);
  const naCabine = (t: number): Ocupante => {
    if (c === "camera_tapada") return "indefinido";
    if (c === "botton_com_motorista" || c === "falta" || t < embarque || t > desceu || noAlmoco(t)) return "vazio";
    return c === "outra_pessoa" ? "outra_pessoa" : "ajudante";
  };

  const sinais: Sinal[] = [];
  const fotos: Foto[] = [];
  for (let t = inicio; t <= fim; t += 1) {
    const marco = t === embarque || t === almocoDe || t === almocoAte || t === fim;
    if (temBotton(t) && ((t - inicio) % 5 === 0 || marco)) {
      sinais.push({ min: t, ...posicao(t) });
      fotos.push({ min: t, ...posicao(t), ocupante: naCabine(t), origem: "botton" });
    } else if (t % REGRA.foto_programada_min === 0) {
      fotos.push({ min: t, ...posicao(t), ocupante: naCabine(t), origem: "programada" });
    }
  }
  return { sinais, fotos };
}

const neutro = (q: URLSearchParams) => q.get("neutro") === "1";

function registro(a: Ajudante, dia: string, generico: boolean): DiaAjudante | null {
  if (fimDeSemana(dia) || dia > diasAtras(1)) return null;
  const i = AJUDANTES.indexOf(a);
  if (feriadoNacional(dia) && i !== 0) return null;
  const v = FROTA_F[i];
  const ponto = generico ? { ...a.ponto, nome: `Ponto de embarque ${i + 1}` } : a.ponto;
  return {
    ajudante_id: a.id,
    nome: a.nome,
    matricula: a.matricula,
    dia,
    motorista: generico ? `Motorista ${i + 1}` : v.motorista,
    veiculo: generico ? `Veículo ${i + 1}` : `${v.prefixo} · ${v.placa}`,
    ponto,
    previsto: PREVISTO,
    apuracao: apurarDia({ ponto, previsto: PREVISTO, ...simular(a, i, uteisAtras(dia)) }),
  };
}

rota(/^\/api\/v1\/jornada\/ajudantes$/, () => AJUDANTES.map(({ id, nome, matricula }) => ({ id, nome, matricula })));

rota(/^\/api\/v1\/jornada\/ajudantes\/dia$/, (q) => {
  const dia = q.get("dia") ?? diasAtras(1);
  return { dia, regra: REGRA, linhas: AJUDANTES.flatMap((a) => registro(a, dia, neutro(q)) ?? []) };
});

rota(/^\/api\/v1\/jornada\/ajudantes\/espelho$/, (q) => {
  const a = AJUDANTES.find((x) => String(x.id) === q.get("ajudante_id")) ?? AJUDANTES[0];
  const dias = diasEntre(q.get("inicio") ?? diasAtras(14), q.get("fim") ?? diasAtras(1), 31);
  return { ajudante_id: a.id, nome: a.nome, matricula: a.matricula, regra: REGRA, dias: dias.map((dia) => ({ dia, registro: registro(a, dia, neutro(q)) })) };
});

rota(/^\/api\/v1\/jornada\/ajudantes\/duplas$/, (q) => {
  const dias = diasEntre(diasAtras(30), diasAtras(1));
  return AJUDANTES.map((a, i): DuplaDivergente => {
    const rs = dias.flatMap((d) => registro(a, d, neutro(q)) ?? []);
    const ruins = rs.filter((r) => ["botton_sem_ajudante", "outra_pessoa", "parcial"].includes(r.apuracao.situacao));
    return {
      motorista: neutro(q) ? `Motorista ${i + 1}` : FROTA_F[i].motorista,
      ajudante_id: a.id,
      ajudante: a.nome,
      dias: rs.length,
      divergentes: ruins.length,
      minutos_sem_prova: ruins.reduce((s, r) => s + r.apuracao.minutos_botton - r.apuracao.minutos_confirmados, 0),
    };
  })
    .filter((d) => d.divergentes > 0)
    .sort((x, y) => y.divergentes - x.divergentes);
});
