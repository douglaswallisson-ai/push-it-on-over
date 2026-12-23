/**
 * Cliente fictício — segurança: alarmes do monitor, eventos de condução (BI),
 * linha do tempo e ranking de motoristas.
 */
import { agoraMenosMin, diaAs, diasAtras, diasEntre, FROTA_F, onda, rota, veiculoF } from "./base";

/* ----------------------------- monitor de alarmes ------------------------ */

const ALARMES_F = [
  { id: 1, alarme: "Freada brusca", nivel: 3, min: 4, unit: 11107, velocidade: 78, obs: null },
  { id: 2, alarme: "Velocidade excessiva", nivel: 3, min: 11, unit: 11096, velocidade: 94, obs: null },
  { id: 3, alarme: "Aceleração brusca", nivel: 2, min: 18, unit: 11278, velocidade: 66, obs: null },
  { id: 4, alarme: "Movimento sem tração", nivel: 2, min: 26, unit: 11596, velocidade: 58, obs: null },
  { id: 5, alarme: "Velocidade com chuva", nivel: 3, min: 33, unit: 11589, velocidade: 82, obs: null },
  { id: 6, alarme: "Parado com motor ligado", nivel: 1, min: 47, unit: 11275, velocidade: 0, obs: null },
  { id: 7, alarme: "Freada brusca", nivel: 2, min: 58, unit: 11509, velocidade: 51, obs: null },
  { id: 8, alarme: "Aceleração brusca", nivel: 1, min: 73, unit: 11505, velocidade: 44, obs: null },
  { id: 9, alarme: "Velocidade excessiva", nivel: 2, min: 95, unit: 11107, velocidade: 91, obs: "Orientado por telefone" },
  { id: 10, alarme: "Parado com motor ligado", nivel: 1, min: 130, unit: 11455, velocidade: 0, obs: null },
];

rota(/^\/api\/v1\/events\/alarmes\/nao-visualizados$/, (q) => ({
  nao_visualizados: 4,
  janela_horas: Number(q.get("horas") ?? 24),
}));

rota(/^\/api\/v1\/events\/alarmes$/, (q) => ({
  janela_horas: Number(q.get("horas") ?? 24),
  total: ALARMES_F.length,
  nao_visualizados: 4,
  itens: ALARMES_F.map((a) => {
    const v = veiculoF(a.unit);
    return {
      id: a.id,
      alarme: a.alarme,
      nivel: a.nivel,
      inicio: agoraMenosMin(a.min),
      unit_id: a.unit,
      placa: v.placa,
      prefixo: v.prefixo,
      motorista: v.motorista,
      velocidade: a.velocidade,
      endereco: v.endereco,
      latitude: v.lat,
      longitude: v.lng,
      visualizado: a.id > 4,
      observacao: a.obs,
    };
  }),
}));

/** `/events/` é usado pela Início só para contar pendentes (summary.pending). */
rota(/^\/api\/v1\/events\/?$/, () => ({
  items: [],
  summary: { pending: 6, total: 42 },
}));

/* ------------------------- ranking de motoristas ------------------------- */

const RANKING_BASE = [
  { nome: "Marco Taborda", driver: 9001, unit: 11596, km: 12840, horas: 182, nota: 92 },
  { nome: "Najla Maltaca", driver: 9002, unit: 11278, km: 11320, horas: 168, nota: 87 },
  { nome: "Richard Acácio", driver: 9004, unit: 11107, km: 11180, horas: 171, nota: 84 },
  { nome: "Carla Mendes", driver: 9008, unit: 11509, km: 9640, horas: 149, nota: 81 },
  { nome: "Paulo Siqueira", driver: 9009, unit: 11096, km: 10110, horas: 155, nota: 78 },
  { nome: "Eliane Prates", driver: 9006, unit: 11589, km: 8730, horas: 140, nota: 73 },
  { nome: "Jorge Vilhena", driver: 9007, unit: 11505, km: 6120, horas: 118, nota: 69 },
  { nome: "Remildo N. de Lima", driver: 9003, unit: 11275, km: 7480, horas: 131, nota: 64 },
  { nome: "Rafael Sabini", driver: 9005, unit: 11005, km: 3210, horas: 64, nota: 58 },
  { nome: "André Nepomuceno", driver: 9010, unit: 11455, km: 2890, horas: 57, nota: 52 },
];

const estrelas = (nota: number) => (nota >= 90 ? 5 : nota >= 80 ? 4 : nota >= 70 ? 3 : nota >= 60 ? 2 : nota >= 50 ? 1 : 0);

const faixasDe = (nota: number) => ({
  verde: Math.round(30 + nota / 4),
  extra_economica: 11,
  inercia: 7,
  eco_roll: 5,
  baixa_velocidade: 6,
  amarela: Math.max(2, Math.round((100 - nota) / 6)),
  vermelha: Math.max(1, Math.round((100 - nota) / 11)),
  batendo_transmissao: 2,
  movimento_sem_tracao: 3,
  parado_acelerando: 1,
  parado_ligado: 12,
  parado_produtivo: 7,
  tolerancia: 2,
});

rota(/^\/api\/v1\/driver-ranking\/?$/, (q) => {
  const porVeiculo = q.get("por") === "veiculo";
  return {
    inicio: q.get("start_date") ?? diasAtras(30),
    fim: q.get("end_date") ?? diasAtras(1),
    resumo: {
      motoristas: RANKING_BASE.length,
      km_total: RANKING_BASE.reduce((s, m) => s + m.km, 0),
      horas_total: RANKING_BASE.reduce((s, m) => s + m.horas, 0),
      nota_media: 73.8,
      pct_horas_nao_identificado: 6.2,
      pesos_cadastrados: true,
    },
    motoristas: RANKING_BASE.map((m, i) => {
      const v = veiculoF(m.unit);
      const ruim = (100 - m.nota) / 10;
      return {
        posicao: i + 1,
        driver_id: porVeiculo ? m.unit : m.driver,
        nome: porVeiculo ? `${v.prefixo} · ${v.placa}` : m.nome,
        cnh_validade: porVeiculo ? null : diasAtras(-(200 + i * 90)),
        cnh_numero: porVeiculo ? null : String(43210000000 + m.driver),
        cnh_categoria: porVeiculo ? null : "E",
        km: m.km,
        horas: m.horas,
        litros: Math.round(m.km / 2.8),
        kml: Math.round((2.4 + m.nota / 200) * 100) / 100,
        pontuacao: m.nota,
        estrelas: estrelas(m.nota),
        faixas: faixasDe(m.nota),
        eventos_por_hora: {
          aceleracao_brusca: Math.round(ruim * 0.21 * 100) / 100,
          freada_brusca: Math.round(ruim * 0.34 * 100) / 100,
          velocidade_excessiva: Math.round(ruim * 0.12 * 100) / 100,
          embreagem: Math.round(ruim * 0.05 * 100) / 100,
        },
        eventos: {
          aceleracao_brusca: Math.round(ruim * 4),
          freada_brusca: Math.round(ruim * 6),
          velocidade_excessiva: Math.round(ruim * 2),
          velocidade_chuva: Math.round(ruim),
          embreagem: Math.round(ruim),
        },
        sem_faixas: false,
      };
    }),
  };
});

/* --------------------------- eventos do BI ------------------------------- */

const zeroEventos = () => ({
  aceleracao: 0, freada: 0, embreagem: 0, velocidade_seco: 0, velocidade_chuva: 0,
  faixa_amarela: 0, faixa_vermelha: 0, batendo_transmissao: 0, parado_acelerando: 0, sem_tracao: 0,
});

const eventosDe = (fator: number) => ({
  aceleracao: Math.round(8 * fator),
  freada: Math.round(12 * fator),
  embreagem: Math.round(2 * fator),
  velocidade_seco: Math.round(4 * fator),
  velocidade_chuva: Math.round(1 * fator),
  faixa_amarela: Math.round(5 * fator),
  faixa_vermelha: Math.round(2 * fator),
  batendo_transmissao: Math.round(1 * fator),
  parado_acelerando: Math.round(1 * fator),
  sem_tracao: Math.round(2 * fator),
});

const somaEventos = (e: Record<string, number>) => Object.values(e).reduce((a, b) => a + b, 0);

rota(/^\/api\/v1\/bi\/eventos\/lista$/, (q) => {
  const dia = q.get("dia") ?? diasAtras(1);
  const tipos = ["freada", "aceleracao", "velocidade_seco", "sem_tracao", "faixa_vermelha"] as const;
  const nomes = ["Freada brusca", "Aceleração brusca", "Excesso de velocidade", "Movimento sem tração", "Faixa vermelha"];
  const itens = Array.from({ length: 36 }, (_, i) => {
    const v = FROTA_F[i % FROTA_F.length];
    const t = i % tipos.length;
    const h = 5 + Math.floor(i / 2);
    return {
      id: i + 1,
      hora: diaAs(dia, Math.min(h, 21), (i * 13) % 60),
      unit_id: v.unit,
      placa: v.placa,
      driver_id: v.driverId,
      condutor: v.motorista,
      evento: nomes[t],
      tipo: tipos[t],
      endereco: v.endereco,
      cerca: null,
      latitude: v.lat + onda(i, 0.08),
      longitude: v.lng + onda(i, 0.08, 1),
      velocidade: t === 2 ? 92 + (i % 6) : 58 + (i % 20),
    };
  });
  return { dia, ultimo_carregado: diaAs(dia, 21, 40), fonte: "heatmap" as const, itens };
});

rota(/^\/api\/v1\/bi\/eventos$/, (q) => {
  const inicio = q.get("start_date") ?? diasAtras(30);
  const fim = q.get("end_date") ?? diasAtras(1);
  const dias = diasEntre(inicio, fim, 92);
  const porDia = dias.map((dia, i) => ({ dia, ...eventosDe(1 + onda(i, 0.3)) }));
  const totais = zeroEventos();
  for (const d of porDia) for (const k of Object.keys(totais) as (keyof ReturnType<typeof zeroEventos>)[]) totais[k] += d[k];
  const matriz: { dow: number; hora: number; tipo: keyof ReturnType<typeof zeroEventos>; n: number }[] = [];
  for (let dow = 1; dow <= 5; dow++)
    for (const hora of [6, 7, 9, 11, 14, 16, 17, 19])
      matriz.push({ dow, hora, tipo: hora >= 16 ? "freada" : "aceleracao", n: 1 + ((dow + hora) % 4) });
  return {
    inicio,
    fim,
    ultimo_evento: agoraMenosMin(42),
    total: somaEventos(totais),
    totais,
    por_placa: FROTA_F.map((v, i) => {
      const e = eventosDe(0.4 + ((9 - i) % 10) * 0.18);
      return { unit_id: v.unit, placa: v.placa, total: somaEventos(e), ...e };
    }),
    por_condutor: FROTA_F.map((v, i) => {
      const e = eventosDe(0.4 + ((9 - i) % 10) * 0.18);
      return { driver_id: v.driverId, condutor: v.motorista, total: somaEventos(e), ...e };
    }),
    matriz,
    por_dia: porDia,
  };
});

/* ------------------------------ linha do tempo --------------------------- */

rota(/^\/api\/v1\/eventos\/timeline$/, (q) => {
  const minutos = Number(q.get("horas") ?? 24) * 60;
  const porMotorista = q.get("agrupar") === "motorista";
  const linhas = FROTA_F.slice(0, 8).map((v, i) => {
    const eventos = [
      { cod: 1, nome: "Freada brusca", gravidade: "critico" as const, min: [minutos - 300 - i * 40, minutos - 120 - i * 25].filter((m) => m > 0) },
      { cod: 2, nome: "Aceleração brusca", gravidade: "atencao" as const, min: [minutos - 420 - i * 30].filter((m) => m > 0) },
      { cod: 3, nome: "Excesso de velocidade", gravidade: i % 3 === 0 ? ("critico" as const) : ("leve" as const), min: i % 2 === 0 ? [minutos - 200 - i * 15] : [] },
    ].filter((e) => e.min.length);
    const total = eventos.reduce((s, e) => s + e.min.length, 0);
    return {
      id: porMotorista ? v.driverId : v.unit,
      titulo: porMotorista ? v.motorista : `${v.prefixo} · ${v.placa}`,
      sub: porMotorista ? `${v.prefixo} · ${v.placa}` : v.motorista,
      viagens: [
        { de: Math.max(0, minutos - 760 - i * 20), ate: Math.max(0, minutos - 420 - i * 20), motorista: v.motorista, produtiva: true },
        { de: Math.max(0, minutos - 380 - i * 10), ate: minutos - 40, motorista: v.motorista, produtiva: true },
      ],
      eventos,
      total_eventos: total,
      criticos: eventos.filter((e) => e.gravidade === "critico").reduce((s, e) => s + e.min.length, 0),
      minutos_em_viagem: 680,
      eventos_por_hora: Math.round((total / (680 / 60)) * 100) / 100,
    };
  });
  return {
    inicio: agoraMenosMin(minutos),
    fim: agoraMenosMin(0),
    minutos,
    tipos: [
      { cod: 1, nome: "Freada brusca", gravidade: "critico" as const, total: linhas.reduce((s, l) => s + (l.eventos[0]?.min.length ?? 0), 0) },
      { cod: 2, nome: "Aceleração brusca", gravidade: "atencao" as const, total: 8 },
      { cod: 3, nome: "Excesso de velocidade", gravidade: "leve" as const, total: 4 },
    ],
    linhas,
    motoristas: FROTA_F.map((v) => ({ id: v.driverId, nome: v.motorista })),
  };
});
