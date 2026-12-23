/**
 * Base de exemplo do cliente fictício ("Transportadora Modelo") — infraestrutura.
 *
 * Com o cliente fictício ativo, `lib/api.ts` responde cada GET com o que os
 * módulos desta pasta registram via `rota()` — nada é lido ou escrito no banco.
 * A regra (PM, 23/12/2026) é que a demonstração mostre as TELAS REAIS cheias,
 * iguais às de um cliente de verdade; os protótipos antigos não se parecem com
 * elas.
 *
 * A frota espelha `mock-data.ts` (placas e prefixos), operando em MG, e as
 * datas são relativas a "hoje" — a demonstração nunca envelhece.
 *
 * Para cobrir uma tela nova: descubra o caminho que ela chama
 * (`lib/<x>-api.ts`), registre `rota(/^\/api\/v1\/caminho$/, handler)` no
 * módulo da área e devolva um objeto no MESMO formato do tipo da resposta.
 * Endpoint sem rota mostra na tela o aviso "ainda sem exemplo".
 */
import { ApiError } from "@/lib/api";

/* ------------------------------------------------------------------ */
/* Frota fictícia                                                      */
/* ------------------------------------------------------------------ */

export const GRUPO_F = 99000;

export type VeiculoF = {
  unit: number;
  placa: string;
  prefixo: string;
  modelo: string;
  ano: number;
  motorista: string;
  driverId: number;
  lat: number;
  lng: number;
  endereco: string;
  cidade: string;
  velocidade: number;
  ignicao: boolean;
  odometroKm: number;
};

export const FROTA_F: VeiculoF[] = [
  { unit: 11596, placa: "BCA7A56", prefixo: "11596", modelo: "Volvo FH 540", ano: 2022, motorista: "Marco Taborda", driverId: 9001, lat: -19.8157, lng: -43.9542, endereco: "BR-381, Sabará / MG", cidade: "Sabará", velocidade: 72, ignicao: true, odometroKm: 412977 },
  { unit: 11278, placa: "SXD1J61", prefixo: "11278", modelo: "Scania R 450", ano: 2021, motorista: "Najla Maltaca", driverId: 9002, lat: -20.1446, lng: -44.2021, endereco: "BR-040, Itabirito / MG", cidade: "Itabirito", velocidade: 64, ignicao: true, odometroKm: 389020 },
  { unit: 11275, placa: "EBZ3590", prefixo: "11275", modelo: "Mercedes-Benz Actros 2651", ano: 2020, motorista: "Remildo N. de Lima", driverId: 9003, lat: -19.9245, lng: -43.9352, endereco: "Av. do Contorno, Belo Horizonte / MG", cidade: "Belo Horizonte", velocidade: 0, ignicao: true, odometroKm: 513006 },
  { unit: 11107, placa: "QHH1360", prefixo: "11107", modelo: "DAF XF 480", ano: 2023, motorista: "Richard Acácio", driverId: 9004, lat: -21.2521, lng: -44.9989, endereco: "BR-265, Lavras / MG", cidade: "Lavras", velocidade: 81, ignicao: true, odometroKm: 174320 },
  { unit: 11005, placa: "LUO5I08", prefixo: "11005", modelo: "Volvo FH 460", ano: 2019, motorista: "Rafael Sabini", driverId: 9005, lat: -19.8889, lng: -44.0535, endereco: "Garagem Matriz, Contagem / MG", cidade: "Contagem", velocidade: 0, ignicao: false, odometroKm: 624500 },
  { unit: 11589, placa: "JBE6H85", prefixo: "11589", modelo: "Iveco S-Way 480", ano: 2022, motorista: "Eliane Prates", driverId: 9006, lat: -18.9113, lng: -48.2622, endereco: "BR-050, Uberlândia / MG", cidade: "Uberlândia", velocidade: 68, ignicao: true, odometroKm: 322110 },
  { unit: 11505, placa: "SB157940", prefixo: "11505", modelo: "Scania P 320", ano: 2018, motorista: "Jorge Vilhena", driverId: 9007, lat: -19.4587, lng: -44.2466, endereco: "Sete Lagoas / MG", cidade: "Sete Lagoas", velocidade: 0, ignicao: true, odometroKm: 540980 },
  { unit: 11509, placa: "AYK7080", prefixo: "11509", modelo: "Volkswagen Constellation 25.460", ano: 2021, motorista: "Carla Mendes", driverId: 9008, lat: -20.3812, lng: -43.5034, endereco: "BR-356, Ouro Preto / MG", cidade: "Ouro Preto", velocidade: 47, ignicao: true, odometroKm: 401220 },
  { unit: 11096, placa: "TPA1106", prefixo: "11096", modelo: "Mercedes-Benz Axor 2544", ano: 2020, motorista: "Paulo Siqueira", driverId: 9009, lat: -21.7613, lng: -43.3496, endereco: "BR-040, Juiz de Fora / MG", cidade: "Juiz de Fora", velocidade: 76, ignicao: true, odometroKm: 434210 },
  { unit: 11455, placa: "GAP4C73", prefixo: "11455", modelo: "Ford Cargo 2429", ano: 2017, motorista: "André Nepomuceno", driverId: 9010, lat: -19.8889, lng: -44.0535, endereco: "Garagem Matriz, Contagem / MG", cidade: "Contagem", velocidade: 0, ignicao: false, odometroKm: 201774 },
];

export const veiculoF = (unit: number | string) =>
  FROTA_F.find((v) => String(v.unit) === String(unit)) ?? FROTA_F[0];

/* ---------------------------- datas relativas --------------------------- */

export const agoraMenosMin = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

/** YYYY-MM-DD de `d` dias atrás (negativo = futuro). */
export const diasAtras = (d: number) => {
  const t = new Date();
  t.setDate(t.getDate() - d);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
};

/**
 * ISO local de `dia` (YYYY-MM-DD) às hh:mm, SEM fuso (sem o Z).
 *
 * As telas leem a hora com `slice(11, 16)` ou `new Date(...)` local — com o Z
 * do `toISOString()` a hora aparecia deslocada 3 h (UTC).
 */
export const diaAs = (dia: string, hh: number, mm = 0) => {
  const d = new Date(`${dia}T00:00:00`);
  d.setHours(hh, mm, 0, 0);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`;
};

/** Lista de dias YYYY-MM-DD entre inicio e fim (inclusive), no máximo `max`. */
export function diasEntre(inicio: string, fim: string, max = 120): string[] {
  const dias: string[] = [];
  const d = new Date(`${inicio}T12:00:00`);
  const f = new Date(`${fim}T12:00:00`);
  while (d <= f && dias.length < max) {
    const p = (n: number) => String(n).padStart(2, "0");
    dias.push(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`);
    d.setDate(d.getDate() + 1);
  }
  return dias;
}

/** Variação determinística e estável (sem Math.random: o React Query recompara). */
export const onda = (i: number, amp = 1, fase = 0) => Math.sin(i * 0.9 + fase) * amp;

/* ------------------------------------------------------------------ */
/* Despachante                                                          */
/* ------------------------------------------------------------------ */

type Handler = (q: URLSearchParams, caminho: string) => unknown;

const ROTAS: [RegExp, Handler][] = [];

/** Registra uma rota. Primeira regex que casa com o caminho (sem query) vence. */
export const rota = (re: RegExp, h: Handler) => ROTAS.push([re, h]);

/**
 * Resposta do cliente fictício para `metodo caminho`.
 *
 * GET sem rota → 501 "ainda sem exemplo" (a tela mostra o aviso em vez de
 * ficar carregando para sempre). Escrita → 501 "nada é gravado".
 */
export function despachar<T>(metodo: string, caminhoComQuery: string): Promise<T> {
  if (metodo.toUpperCase() !== "GET") {
    return Promise.reject(
      new ApiError(501, "Cliente fictício: nada é gravado. Troque para um cliente real para salvar."),
    );
  }
  const [caminho, query = ""] = caminhoComQuery.split("?");
  const q = new URLSearchParams(query);
  for (const [re, h] of ROTAS) {
    if (re.test(caminho)) {
      // Clona para ninguém mutar a base entre telas.
      return Promise.resolve(structuredClone(h(q, caminho)) as T);
    }
  }
  return Promise.reject(
    new ApiError(501, "Esta tela ainda não tem dados de exemplo no cliente fictício."),
  );
}
