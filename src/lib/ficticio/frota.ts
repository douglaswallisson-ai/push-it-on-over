/**
 * Cliente fictício — frota: posições, cadastro de veículos, saúde, tracking,
 * camadas do mapa, relevo, manutenção, pneus e câmeras.
 */
import { agoraMenosMin, diaAs, diasAtras, diasEntre, FROTA_F, GRUPO_F, onda, rota, veiculoF } from "./base";

/* ------------------------------- posições ------------------------------- */

rota(/^\/api\/v1\/positions\/?$/, () => ({
  items: FROTA_F.map((v) => ({
    unit_id: v.unit,
    placa: v.placa,
    prefixo: v.prefixo,
    latitude: v.lat,
    longitude: v.lng,
    speed: v.velocidade,
    ignition: v.ignicao,
    address: v.endereco,
    local_time: agoraMenosMin(v.ignicao ? 1 : 180),
    sem_sinal: false,
    categoria_id: 2,
  })),
}));

/* ------------------------- cadastro de veículos ------------------------- */

rota(/^\/api\/v1\/vehicles\/?$/, () => ({
  data: FROTA_F.map((v) => ({
    id: v.unit,
    label: v.placa,
    label2: v.prefixo,
    model: v.modelo,
    vehicle_year: v.ano,
    group_id: GRUPO_F,
    subgroup_id: 990001,
    status: 1,
    max_speed: 90,
    driver_id: v.driverId,
    unit_category_id: 2,
    cost_km: null,
    estado_atual: {
      odom_total: v.odometroKm * 1000,
      odom: v.odometroKm * 1000,
      hourmeter_total: Math.round(v.odometroKm / 38) * 60,
      can_avg_fuel_economy_kmpl: 2.8,
      local_time: agoraMenosMin(v.ignicao ? 1 : 180),
      speed: v.velocidade,
      ignition: v.ignicao,
    },
    equipamento: {
      device_id: 500000 + v.unit,
      identifier: `86${v.unit}001122${String(v.unit).slice(-2)}`,
      modelo: "FMC130",
      operadora: "Vivo",
    },
  })),
  next_cursor: null,
  has_more: false,
  total_returned: FROTA_F.length,
}));

/* ----------------------------- saúde da frota ---------------------------- */

rota(/^\/api\/v1\/fleet-health\/?$/, () => ({
  referencia: diasAtras(0),
  total_unidades: FROTA_F.length,
  unidades_saudaveis: 8,
  unidades_nao_saudaveis: 2,
  percentual_saudavel: 80,
  por_motivo: { "Sem posição há mais de 24 h": 1, "Odômetro travado": 1 },
  nao_saudaveis: [
    { unit_id: 11005, label: "11005", categoria: 2, motivo: "Sem posição há mais de 24 h", valor: null },
    { unit_id: 11455, label: "11455", categoria: 2, motivo: "Odômetro travado", valor: 201774 },
  ],
}));

/* ------------------------------ subgrupos ------------------------------- */

rota(/^\/api\/v1\/subgroups\/?$/, () => [
  { id: 990001, name: "Matriz Contagem", group_id: GRUPO_F, company: "Transportadora Modelo", cnpj: null, client_cod: null, color: null, suspended: false },
  { id: 990002, name: "Filial Uberlândia", group_id: GRUPO_F, company: "Transportadora Modelo", cnpj: null, client_cod: null, color: null, suspended: false },
]);

/* ------------------------------- tracking -------------------------------- */

rota(/^\/api\/v1\/tracking\/?$/, (q) => {
  const v = veiculoF(q.get("unit_id") ?? FROTA_F[0].unit);
  const dia = q.get("operation_date") ?? diasAtras(0);
  // `type` é o enum do front (TipoEventoTracking) — a API real já devolve assim.
  const eventos = [
    { id: 1, type: "ignicao_ligada", timestamp: diaAs(dia, 5, 40), latitude: -19.8889, longitude: -44.0535, speed: 0, address: "Garagem Matriz, Contagem / MG" },
    { id: 2, type: "inicio_viagem", timestamp: diaAs(dia, 5, 52), latitude: -19.8889, longitude: -44.0535, speed: 18, address: "Garagem Matriz, Contagem / MG" },
    { id: 3, type: "parada", timestamp: diaAs(dia, 9, 5), latitude: -20.1446, longitude: -44.2021, speed: 0, address: "Posto BR-040, Itabirito / MG", duration_min: 35 },
    { id: 4, type: "retomada", timestamp: diaAs(dia, 9, 40), latitude: -20.1446, longitude: -44.2021, speed: 22, address: "Posto BR-040, Itabirito / MG" },
    { id: 5, type: "excesso_velocidade", timestamp: diaAs(dia, 11, 22), latitude: -20.6, longitude: -44.6, speed: 94, address: "BR-381, km 520" },
    { id: 6, type: "parada", timestamp: diaAs(dia, 12, 30), latitude: -21.2521, longitude: -44.9989, speed: 0, address: "Cliente — Lavras / MG", duration_min: 80 },
    { id: 7, type: "retomada", timestamp: diaAs(dia, 13, 50), latitude: -21.2521, longitude: -44.9989, speed: 25, address: "Cliente — Lavras / MG" },
    { id: 8, type: "ignicao_desligada", timestamp: diaAs(dia, 18, 45), latitude: v.lat, longitude: v.lng, speed: 0, address: v.endereco },
  ];
  return {
    events: eventos,
    summary: {
      first_ignition: diaAs(dia, 5, 40),
      last_ignition: diaAs(dia, 18, 45),
      minutes_on: 614,
      minutes_moving: 472,
      minutes_idle: 142,
      stops: 2,
      distance_km: 318,
      max_speed: 94,
    },
  };
});

/* --------------------------- camadas do mapa ----------------------------- */

rota(/^\/api\/v1\/mapa\/camadas$/, () => ({
  pois: [
    { id: 1, nome: "Garagem Matriz", lat: -19.8889, lon: -44.0535, raio: 300, cor: "#2E86C1", descricao: "Pátio de Contagem" },
    { id: 2, nome: "Posto credenciado BR-040", lat: -20.1446, lon: -44.2021, raio: 150, cor: "#2E9E4F", descricao: null },
    { id: 3, nome: "Cliente Siderúrgica", lat: -20.3812, lon: -43.5034, raio: 200, cor: "#E8A33A", descricao: "Janela 06:00–18:00" },
  ],
  cercas: [
    {
      id: 10,
      nome: "Área urbana BH — 60 km/h",
      tipo: "poligono" as const,
      cor: "#D2352A",
      raio: null,
      velocidade_max: 60,
      descricao: null,
      lat: null,
      lon: null,
      pontos: [[[-19.85, -44.05], [-19.85, -43.85], [-20.02, -43.85], [-20.02, -44.05]]] as [number, number][][],
    },
  ],
  truncado: false,
}));

/* -------------------------------- relevo --------------------------------- */

const METRICAS = (km: number, fator: number) => ({
  km,
  km_posicoes: km,
  subida_m: Math.round(km * fator),
  descida_m: Math.round(km * fator * 0.96),
  subida_por_100km: Math.round(fator * 100),
  pct_aclive: Math.round(28 + fator),
  pct_declive: Math.round(27 + fator * 0.9),
});

rota(/^\/api\/v1\/relevo\/resumo$/, (q) => {
  const inicio = q.get("start_date") ?? diasAtras(30);
  const fim = q.get("end_date") ?? diasAtras(1);
  const fatores = [11.2, 9.8, 6.4, 12.5, 5.1, 4.2, 7.3, 13.8, 10.4, 5.9];
  const kms = [12840, 11320, 7480, 11180, 3210, 8730, 6120, 9640, 10110, 2890];
  const kml = (f: number) => Math.round((3.4 - f * 0.055) * 100) / 100;
  const dias = diasEntre(inicio, fim, 92);
  return {
    inicio,
    fim,
    calculando: false,
    progresso: 1,
    totais: { ...METRICAS(83520, 8.9), veiculos: FROTA_F.length, kml: 2.86 },
    por_veiculo: FROTA_F.map((v, i) => ({
      ...METRICAS(kms[i], fatores[i]),
      pct_faixa_eco: Math.round(52 - fatores[i]),
      pct_faixa_vermelha: Math.round(3 + fatores[i] * 0.4),
      unit_id: v.unit,
      placa: v.placa,
      kml: kml(fatores[i]),
    })),
    por_motorista: FROTA_F.map((v, i) => ({
      ...METRICAS(kms[i], fatores[i]),
      pct_faixa_eco: Math.round(52 - fatores[i]),
      pct_faixa_vermelha: Math.round(3 + fatores[i] * 0.4),
      driver_id: v.driverId,
      nome: v.motorista,
      kml: kml(fatores[i]),
    })),
    por_dia: dias.map((dia, i) => ({
      ...METRICAS(Math.round(2700 + onda(i, 400)), 8.9 + onda(i, 2.5, 1)),
      pct_faixa_eco: Math.round(44 + onda(i, 5)),
      pct_faixa_vermelha: Math.round(6 + onda(i, 2, 2)),
      dia,
      kml: Math.round((2.86 + onda(i, 0.18, 3)) * 100) / 100,
    })),
    correlacao_kml: -0.62,
    fonte: "exemplo",
  };
});

rota(/^\/api\/v1\/relevo\/trajeto$/, (q) => {
  const v = veiculoF(q.get("unit_id") ?? FROTA_F[0].unit);
  const dia = q.get("dia") ?? diasAtras(0);
  const N = 140;
  const kmTotal = 318;
  const pontos = Array.from({ length: N }, (_, i) => {
    const frac = i / (N - 1);
    const h = 6 + frac * 12;
    const elev = Math.round(820 + 180 * Math.sin(frac * 6.5) + 90 * Math.sin(frac * 17 + 1));
    return {
      hora: diaAs(dia, Math.floor(h), Math.round((h % 1) * 60)),
      km: Math.round(frac * kmTotal * 10) / 10,
      elevacao: elev,
      altitude_gps: elev + 6,
      velocidade: i % 20 === 0 ? 0 : Math.round(62 + onda(i, 16)),
      rpm: Math.round(1250 + onda(i, 180, 2)),
      lat: -19.89 - frac * 1.35,
      lon: -44.05 - frac * 0.9,
    };
  });
  return {
    unit_id: v.unit,
    dia,
    altitude_do_equipamento: false,
    pontos,
    eventos: [
      { hora: diaAs(dia, 11, 22), tipo: "freada", evento: "Freada brusca", lat: -20.6, lon: -44.6, velocidade: 74, km: 152.4, elevacao: 940 },
      { hora: diaAs(dia, 14, 5), tipo: "velocidade_seco", evento: "Excesso de velocidade", lat: -20.9, lon: -44.8, velocidade: 94, km: 231.0, elevacao: 870 },
    ],
    resumo: { ...METRICAS(kmTotal, 9.4), elevacao_min: 742, elevacao_max: 1088 },
  };
});

/* ------------------------------ manutenção ------------------------------- */

const ITENS_PLANO = [
  { servico: "Troca de óleo do motor", km: 30000, dias: 180, horas: null },
  { servico: "Filtro de combustível", km: 30000, dias: 180, horas: null },
  { servico: "Revisão do sistema de freios", km: 60000, dias: 365, horas: null },
  { servico: "Alinhamento e balanceamento", km: 40000, dias: null, horas: null },
];

rota(/^\/api\/v1\/manutencao\/painel$/, () => {
  const situacoes = ["em_dia", "em_dia", "vencido", "em_dia", "vence_em_breve", "em_dia", "em_dia", "vencido", "em_dia", "sem_registro"] as const;
  const veiculos = FROTA_F.map((v, i) => {
    const sit = situacoes[i];
    const itens = ITENS_PLANO.map((it, j) => ({
      servico: it.servico,
      intervalo_km: it.km,
      intervalo_dias: it.dias,
      intervalo_horas: null,
      falta_horas: null,
      proximo_horimetro_h: null,
      ultimo: j === 0 && sit === "sem_registro" ? null : { data: diasAtras(40 + i * 9 + j * 11), odometro_km: v.odometroKm - 12000 - j * 4000, horimetro_h: null },
      situacao: (j === 0 ? sit : "em_dia") as typeof sit,
      falta_km: j === 0 ? (sit === "vencido" ? -1800 : sit === "vence_em_breve" ? 1400 : 14200) : 21000 + j * 3000,
      falta_dias: j === 0 ? (sit === "vencido" ? -12 : sit === "vence_em_breve" ? 9 : 96) : 120,
      proximo_km: v.odometroKm + (j === 0 && sit === "vencido" ? -1800 : 9000 + j * 4000),
      proxima_data: diasAtras(j === 0 && sit === "vencido" ? 12 : -(30 + j * 30)),
    }));
    return {
      unit_id: v.unit,
      placa: v.placa,
      prefixo: v.prefixo,
      modelo: v.modelo,
      ano: String(v.ano),
      categoria_id: 2,
      categoria: "Caminhão",
      odometro_km: v.odometroKm,
      odometro_travado: v.unit === 11455,
      horimetro_h: Math.round(v.odometroKm / 38),
      ultimo_sinal: agoraMenosMin(v.ignicao ? 2 : 200),
      sinais: {
        temp: v.ignicao ? 88 + (i % 4) : null,
        oleo: v.ignicao ? 4.2 : null,
        voltage: 27.6,
        arla: 62 - i * 3,
        combustivel: 58 + (i % 30),
        ar_freio: 8.4,
        rpm: v.ignicao ? 1180 : 0,
        v_ligado: 27.9,
        v_repouso: 24.8,
      },
      plano: { id: 1, nome: "Plano padrão caminhões", escopo: "categoria" },
      itens,
      vencidos: sit === "vencido" ? 1 : 0,
      vencendo: sit === "vence_em_breve" ? 1 : 0,
      sem_registro: sit === "sem_registro" ? 1 : 0,
      alertas:
        v.unit === 11275
          ? [{ chave: "temp", titulo: "Temperatura do motor subindo", nivel: "critico" as const, valor: "98 °C", detalhe: "Mediana de 24 h acima do limite do fabricante.", acao: "Recolher para inspeção do arrefecimento." }]
          : v.unit === 11455
            ? [{ chave: "odometro", titulo: "Odômetro travado", nivel: "atencao" as const, valor: "201.774 km", detalhe: "Mesma leitura há 18 dias.", acao: "Verificar o equipamento na próxima parada." }]
            : [],
      sinais_suspeitos: v.unit === 11505 ? [{ sinal: "arla", titulo: "Nível de ARLA saltando", detalhe: "90 → 5 → 88% em 3 minutos: comportamento de sensor, não de consumo.", acao: "Abrir OS de troca do sensor." }] : [],
      ordens_abertas: v.unit === 11275 || v.unit === 11509 ? 1 : 0,
      alertas_com_os: v.unit === 11275 ? ["temp"] : [],
    };
  });
  return {
    totais: {
      veiculos: FROTA_F.length,
      odometro_travado: 1,
      com_plano: FROTA_F.length,
      itens_vencidos: 2,
      veiculos_com_vencido: 2,
      itens_vencendo: 1,
      alertas_criticos: 1,
      alertas: 2,
      sinais_suspeitos: 1,
      ordens_abertas: 2,
    },
    limites: { temp: 95, oleo: 2.5, voltage_min: 24 },
    veiculos,
  };
});

rota(/^\/api\/v1\/manutencao\/planos$/, () => [
  { id: 1, group_id: GRUPO_F, nome: "Plano padrão caminhões", escopo: "categoria", alvo: "Caminhão", itens: ITENS_PLANO },
  { id: 2, group_id: GRUPO_F, nome: "Plano Volvo FH", escopo: "modelo", alvo: "Volvo FH", itens: ITENS_PLANO.slice(0, 2) },
]);

rota(/^\/api\/v1\/manutencao\/modelos-plano$/, () => [
  { id: "caminhao-diesel", nome: "Caminhão diesel (padrão de mercado)", categorias: [2], itens: ITENS_PLANO },
]);

rota(/^\/api\/v1\/manutencao\/ordens$/, () => [
  { id: 101, group_id: GRUPO_F, unit_id: 11275, tipo: "corretiva", titulo: "Inspecionar arrefecimento", descricao: "Temperatura do motor subindo há 3 dias; passou de 98 °C.", prioridade: "critica", status: "aberta", origem: "alerta", aberta_em: agoraMenosMin(60 * 5), concluida_em: null, custo: null, responsavel: "Oficina própria", historico: [{ em: agoraMenosMin(60 * 5), por: null, status: "aberta", nota: "Aberta a partir do alerta de temperatura." }] },
  { id: 102, group_id: GRUPO_F, unit_id: 11509, tipo: "preventiva", titulo: "Troca de óleo do motor", descricao: null, prioridade: "media", status: "em_andamento", origem: "plano", aberta_em: agoraMenosMin(60 * 28), concluida_em: null, custo: 1850, responsavel: "Oficina própria", historico: [] },
  { id: 103, group_id: GRUPO_F, unit_id: 11505, tipo: "corretiva", titulo: "Trocar sensor de nível do ARLA", descricao: "Leituras saltando (90 → 5 → 88%).", prioridade: "alta", status: "aguardando_peca", origem: "alerta", aberta_em: agoraMenosMin(60 * 50), concluida_em: null, custo: 420, responsavel: "Concessionária", historico: [] },
  { id: 104, group_id: GRUPO_F, unit_id: 11596, tipo: "preventiva", titulo: "Revisão do sistema de freios", descricao: null, prioridade: "media", status: "concluida", origem: "plano", aberta_em: agoraMenosMin(60 * 24 * 9), concluida_em: agoraMenosMin(60 * 24 * 7), custo: 3200, responsavel: "Oficina própria", historico: [] },
]);

rota(/^\/api\/v1\/manutencao\/servicos$/, (q) => {
  const v = veiculoF(q.get("unit_id") ?? FROTA_F[0].unit);
  return [
    { id: 1, servico: "Troca de óleo do motor", data: diasAtras(52), odometro_km: v.odometroKm - 14200, custo: 1850, oficina: "Oficina própria", obs: null },
    { id: 2, servico: "Filtro de combustível", data: diasAtras(52), odometro_km: v.odometroKm - 14200, custo: 390, oficina: "Oficina própria", obs: null },
    { id: 3, servico: "Revisão do sistema de freios", data: diasAtras(130), odometro_km: v.odometroKm - 38000, custo: 3200, oficina: "Concessionária", obs: "Troca de lonas dianteiras." },
  ];
});

/* --------------------------------- pneus --------------------------------- */

const POSICOES_6X2 = [
  { chave: "del_esq", rotulo: "Dianteiro esquerdo" },
  { chave: "del_dir", rotulo: "Dianteiro direito" },
  { chave: "tra1_esq_ext", rotulo: "1º eixo traseiro esq. externo" },
  { chave: "tra1_esq_int", rotulo: "1º eixo traseiro esq. interno" },
  { chave: "tra1_dir_ext", rotulo: "1º eixo traseiro dir. externo" },
  { chave: "tra1_dir_int", rotulo: "1º eixo traseiro dir. interno" },
];

const PNEU = (i: number, extra: Partial<Record<string, unknown>>) => ({
  id: 200 + i,
  group_id: GRUPO_F,
  fogo: `F-${String(101 + i)}`,
  marca: ["Michelin", "Bridgestone", "Pirelli"][i % 3],
  modelo: ["X Multi Z", "R268", "FG85"][i % 3],
  medida: "295/80 R22.5",
  compra_em: diasAtras(400 - i * 20),
  preco: 3350 + (i % 3) * 180,
  fornecedor: "Rede Pneus BH",
  nota_fiscal: `NF-${8200 + i}`,
  status: "montado",
  status_rotulo: "Montado",
  vida: 1 + (i % 3),
  recapagens: i % 3,
  km_total: 48000 + i * 9500,
  km_medido: 48000 + i * 9500,
  km_informado: 0,
  km_inconsistente: false,
  km_desatualizado: i === 7,
  fonte_km: "telemetria",
  km_veiculo_lido_em: agoraMenosMin(90),
  placa: FROTA_F[i % FROTA_F.length].placa,
  unit_id: FROTA_F[i % FROTA_F.length].unit,
  posicao: POSICOES_6X2[i % POSICOES_6X2.length].chave,
  posicao_rotulo: POSICOES_6X2[i % POSICOES_6X2.length].rotulo,
  custo_acumulado: 3350 + (i % 3) * 980,
  preco_informado: true,
  servico: null,
  ...extra,
});

const PNEUS_F = [
  ...Array.from({ length: 10 }, (_, i) => PNEU(i, {})),
  PNEU(10, { status: "recapagem", status_rotulo: "Em recapagem", placa: null, unit_id: null, posicao: null, posicao_rotulo: null, servico: { id: 1, tipo: "recapagem", numero: 1, fornecedor: "Recapadora Minas", enviado_em: diasAtras(9), prazo_dias: 15, banda: "XDN2", custo_previsto: 980, retorno_em: null, custo: null, resultado: null, garantia: null, dias_fora: 9, atrasado: false } }),
  PNEU(11, { status: "estoque", status_rotulo: "Em estoque", placa: null, unit_id: null, posicao: null, posicao_rotulo: null, km_total: 0, km_medido: 0, vida: 1, recapagens: 0, custo_acumulado: 3350 }),
];

rota(/^\/api\/v1\/pneus$/, () => ({
  pneus: PNEUS_F,
  motivos_saida: ["Desgaste total", "Avaria irreparável", "Garantia"],
  tipos_ocorrencia: ["Furo", "Corte na banda", "Desgaste irregular"],
  resultados_ocorrencia: ["Reparado", "Enviado para recapagem", "Descartado"],
  modelos_eixos: [{ chave: "6x2", rotulo: "Caminhão 6×2", posicoes: POSICOES_6X2 }],
  sugestoes: { marca: ["Michelin", "Bridgestone", "Pirelli"], medida: ["295/80 R22.5"], fornecedor: ["Rede Pneus BH", "Recapadora Minas"] },
}));

rota(/^\/api\/v1\/pneus\/veiculos\/\d+$/, (_q, caminho) => {
  const unit = Number(caminho.split("/").pop());
  const v = veiculoF(unit);
  const doVeiculo = PNEUS_F.filter((p) => p.unit_id === unit);
  return {
    veiculo: { unit_id: v.unit, placa: v.placa, prefixo: v.prefixo, km: v.odometroKm, lido_em: agoraMenosMin(90), fonte_km: "telemetria", modelo_eixos: "6x2" },
    posicoes: POSICOES_6X2.map((p) => ({ ...p, pneu: doVeiculo.find((x) => x.posicao === p.chave) ?? null })),
    sem_posicao_no_modelo: [],
  };
});

rota(/^\/api\/v1\/pneus\/veiculos$/, () => ({
  veiculos: FROTA_F.map((v) => ({ unit_id: v.unit, placa: v.placa, prefixo: v.prefixo, km: v.odometroKm, lido_em: agoraMenosMin(90), fonte_km: "telemetria", modelo_eixos: "6x2" })),
}));

rota(/^\/api\/v1\/pneus\/config$/, () => ({ limite_recapagens: 2 }));

rota(/^\/api\/v1\/pneus\/km-do-veiculo$/, (q) => ({ km: veiculoF(q.get("unit_id") ?? 0).odometroKm, fonte: "telemetria", historico: false }));

rota(/^\/api\/v1\/pneus\/\d+$/, (_q, caminho) => {
  const id = Number(caminho.split("/").pop());
  const pneu = PNEUS_F.find((p) => p.id === id) ?? PNEUS_F[0];
  return {
    pneu,
    vidas: Array.from({ length: pneu.vida as number }, (_, i) => ({
      vida: i + 1,
      rotulo: i === 0 ? "Novo" : `${i}ª recapagem`,
      km: Math.round((pneu.km_total as number) / (pneu.vida as number)),
      montagens: 1 + i,
      ocorrencias: i,
      custo: i === 0 ? (pneu.preco as number) : 980,
      inicio: diasAtras(400 - i * 150),
      atual: i === (pneu.vida as number) - 1,
    })),
    km_medio_por_vida: Math.round((pneu.km_total as number) / (pneu.vida as number)),
    servicos: pneu.servico ? [pneu.servico] : [],
    limite_recapagens: 2,
    limite_atingido: (pneu.recapagens as number) >= 2,
    eventos: [
      { id: 1, vida: 1, tipo: "compra", em: pneu.compra_em as string, custo: pneu.preco as number, dados: { fornecedor: "Rede Pneus BH" }, registrado_por: "Demonstração SS", registrado_em: pneu.compra_em as string },
      { id: 2, vida: 1, tipo: "montagem", em: diasAtras(380), custo: null, dados: { placa: pneu.placa ?? "—", posicao: pneu.posicao_rotulo ?? "—" }, registrado_por: "Demonstração SS", registrado_em: diasAtras(380) },
    ],
  };
});

/* -------------------------------- câmeras -------------------------------- */

rota(/^\/api\/v1\/cameras\/veiculos$/, () => ({
  veiculos: FROTA_F.slice(0, 6).map((v, i) => ({
    unit_id: v.unit,
    placa: v.placa,
    prefixo: v.prefixo,
    codigo: `CAM-${v.unit}`,
    modelo_id: 1,
    modelo: "JC450",
    ultima_posicao: agoraMenosMin(v.ignicao ? 1 : 180),
    velocidade: v.velocidade,
    ignicao: v.ignicao,
    latitude: v.lat,
    longitude: v.lng,
    endereco: v.endereco,
    motorista: v.motorista,
    ponto: null,
    cerca: null,
    integracao: "jimi" as const,
    ao_vivo: i < 4,
    online: v.ignicao,
  })),
  canais: 4,
  configurado: { jimi: true, hikvision: false },
  avisos: ["Demonstração: o vídeo ao vivo não abre no cliente fictício."],
}));

/* --------------------------- vídeo (ocorrências) -------------------------- */

rota(/^\/api\/v1\/video\/occurrences$/, () => ({
  items: [
    { id: 1, vehicle_id: 11107, vehicle_label: "QHH1360", vehicle_prefix: "11107", event_type: "fadiga", category: "dms", severity: "alta", timestamp: agoraMenosMin(42), description: "Sinal de fadiga do motorista", data: { speed: 78 }, has_clip: true, acknowledged: false },
    { id: 2, vehicle_id: 11096, vehicle_label: "TPA1106", vehicle_prefix: "11096", event_type: "celular", category: "dms", severity: "alta", timestamp: agoraMenosMin(95), description: "Uso de celular ao volante", data: { speed: 64 }, has_clip: true, acknowledged: false },
    { id: 3, vehicle_id: 11278, vehicle_label: "SXD1J61", vehicle_prefix: "11278", event_type: "colisao_frontal", category: "adas", severity: "media", timestamp: agoraMenosMin(170), description: "Alerta de colisão frontal", data: { speed: 71 }, has_clip: true, acknowledged: true },
    { id: 4, vehicle_id: 11589, vehicle_label: "JBE6H85", vehicle_prefix: "11589", event_type: "camera_offline", category: "equipment", severity: "baixa", timestamp: agoraMenosMin(60 * 26), description: "Câmera do salão sem sinal", data: {}, has_clip: false, acknowledged: false },
  ],
  summary: { total: 4, pending: 3, dms: 2, adas: 1, equipment: 1 },
}));

/* --------------------- motoristas, linhas e equipamentos ------------------- */

rota(/^\/api\/v1\/drivers\/?$/, () => ({
  data: FROTA_F.map((v, i) => ({
    id: v.driverId,
    name: v.motorista,
    email: null,
    phone: null,
    cpf: null,
    matricula: String(3000 + i + 1),
    cnh: String(43210000000 + v.driverId),
    cnh_category: "E",
    cnh_validate: diasAtras(-(200 + i * 90)),
    group_id: 99000,
    subgroup_id: v.unit === 11589 ? 990002 : 990001,
    status: 1,
  })),
  next_cursor: null,
  has_more: false,
  total_returned: FROTA_F.length,
}));

rota(/^\/api\/v1\/bus-lines\/?$/, () => ({
  items: [
    { id: 9101, name: "101", description: "Contagem × Centro BH", group_id: 99000, status: 1, circular: false, km: 17.8, shift_count: 36 },
    { id: 9102, name: "102", description: "Eldorado × Savassi", group_id: 99000, status: 1, circular: false, km: 14.2, shift_count: 30 },
    { id: 9103, name: "205", description: "Betim × Barreiro", group_id: 99000, status: 1, circular: false, km: 21.5, shift_count: 20 },
  ],
  total: 3,
}));

rota(/^\/api\/v1\/video\/devices$/, () =>
  FROTA_F.slice(0, 6).map((v, i) => ({
    id: 70000 + i,
    serial: `JC450-86${v.unit}`,
    model: "JC450",
    vehicle_id: v.unit,
    vehicle_label: v.placa,
    vehicle_prefix: v.prefixo,
    online: v.ignicao,
    last_communication: agoraMenosMin(v.ignicao ? 1 : 180),
    channels: 4,
  })),
);

rota(/^\/api\/v1\/device-associations\/?$/, () => ({
  data: FROTA_F.map((v, i) => ({
    id: 60000 + i,
    unit_id: v.unit,
    device_id: 80000 + i,
    identifier: `86${v.unit}0123456${i}`,
    modelo: "FMC130",
    operadora: "Vivo",
    placa: v.placa,
    prefixo: v.prefixo,
    desde: diasAtras(400 + i * 30),
  })),
  next_cursor: null,
  has_more: false,
  total_returned: FROTA_F.length,
}));

rota(/^\/api\/v1\/video-device-associations\/?$/, () => ({
  data: FROTA_F.slice(0, 6).map((v, i) => ({
    id: 70000 + i,
    unit_id: v.unit,
    device_serial: `JC450-86${v.unit}`,
    modelo: "JC450",
    placa: v.placa,
    prefixo: v.prefixo,
    desde: diasAtras(300 + i * 20),
  })),
  next_cursor: null,
  has_more: false,
  total_returned: 6,
}));
