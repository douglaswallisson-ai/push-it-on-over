/**
 * Cliente fictício — gerencial: série diária do BI, ocioso, parado, não
 * identificado, ROI, CO₂, comparativo, painel operacional e IA Ops.
 */
import { comparativoExemplo } from "@/lib/comparativo-api";
import { agoraMenosMin, diasAtras, diasEntre, FROTA_F, GRUPO_F, onda, rota } from "./base";

/* --------------------------- série diária (BI) ---------------------------- */

function diaGerencial(dia: string, i: number) {
  const fimDeSemana = [0, 6].includes(new Date(`${dia}T12:00:00`).getDay());
  const escala = fimDeSemana ? 0.35 : 1;
  const km = Math.round((2780 + onda(i, 260)) * escala);
  const litros = Math.round(km / (2.78 + onda(i, 0.12, 2)));
  const horas = Math.round((108 + onda(i, 10, 1)) * escala);
  // Faixas em "unidades de tempo" coerentes: somam exatamente faixas_13.
  const f = {
    verde: 340, extra_economica: 118, inercia: 72, eco_roll: 50, baixa_velocidade: 64,
    amarela: Math.round(96 + onda(i, 22, 2)), vermelha: Math.round(38 + onda(i, 12, 3)),
    batendo_transmissao: 18, movimento_sem_tracao: 26, parado_acelerando: 9,
    parado_ocioso: Math.round(96 + onda(i, 18, 1)), parado_produtivo: 58, tolerancia: 16,
  };
  const faixas13 = Object.values(f).reduce((a, b) => a + b, 0);
  const total11 = faixas13 - f.tolerancia - f.parado_produtivo;
  return {
    dia,
    km,
    km_filtrado: Math.round(km * 0.97),
    km_com_combustivel: Math.round(km * 0.94),
    litros,
    horas,
    horas_sem_condutor: Math.round(horas * 0.062),
    aceleracao: Math.round((22 + onda(i, 8)) * escala),
    freada: Math.round((31 + onda(i, 10, 1)) * escala),
    embreagem: Math.round(4 * escala),
    velocidade: Math.round((9 + onda(i, 4, 2)) * escala),
    velocidade_chuva: Math.round(2 * escala),
    turbo_acima: 12,
    turbo_abaixo: 4,
    veiculos: fimDeSemana ? 4 : 9,
    motoristas: fimDeSemana ? 4 : 10,
    faixas: f,
    faixas_13: faixas13,
    total_11: total11,
    stop_engine_on: f.parado_ocioso + f.parado_produtivo,
  };
}

rota(/^\/api\/v1\/gerencial\/serie-diaria$/, (q) => {
  const inicio = q.get("start_date") ?? diasAtras(30);
  const fim = q.get("end_date") ?? diasAtras(1);
  const dias = diasEntre(inicio, fim, 184);
  return {
    inicio,
    fim,
    meta_parado: 0.18,
    meta_parado_cadastrada: true,
    metas: { "4": 0.32, "5": 0.1, "10": 0.06, "22": 0.05, "23": 0.06, "6": 0.1, "7": 0.04, "3": 0.02, "2": 0.03, "9": 0.01, "0": 0.18, "1": 0.02 },
    pesos: { "4": 35, "5": 12, "10": 6, "22": 5, "23": 4, "6": -14, "7": -22, "3": -4, "2": -6, "9": -3, "0": -16, "11": -2, "12": 2, "15": -1.2, "13": -1.6, "14": -0.4, "18": 0.004 },
    motoristas_periodo: 10,
    dias: dias.map((d, i) => diaGerencial(d, i)),
  };
});

rota(/^\/api\/v1\/gerencial\/ocioso$/, (q) => {
  const inicio = q.get("start_date") ?? diasAtras(30);
  const fim = q.get("end_date") ?? diasAtras(1);
  const pct = [31, 27, 24, 22, 20, 18, 16, 14, 12, 10];
  return {
    inicio,
    fim,
    veiculos: FROTA_F.map((v, i) => ({
      unit_id: v.unit,
      rotulo: `${v.prefixo} · ${v.placa}`,
      motorista: v.motorista,
      segundos_parado: (pct[i] * 36000) / 10,
      pct_parado: pct[i] / 100,
      litros: Math.round(120 - i * 9),
      serie: Array.from({ length: 14 }, (_, j) => Math.round(pct[i] + onda(j + i, 4))),
    })),
  };
});

/* ----------------------------- parado (BI) -------------------------------- */

rota(/^\/api\/v1\/bi\/parado$/, (q) => {
  const inicio = q.get("start_date") ?? diasAtras(30);
  const fim = q.get("end_date") ?? diasAtras(1);
  const locais = ["Garagem Matriz, Contagem / MG", "Pátio do cliente — Betim / MG", "Posto BR-040, Itabirito / MG", "Terminal — Juiz de Fora / MG"];
  return {
    inicio,
    fim,
    horas: 412,
    paradas: 186,
    por_local: locais.map((nome, i) => ({ nome, horas: 160 - i * 38, paradas: 70 - i * 15 })),
    por_veiculo: FROTA_F.slice(0, 8).map((v, i) => ({ nome: `${v.prefixo} · ${v.placa}`, unit_id: v.unit, horas: 74 - i * 7, paradas: 31 - i * 3 })),
    por_condutor: FROTA_F.slice(0, 8).map((v, i) => ({ nome: v.motorista, driver_id: v.driverId, horas: 70 - i * 7, paradas: 29 - i * 3 })),
    detalhe: FROTA_F.slice(0, 6).map((v, i) => ({
      inicio: agoraMenosMin(60 * (20 + i * 7)),
      veiculo: `${v.prefixo} · ${v.placa}`,
      condutor: v.motorista,
      local: locais[i % locais.length],
      horas: Math.round((1.4 + i * 0.6) * 10) / 10,
      latitude: v.lat,
      longitude: v.lng,
    })),
    por_hora: Array.from({ length: 24 }, (_, hora) => ({ hora, horas: Math.round(8 + 14 * Math.exp(-((hora - 12.5) ** 2) / 14) + (hora < 5 ? 10 : 0)) })),
    por_dia_mes: Array.from({ length: 28 }, (_, i) => ({ dia: i + 1, horas: Math.round(13 + onda(i, 4)) })),
  };
});

rota(/^\/api\/v1\/bi\/nao-identificado$/, (q) => {
  const inicio = q.get("start_date") ?? diasAtras(30);
  const fim = q.get("end_date") ?? diasAtras(1);
  const dias = diasEntre(inicio, fim, 92);
  const itens = dias.slice(-14).flatMap((dia, i) =>
    FROTA_F.slice(0, 3).map((v, j) => ({
      dia,
      unit_id: v.unit,
      placa: v.placa,
      horas: Math.round((9 + onda(i + j, 2)) * 10) / 10,
      horas_ni: Math.round((0.4 + j * 0.3 + onda(i, 0.2)) * 10) / 10,
      pct: Math.round((5 + j * 3 + onda(i, 2)) * 10) / 10,
      registros: 3 + j,
    })),
  );
  return {
    inicio,
    fim,
    horas_ni: Math.round(itens.reduce((s, x) => s + x.horas_ni, 0) * 10) / 10,
    registros: itens.reduce((s, x) => s + x.registros, 0),
    itens,
  };
});

/* ------------------------------- ROI e CO₂ -------------------------------- */

rota(/^\/api\/v1\/gerencial\/roi$/, () => ({
  disponivel: true,
  inicio: diasAtras(30),
  fim: diasAtras(1),
  clientes: 1,
  litros: 29830,
  economia_estimada_mes: 14320,
  parcela_mensal: 4890,
  implantacao: 18000,
  custo_total_contrato: 135360,
  meses_contrato: 24,
  roi: 2.93,
  payback_meses: 3.8,
  reducao_estimada_pct: 8,
  custo_litro: 6.0,
  vigencia_fim: diasAtras(-420),
}));

rota(/^\/api\/v1\/gerencial\/co2$/, (q) => {
  const inicio = q.get("inicio") ?? diasAtras(180);
  const fim = q.get("fim") ?? diasAtras(1);
  const serie = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - (5 - i));
    const mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const litros = Math.round(30500 - i * 420);
    const kml = Math.round((2.68 + i * 0.045) * 100) / 100;
    return {
      mes,
      litros,
      km: Math.round(litros * kml),
      kml,
      kml_referencia: 2.62,
      co2_emitido_t: Math.round(litros * 3.21) / 1000,
      co2_evitado_t: Math.round(Math.max(0, (kml - 2.62) / 2.62) * litros * 3.21) / 1000,
    };
  });
  return {
    empresa: { name: "Transportadora Modelo", corporate_name: "Transportadora Modelo Ltda (fictícia)", cnpj: null },
    periodo: { inicio, fim, dias: 180 },
    referencia: { inicio: diasAtras(360), fim: diasAtras(181), dias: 180, cobertura: 0.96 },
    fator_kg_l: 3.21,
    litros: serie.reduce((s, m) => s + m.litros, 0),
    km: serie.reduce((s, m) => s + m.km, 0),
    veiculos: 10,
    kml: 2.79,
    kml_referencia: 2.62,
    melhora_pct: 6.5,
    litros_evitados: 11840,
    co2_emitido_t: Math.round(serie.reduce((s, m) => s + m.co2_emitido_t, 0) * 10) / 10,
    co2_evitado_t: 38,
    co2_por_km_kg: 1.14,
    certificavel: true,
    motivo: null,
    serie,
  };
});

/* ----------------------------- comparativo -------------------------------- */

rota(/^\/api\/v1\/comparativo$/, () => ({
  ...comparativoExemplo(),
  group_id: GRUPO_F,
  segmento: "carga",
  segmento_nome: "Transporte de carga",
  inicio: diasAtras(30),
  fim: diasAtras(1),
  base: { veiculos: 10, km: 83520 },
}));

/* ------------------------- painel operacional (CCO) ----------------------- */

const celula = (kmDia: number, dias: number, kml: number) => {
  const km = Math.round(kmDia * dias);
  return {
    km,
    km_comb: Math.round(km * 0.94),
    litros: Math.round((km * 0.94) / kml),
    veiculos: 9,
    kml: Math.round(kml * 100) / 100,
    insuficiente: false,
  };
};

rota(/^\/api\/v1\/painel-operacional\/hoje$/, () => ({
  modelos: {
    "Volvo FH": celula(300, 0.6, 2.95),
    "Scania R/P": celula(280, 0.6, 2.86),
    "Mercedes-Benz": celula(260, 0.6, 2.71),
    Outros: celula(240, 0.6, 2.64),
  },
  frota: celula(2700, 0.6, 2.81),
  velocidade: 58,
  altitude: 912,
  diesel: 6.02,
  custo_km: 2.14,
  qualidade: { rpm: 97, pedal: 94, velocidade: 99, offline: 1, total: 96 },
  km_minimo: 50,
  lido_em: agoraMenosMin(1),
  intervalo_s: 90,
}));

rota(/^\/api\/v1\/painel-operacional$/, (q) => {
  const meses = Math.min(Number(q.get("meses") ?? 3), 6);
  const colunas = [
    ...Array.from({ length: meses }, (_, i) => {
      const d = new Date();
      d.setMonth(d.getMonth() - (meses - i));
      const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      return { chave, rotulo: d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }), tipo: "mes" as const, inicio: `${chave}-01`, fim: `${chave}-28`, oculta: false, base: undefined as string | undefined };
    }),
    { chave: "atual", rotulo: "Mês atual", tipo: "atual" as const, inicio: diasAtras(22), fim: diasAtras(0), oculta: false, base: undefined as string | undefined },
    { chave: "hoje", rotulo: "Hoje", tipo: "hoje" as const, inicio: diasAtras(0), fim: diasAtras(0), oculta: false, base: "atual" },
  ];
  colunas[colunas.length - 2].base = colunas[colunas.length - 3]?.chave;
  const porColuna = <T,>(f: (chave: string, i: number) => T) =>
    Object.fromEntries(colunas.map((c, i) => [c.chave, f(c.chave, i)]));
  const modelos = ["Volvo FH", "Scania R/P", "Mercedes-Benz", "Outros"];
  return {
    colunas,
    modelos: modelos.map((modelo, m) => ({
      modelo,
      celulas: porColuna((chave, i) => celula(720 - m * 120, chave === "hoje" ? 0.6 : 26, 2.95 - m * 0.09 + i * 0.015)),
    })),
    frota: porColuna((chave, i) => celula(2700, chave === "hoje" ? 0.6 : 26, 2.76 + i * 0.015)),
    diesel: porColuna((_c, i) => 5.92 + i * 0.03),
    custo_km: porColuna((_c, i) => Math.round((2.19 - i * 0.012) * 100) / 100),
    velocidade: porColuna(() => 57),
    altitude: porColuna(() => 905),
    qualidade: {
      rpm: porColuna(() => 97),
      pedal: porColuna(() => 94),
      velocidade: porColuna(() => 99),
      offline: porColuna(() => 1),
      total: porColuna(() => 96),
    },
    qualidade_andamento: { feitos: colunas.length, total: colunas.length, erro: null },
    km_minimo: 50,
    ultimo_dado: agoraMenosMin(2),
    atualizado_em: agoraMenosMin(0),
    fonte: "exemplo",
  };
});

/* --------------------------------- IA Ops --------------------------------- */

rota(/^\/api\/v1\/ai-fleet\/contas$/, () => [{ group_id: GRUPO_F, nome: "Transportadora Modelo (fictícia)" }]);

rota(/^\/api\/v1\/ai-fleet\/painel$/, (q) => {
  const inicio = q.get("inicio") ?? diasAtras(30);
  const fim = q.get("fim") ?? diasAtras(1);
  const faixas = {
    verde: 32.4, inercia: 6.8, extra_eco: 11.2, ecoroll: 4.8, baixa_velocidade: 6.1,
    marcha_lenta: 9.6, parado_ligado_produtivo: 5.5, batendo_transmissao: 1.7,
    amarela: 9.1, vermelha: 3.6, parado_acelerando: 0.9, banguela: 2.4, tolerancia: 1.5,
  };
  return {
    group_id: GRUPO_F,
    grupo_nome: "Transportadora Modelo",
    grupo_razao_social: "Transportadora Modelo Ltda (fictícia)",
    periodo: { inicio, fim, dias: 30, mes_completo: false },
    kpis: [
      { chave: "kml", rotulo: "Consumo (km/l)", valor: 2.86, unidade: "km/l", escopo: "frota", veredito: "atingiu", desvio: 0.06, desvio_relativo: 2.1, ordem: 1, meta: { valor: 2.8, tipo: "minimo", origem: "cadastro" }, comparacao: { inicio: diasAtras(60), fim: diasAtras(31), valor_referencia: 2.74, variacao: 4.4, direcao: "melhorou", comparavel: true } },
      { chave: "ocioso", rotulo: "Parado com motor ligado", valor: 18.2, unidade: "%", escopo: "frota", veredito: "nao_atingiu", desvio: 2.2, desvio_relativo: 13.8, ordem: 2, meta: { valor: 16, tipo: "maximo", origem: "cadastro" }, comparacao: { inicio: diasAtras(60), fim: diasAtras(31), valor_referencia: 19.9, variacao: -8.5, direcao: "melhorou", comparavel: true } },
      { chave: "pct_ideal", rotulo: "Faixa ideal", valor: 61.3, unidade: "%", escopo: "frota", veredito: "atingiu", desvio: 1.3, desvio_relativo: 2.2, ordem: 3, meta: { valor: 60, tipo: "minimo", origem: "benchmark" }, comparacao: null },
      { chave: "eventos_100km", rotulo: "Eventos por 100 km", valor: 4.1, unidade: "/100 km", escopo: "frota", veredito: "sem_meta", desvio: null, desvio_relativo: null, ordem: 4, meta: null, comparacao: null },
    ],
    acoes_ordenadas: [
      { chave: "ocioso", rotulo: "Reduzir marcha lenta", severidade: "alta", desvio_relativo: 13.8, texto: "A frota passou 18,2% do tempo parada com motor ligado (meta: 16%). Os maiores ofensores são 11005 e 11455, parados na garagem com motor ligado no início da manhã.", tendencia: "melhorando" },
      { chave: "vermelha", rotulo: "Conduta na faixa vermelha", severidade: "media", desvio_relativo: 9.2, texto: "3,6% do tempo em faixa vermelha, puxado por 2 condutores (Remildo e Rafael). Vale orientação individual: juntos respondem por 58% da faixa vermelha da frota.", tendencia: "estavel" },
    ],
    frota: {
      veiculos: 10,
      viagens: 318,
      distancia_km: 83520,
      tempo_horas: 1335,
      condutores_identificados: 10,
      benchmark_pct_ideal: 60,
      faixas_pct: faixas,
      eventos_total: { count_embreagem: 38, count_freada_brusca: 162, count_aceleracao_brusca: 117, count_excesso_velocidade: 54 },
    },
    condutor_tipico: { qtd_condutores: 10, distancia_km: 8352, tempo_horas: 133, faixas_pct: faixas },
    economia_combustivel: { inicio, fim, litros: 1184, reais: 7104 },
    condutores_abaixo_benchmark: [
      { driver_id: 9003, driver_nome: "Remildo N. de Lima", pct_ideal: 48.2, pct_irregular: 24.1, km_por_litro: 2.51, desvio_pp: -11.8 },
      { driver_id: 9005, driver_nome: "Rafael Sabini", pct_ideal: 45.6, pct_irregular: 26.9, km_por_litro: 2.44, desvio_pp: -14.4 },
      { driver_id: 9010, driver_nome: "André Nepomuceno", pct_ideal: 51.0, pct_irregular: 21.3, km_por_litro: 2.58, desvio_pp: -9.0 },
    ],
    condutores_acima_benchmark: [],
    ranking_eventos: [],
    ranking_faixas: [],
    unidades_sem_sinal_faixa: [],
    condutores_sem_sinal_faixa: [],
    cadastro: null,
    atualizacao: null,
    insight: {
      id: 1,
      texto:
        "O consumo da frota melhorou 4,4% contra o mês anterior e já supera a meta (2,86 km/l contra 2,80). O ponto de atenção é a marcha lenta: 18,2% do tempo com motor ligado parado, acima da meta de 16% — concentrada no início da manhã na garagem de Contagem. Dois condutores respondem por mais da metade do tempo em faixa vermelha; uma conversa individual com Remildo e Rafael tende a destravar a próxima melhora de consumo.",
      blocos: null,
      gerado_em: agoraMenosMin(60 * 7),
    },
    insight_indisponivel: null,
    data_quality: {
      cobertura_combustivel_pct: 94,
      confianca_combustivel: "alta",
      pct_horas_nao_identificadas: 6.2,
      condutores_identificados: 10,
      dias_sem_dado: 0,
      metas_nao_validadas: null,
    },
  };
});
