/**
 * Cliente fictício — CCO (painel, turno, indicadores), notificações, módulos
 * do cliente, cadastros, combustível e multas.
 */
import { agoraMenosMin, diasAtras, FROTA_F, GRUPO_F, onda, rota, veiculoF } from "./base";

/* -------------------------------- painel CCO ------------------------------- */

const corDe = (v: (typeof FROTA_F)[number]) =>
  v.unit === 11275 ? "vermelho" : !v.ignicao ? "cinza" : v.velocidade === 0 ? "amarelo" : "verde";

rota(/^\/api\/v1\/cco\/painel$/, (q) => ({
  veiculos: FROTA_F.map((v) => ({
    id: v.unit,
    placa: v.placa,
    prefixo: v.prefixo,
    descricao: v.modelo,
    empresa: "Transportadora Modelo",
    group_id: GRUPO_F,
    tipo: "caminhao",
    lat: v.lat,
    lng: v.lng,
    ignicao: v.ignicao,
    velocidade: v.velocidade,
    rpm: v.ignicao ? (v.velocidade > 0 ? 1450 : 720) : null,
    faixa: v.ignicao ? (v.velocidade > 0 ? "Verde" : "Parado com motor ligado") : null,
    altitude: 860,
    temperatura: v.unit === 11275 ? 104 : v.ignicao ? 88 : null,
    combustivel: 40 + (v.unit % 50),
    motorista: v.ignicao ? v.motorista : null,
    endereco: v.endereco,
    cidade: v.cidade,
    uf: "MG",
    bairro: null,
    ultima_comunicacao: agoraMenosMin(v.unit === 11005 ? 60 * 30 : 1),
    comunicando: v.unit !== 11005,
    tem_camera: [11596, 11278, 11275, 11107, 11589, 11509].includes(v.unit),
    cor: corDe(v),
    garagem_id: v.unit === 11589 ? 990002 : 990001,
    garagem: v.unit === 11589 ? "Filial Uberlândia" : "Matriz Contagem",
    marcadores: v.unit === 11275 ? { manutencao: "critico" } : v.unit === 11455 ? { manutencao: "moderado" } : {},
  })),
  avisos: [
    { id: "av-1", unit_id: 11275, nome: "Temperatura do motor alta", fonte: "manutencao", gravidade: "critico", quantidade: 1, ultimo: agoraMenosMin(12), detalhe: "Arrefecimento a 104 °C parado na Av. do Contorno. OS 101 aberta.", itens: undefined },
    { id: "av-2", unit_id: 11096, nome: "Velocidade excessiva", fonte: "seguranca", gravidade: "critico", quantidade: 2, ultimo: agoraMenosMin(11), detalhe: "94 km/h em trecho de 80 na BR-040." },
    { id: "av-3", unit_id: 11107, nome: "Freada brusca", fonte: "seguranca", gravidade: "moderado", quantidade: 1, ultimo: agoraMenosMin(4), detalhe: "Freada brusca a 78 km/h na BR-265." },
    { id: "av-4", unit_id: 11005, nome: "Sem comunicação", fonte: "equipamento", gravidade: "moderado", quantidade: 1, ultimo: agoraMenosMin(60 * 30), detalhe: "Sem posição há 30 h. Último sinal na garagem de Contagem.", sem_cor: true },
    { id: "av-5", unit_id: 11278, nome: "Fadiga ao volante (câmera)", fonte: "camera", gravidade: "critico", quantidade: 1, ultimo: agoraMenosMin(28), detalhe: "Olhos fechados por 2 s detectados pela câmera do motorista." },
    { id: "av-6", unit_id: 11455, nome: "Odômetro travado", fonte: "equipamento", gravidade: "moderado", quantidade: 1, ultimo: agoraMenosMin(60 * 5), detalhe: "Odômetro parado em 201.774 km há 3 dias.", sem_cor: true },
  ],
  avisos_total: 6,
  manutencao_disponivel: true,
  janela_horas: Number(q.get("horas") ?? 24),
  atualizado_em: agoraMenosMin(0),
}));

rota(/^\/api\/v1\/cco\/veiculo\/\d+$/, (_q, caminho) => {
  const unit = Number(caminho.split("/").pop());
  const v = veiculoF(unit);
  return { consumo_lh: v.ignicao ? (v.velocidade > 0 ? 18.4 : 2.1) : null, consumo_minutos: v.ignicao ? 12 : null };
});

rota(/^\/api\/v1\/cco\/posicao\/\d+$/, (_q, caminho) => {
  const unit = Number(caminho.split("/").pop());
  const v = veiculoF(unit);
  return {
    local_time: agoraMenosMin(0),
    lat: v.lat,
    lng: v.lng,
    rumo: (unit * 37) % 360,
    ignicao: v.ignicao,
    velocidade: v.velocidade,
    endereco: v.endereco,
  };
});

rota(/^\/api\/v1\/cco\/turno$/, () => ({
  data: [
    { em: agoraMenosMin(35), situacao: "tratado", por: "Operador CCO (exemplo)", nota: "Motorista orientado por telefone; velocidade normalizada.", aviso: "Velocidade excessiva", unit_id: 11096, veiculo: "11096", placa: "TPA1106" },
    { em: agoraMenosMin(90), situacao: "visto", por: "Operador CCO (exemplo)", nota: null, aviso: "Freada brusca", unit_id: 11107, veiculo: "11107", placa: "QHH1360" },
    { em: agoraMenosMin(150), situacao: "tratado", por: "Operador CCO (exemplo)", nota: "OS 101 aberta com a manutenção.", aviso: "Temperatura do motor alta", unit_id: 11275, veiculo: "11275", placa: "EBZ3590" },
  ],
}));

rota(/^\/api\/v1\/cco\/contorno$/, (q) => ({
  ibge_id: 3118601,
  nome: q.get("cidade") ?? "Contagem",
  uf: q.get("uf") ?? "MG",
  poligonos: [[
    [-19.8, -44.16], [-19.78, -44.05], [-19.82, -43.98], [-19.9, -43.96],
    [-19.98, -44.0], [-20.0, -44.1], [-19.94, -44.18], [-19.86, -44.2], [-19.8, -44.16],
  ] as [number, number][]],
  caixa: [-20.0, -44.2, -19.78, -43.96],
}));

const diaIndicador = (diasAntes: number, fator: number) => {
  const d = new Date();
  d.setDate(d.getDate() - diasAntes);
  return {
    dia: d.toISOString().slice(0, 10),
    dia_semana: d.toLocaleDateString("pt-BR", { weekday: "long" }),
    feriado: null,
    veiculos: 9,
    km: Math.round(1840 * fator),
    litros: Math.round(655 * fator),
    kml: Math.round((2.81 + diasAntes * 0.02) * 100) / 100,
    ocioso_pct: Math.round((18.2 + diasAntes * 0.9) * 10) / 10,
    freadas: Math.round(21 * fator),
    aceleracoes: Math.round(14 * fator),
    excesso_velocidade: Math.round(6 * fator),
    fadiga: diasAntes === 0 ? 1 : 0,
  };
};

rota(/^\/api\/v1\/cco\/indicadores$/, () => ({
  corte: agoraMenosMin(0),
  comparativo: { hoje: diaIndicador(0, 1), ontem: diaIndicador(1, 1.04), semana_passada: diaIndicador(7, 0.97) },
  pontualidade: { adiantado: 4, no_horario: 38, atrasado: 5, total: 47, linhas: 3, linhas_em_operacao: 3, pct: 80.9, criterio: "saída da viagem até 3 min antes ou 7 min depois do programado" },
  fonte: "exemplo",
  atualizado_em: agoraMenosMin(0),
}));

/* ------------------------- módulos e logo do cliente ----------------------- */

rota(/^\/api\/v1\/cliente\/modulos$/, () => ({ urbano: true, fretamento: true }));
rota(/^\/api\/v1\/cliente\/logo$/, () => ({ logo: null }));

// Lista de empresas. Só é consultada aqui quando NÃO há API configurada (com
// API, `lib/api.ts` deixa /groups/ passar direto para o servidor). Vazia: o
// OrgSwitcher anexa a Transportadora Modelo por conta própria.
rota(/^\/api\/v1\/groups\/$/, () => []);
rota(/^\/api\/v1\/areas-risco$/, () => ({ data: [] }));

/* -------------------------------- notificações ----------------------------- */

const NOTIFS = [
  { chave: "n-1", patamar: "critico", unit: 11275, titulo: "Temperatura do motor alta", detalhe: "104 °C parado na Av. do Contorno — OS 101 aberta", fonte: "manutencao", gravidade: "critico" as const, min: 12, imediata: true },
  { chave: "n-2", patamar: "critico", unit: 11278, titulo: "Fadiga ao volante", detalhe: "Câmera do motorista detectou olhos fechados por 2 s", fonte: "camera", gravidade: "critico" as const, min: 28, imediata: true },
  { chave: "n-3", patamar: "moderado", unit: 11096, titulo: "Velocidade excessiva", detalhe: "94 km/h em trecho de 80 na BR-040", fonte: "seguranca", gravidade: "moderado" as const, min: 11, imediata: false },
  { chave: "n-4", patamar: "moderado", unit: 11005, titulo: "Sem comunicação", detalhe: "Sem posição há 30 h na garagem de Contagem", fonte: "equipamento", gravidade: "moderado" as const, min: 60 * 30, imediata: false },
];

rota(/^\/api\/v1\/notificacoes\/preferencias$/, () => ({
  preferencias: [
    { fonte: "seguranca", rotulo: "Segurança (alarmes de condução)", gravidade: "critico", modo: "imediato", padrao: "imediato" },
    { fonte: "camera", rotulo: "Videotelemetria (câmeras)", gravidade: "critico", modo: "imediato", padrao: "imediato" },
    { fonte: "manutencao", rotulo: "Manutenção", gravidade: "critico", modo: "imediato", padrao: "imediato" },
    { fonte: "equipamento", rotulo: "Equipamentos (rastreador)", gravidade: "moderado", modo: "resumo", padrao: "resumo" },
    { fonte: "operacao", rotulo: "Operação (viagens)", gravidade: "moderado", modo: "resumo", padrao: "resumo" },
  ],
  observacao: "Cliente fictício: preferências de exemplo, nada é gravado.",
}));

rota(/^\/api\/v1\/notificacoes$/, () => {
  const item = (n: (typeof NOTIFS)[number]) => {
    const v = veiculoF(n.unit);
    return {
      chave: n.chave,
      patamar: n.patamar,
      unit_id: n.unit,
      veiculo: v.prefixo,
      placa: v.placa,
      titulo: n.titulo,
      detalhe: n.detalhe,
      fonte: n.fonte,
      gravidade: n.gravidade,
      quantidade: 1,
      reincidente: false,
      modo: n.imediata ? ("imediato" as const) : ("resumo" as const),
      prioridade: n.gravidade === "critico" ? 1 : 2,
      desde: agoraMenosMin(n.min),
      lida: false,
    };
  };
  return {
    precisa_empresa: false,
    imediatas: NOTIFS.filter((n) => n.imediata).map(item),
    nao_lidas: NOTIFS.length,
    resumo: [
      { fonte: "seguranca", rotulo: "Segurança", total: 1, criticos: 0 },
      { fonte: "equipamento", rotulo: "Equipamentos", total: 1, criticos: 0 },
    ],
    resumo_itens: NOTIFS.filter((n) => !n.imediata).map(item),
    canal: "plataforma",
    atualizado_em: agoraMenosMin(0),
  };
});

/* --------------------------------- cadastros ------------------------------- */

rota(/^\/api\/v1\/cadastros\/opcoes\/todas$/, () => ({
  subgrupos: [
    { id: 990001, nome: "Matriz Contagem" },
    { id: 990002, nome: "Filial Uberlândia" },
  ],
  tipos_veiculo: [{ id: 2, nome: "Caminhão" }, { id: 3, nome: "Ônibus" }],
  categorias: [{ id: 21, nome: "Cavalo mecânico", tipo_id: 2 }, { id: 22, nome: "Truck", tipo_id: 2 }],
  motoristas: FROTA_F.map((v) => ({ id: v.driverId, nome: v.motorista })),
  fabricantes: [{ id: 1, nome: "Volvo" }, { id: 2, nome: "Scania" }, { id: 3, nome: "Mercedes-Benz" }],
  modelos: [
    { id: 11, nome: "FH 540", fabricante_id: 1 },
    { id: 12, nome: "R 450", fabricante_id: 2 },
    { id: 13, nome: "Actros 2651", fabricante_id: 3 },
  ],
  produtos: [{ id: 1, nome: "Rastreador FMC130", codigo: "FMC130" }],
  operadoras: ["Vivo", "Claro", "TIM"],
  motivos_remocao: [{ id: 1, nome: "Venda do veículo" }, { id: 2, nome: "Troca de equipamento" }],
  categorias_cerca: [{ id: 1, nome: "Área de risco" }, { id: 2, nome: "Cliente" }],
  categorias_poi: [{ id: 1, nome: "Posto" }, { id: 2, nome: "Garagem" }],
  parametros_alarme: [{ id: 1, nome: "Velocidade máxima", tipo_id: 1, operadores: ">", nomes_operadores: "maior que" }],
  eventos: [{ id: 1, nome: "Freada brusca" }, { id: 2, nome: "Velocidade excessiva" }],
  modalidades_linha: [{ id: 1, nome: "Urbana" }, { id: 2, nome: "Fretamento" }],
  veiculos: FROTA_F.map((v) => ({ id: v.unit, nome: `${v.prefixo} · ${v.placa}` })),
  dispositivos: FROTA_F.map((v, i) => ({ id: 80000 + i, nome: `FMC130 nº 86${v.unit}01`, placa: v.placa })),
  centros_custo: [{ id: 1, nome: "Planta Betim" }, { id: 2, nome: "Administrativo" }],
  turnos: [{ id: 1, nome: "1º turno (06:00–14:20)" }, { id: 2, nome: "2º turno (14:20–22:40)" }],
  linhas: [{ id: 9101, nome: "101 — Contagem × Centro BH" }, { id: 9102, nome: "F-12 — Fretamento Planta Betim" }],
  account_id: GRUPO_F,
}));

rota(/^\/api\/v1\/cadastros\/[a-z_]+$/, (_q, caminho) => {
  const tipo = caminho.split("/").pop() ?? "";
  const linhas: Record<string, unknown>[] =
    tipo === "veiculo"
      ? FROTA_F.map((v) => ({
          id: String(v.unit),
          placa: v.placa,
          prefixo: v.prefixo,
          modelo: v.modelo,
          subgrupo: v.unit === 11589 ? "Filial Uberlândia" : "Matriz Contagem",
          tipo: "Caminhão",
          ano: 2019 + (v.unit % 5),
        }))
      : tipo === "usuario" || tipo === "passageiro"
        ? FROTA_F.slice(0, 6).map((v, i) => ({ id: String(100 + i), nome: v.motorista, email: null, matricula: String(24000 + i) }))
        : tipo === "subgrupo" || tipo === "garagem"
          ? [
              { id: "990001", nome: "Matriz Contagem" },
              { id: "990002", nome: "Filial Uberlândia" },
            ]
          : tipo === "linha"
            ? [
                { id: "9101", codigo: "101", nome: "Contagem × Centro BH", modalidade: "Urbana" },
                { id: "9102", codigo: "F-12", nome: "Fretamento Planta Betim", modalidade: "Fretamento" },
              ]
            : [];
  return {
    data: linhas.map((l) => ({ ...l, origem_id: Number(l.id), origem: "banco", provisorio: false })),
    total: linhas.length,
    provisorios: 0,
  };
});

/* -------------------------------- combustível ------------------------------ */

const POSTO_INTERNO = { id: 1, name: "Bomba interna — Garagem Contagem", cnpj: null };
const PRECO = 6.02;

function resumoCombustivel(v: (typeof FROTA_F)[number], i: number) {
  const kml = Math.round((2.4 + onda(i, 0.5)) * 100) / 100;
  const litros = Math.round(2600 - i * 140);
  const km = Math.round(litros * kml);
  const alerta = i === 3;
  const foraFaixa = i === 8;
  return {
    unitId: v.unit,
    vehicle: { id: v.unit, plate: v.placa, fleetNumber: v.prefixo, groupName: "Transportadora Modelo", subgroupId: v.unit === 11589 ? 990002 : 990001, subgroupName: v.unit === 11589 ? "Filial Uberlândia" : "Matriz Contagem" },
    plate: v.placa,
    fleetNumber: v.prefixo,
    subgroupName: v.unit === 11589 ? "Filial Uberlândia" : "Matriz Contagem",
    fuelTypeId: 1,
    tankCapacityL: 600,
    expectedKmL: { min: 2.3, max: 3.2 },
    consumptionStatus: foraFaixa ? ("below" as const) : kml < 2.5 ? ("slightly_below" as const) : ("ok" as const),
    supplies: 9 - (i % 3),
    liters: litros,
    litersArla: Math.round(litros * 0.05),
    spent: Math.round(litros * PRECO),
    kmDriven: km,
    kmPerLiter: foraFaixa ? 2.05 : kml,
    costPerKm: Math.round((PRECO / kml) * 100) / 100,
    openAlerts: { error: alerta ? 1 : 0, warn: i % 4 === 0 ? 1 : 0, info: 0 },
    lastSupply: { at: agoraMenosMin(60 * (6 + i * 5)), km: v.odometroKm - 40 },
  };
}

rota(/^\/api\/v1\/combustivel\/catalogo$/, () => ({
  fuelTypes: [
    { id: 1, code: "S10", name: "Diesel S10", family: "diesel" },
    { id: 2, code: "ARLA", name: "ARLA 32", family: "arla" },
  ],
  suppliers: [
    { id: 1, code: "manual", name: "Lançamento manual", integrationType: "manual" },
    { id: 2, code: "cta", name: "CTA Smart (bomba interna)", integrationType: "cta" },
  ],
  alertTypes: [
    { code: "consumo_fora_faixa", severity: "error", label: "Consumo fora da faixa", description: "km/l fora da faixa esperada do veículo" },
    { code: "km_divergente", severity: "warn", label: "Km divergente da telemetria", description: "km informado difere do rastreador" },
    { code: "tanque_acima", severity: "error", label: "Litros acima do tanque", description: "abastecimento maior que a capacidade" },
  ],
  pendingErrorCodes: [{ code: "placa_nao_encontrada", label: "Placa não encontrada" }],
  thresholds: { divergencia_km_pct: 5 },
  stations: [{ id: 1, name: POSTO_INTERNO.name, fuelTypeId: 1, pricePerLiter: PRECO }],
  groupName: "Transportadora Modelo",
}));

rota(/^\/api\/v1\/combustivel\/painel$/, () => {
  const data = FROTA_F.map((v, i) => resumoCombustivel(v, i));
  const litros = data.reduce((s, d) => s + d.liters, 0);
  const km = data.reduce((s, d) => s + (d.kmDriven ?? 0), 0);
  return {
    totals: {
      spent: data.reduce((s, d) => s + d.spent, 0),
      liters: litros,
      litersArla: data.reduce((s, d) => s + d.litersArla, 0),
      supplies: data.reduce((s, d) => s + d.supplies, 0),
      kmDriven: km,
      vehicles: data.length,
      kmPerLiter: Math.round((km / litros) * 100) / 100,
      costPerKm: Math.round(((litros * PRECO) / km) * 100) / 100,
      openAlerts: { error: 1, warn: 3, info: 0 },
      vehiclesOutOfRange: 1,
    },
    facets: { all: data.length, withAlerts: 4, outOfRange: 1 },
    total: data.length,
    data,
  };
});

rota(/^\/api\/v1\/combustivel\/sem-abastecimento$/, () => ({
  data: [
    { id: 11005, unitId: 11005, plate: "LUO5I08", fleetNumber: "11005", groupName: "Transportadora Modelo", subgroupId: 990001, subgroupName: "Matriz Contagem", dateAdd: diasAtras(90) },
  ],
  total: 1,
}));

function abastecimento(v: (typeof FROTA_F)[number], i: number, j: number) {
  const litros = 380 + ((i + j) * 23) % 160;
  const kml = Math.round((2.4 + onda(i + j, 0.5)) * 100) / 100;
  const kmIni = v.odometroKm - (j + 1) * Math.round(litros * kml);
  const alerta = i === 3 && j === 0;
  return {
    id: v.unit * 100 + j,
    unitId: v.unit,
    vehicle: { id: v.unit, plate: v.placa, fleetNumber: v.prefixo, groupName: "Transportadora Modelo", subgroupId: 990001, subgroupName: "Matriz Contagem" },
    eventDatetime: agoraMenosMin(60 * (8 + j * 72 + i * 3)),
    fuelTypeId: 1,
    fuelTypeName: "Diesel S10",
    fuelFamily: "diesel" as const,
    supplier: { code: "cta", name: "CTA Smart (bomba interna)" },
    externalRef: `CTA-${v.unit}-${j}`,
    station: POSTO_INTERNO,
    localInformado: null,
    driver: { id: v.driverId, name: v.motorista },
    kmInformed: kmIni + Math.round(litros * kml),
    liters: litros,
    pricePerLiter: PRECO,
    totalValue: Math.round(litros * PRECO * 100) / 100,
    totalValueInformed: null,
    fullTank: true,
    invoiceNumber: null,
    notes: null,
    computed: {
      kmInitial: kmIni,
      kmDriven: Math.round(litros * kml),
      kmPerLiter: alerta ? 1.92 : kml,
      costPerKm: Math.round((PRECO / kml) * 100) / 100,
      cycleKm: Math.round(litros * kml),
      cycleLiters: litros,
    },
    telemetry: { classification: "OK" as const, odometer: kmIni + Math.round(litros * kml), readAt: agoraMenosMin(60 * (8 + j * 72)), kmTelemetry: Math.round(litros * kml), divergenceKm: 2, divergencePct: 0.4 },
    alerts: alerta ? [{ code: "consumo_fora_faixa", severity: "error" as const, label: "Consumo fora da faixa", reviewed: false }] : [],
    review: null,
    editableFields: [],
    provisorio: false,
  };
}

rota(/^\/api\/v1\/combustivel\/veiculo\/\d+\/km-sugerido$/, (q) => {
  const v = veiculoF(q.get("unit_id") ?? 0);
  return { lastSupply: { at: agoraMenosMin(60 * 30), km: v.odometroKm - 420 }, trackerKm: v.odometroKm, trackerReadAt: agoraMenosMin(2) };
});

rota(/^\/api\/v1\/combustivel\/veiculo\/\d+$/, (_q, caminho) => {
  const unit = Number(caminho.split("/").pop());
  const v = veiculoF(unit);
  const i = FROTA_F.findIndex((f) => f.unit === unit);
  const r = resumoCombustivel(v, Math.max(0, i));
  return {
    vehicle: {
      ...r.vehicle,
      fuelTypeId: 1,
      profile: { tankCapacityL: 600, expectedMin: 2.3, expectedMax: 3.2, defaultFuelTypeId: 1, meter: "km" },
    },
    totals: {
      supplies: r.supplies,
      liters: r.liters,
      litersArla: r.litersArla,
      spent: r.spent,
      kmDriven: r.kmDriven,
      kmPerLiter: r.kmPerLiter,
      costPerKm: r.costPerKm,
      openAlerts: r.openAlerts,
      consumptionStatus: r.consumptionStatus,
    },
    supplies: Array.from({ length: r.supplies }, (_, j) => abastecimento(v, Math.max(0, i), j)),
    truncated: false,
  };
});

rota(/^\/api\/v1\/combustivel\/alertas$/, () => {
  const comAlerta = [abastecimento(FROTA_F[3], 3, 0)];
  return { facets: { byType: { consumo_fora_faixa: 1 } }, total: comAlerta.length, data: comAlerta };
});

rota(/^\/api\/v1\/combustivel\/pendencias$/, () => ({
  facets: { byStatus: { pendente: 1 }, byErrorCode: { placa_nao_encontrada: 1 } },
  data: [
    {
      id: 1,
      supplier: { code: "cta", name: "CTA Smart (bomba interna)" },
      externalRef: "CTA-990",
      status: "pendente",
      errorCode: "placa_nao_encontrada",
      errorMessage: "Placa XYZ9Z99 não encontrada na frota",
      summary: { plate: "XYZ9Z99", eventDatetime: agoraMenosMin(60 * 20), product: "Diesel S10", liters: 410, pricePerLiter: PRECO, km: null, station: POSTO_INTERNO.name, driver: null, value: Math.round(410 * PRECO) },
      dateAdd: agoraMenosMin(60 * 20),
      resolution: null,
      provisorio: false,
    },
  ],
  total: 1,
}));

rota(/^\/api\/v1\/combustivel\/postos$/, () => ({
  stations: [
    { id: 1, name: POSTO_INTERNO.name, company: "Transportadora Modelo", branch: null, cnpj: null, pumpCode: "B1", fuelTypeId: 1, pricePerLiter: PRECO, latitude: -19.8889, longitude: -44.0535, radiusM: 150, provisorio: false, supplies: 64, liters: 24980, spent: Math.round(24980 * PRECO), avgPrice: PRECO, vehicles: 9, lastSupply: agoraMenosMin(60 * 6) },
  ],
  unregistered: [
    { local: "Posto BR-040 — Itabirito", supplies: 7, liters: 2890, spent: Math.round(2890 * 6.38), avgPrice: 6.38, vehicles: 4, lastSupply: agoraMenosMin(60 * 30) },
  ],
}));

/* ----------------------------------- multas -------------------------------- */

const MULTAS = [
  { id: 1, ait: "MG0458712", unit: 11096, infracao: "Excesso de velocidade até 20%", local: "BR-040, km 688 — Juiz de Fora / MG", valor: 195.23, pontos: 4, dias: 6, coluna: "autuacao" as const, destR: true, destP: false },
  { id: 2, ait: "MG0461033", unit: 11107, infracao: "Excesso de velocidade entre 20% e 50%", local: "BR-265, km 341 — Lavras / MG", valor: 390.46, pontos: 5, dias: 14, coluna: "infracao" as const, destR: false, destP: true },
  { id: 3, ait: "MG0449876", unit: 11278, infracao: "Transitar na faixa da esquerda (caminhão)", local: "BR-040, km 540 — Itabirito / MG", valor: 130.16, pontos: 4, dias: 28, coluna: "recorrida" as const, destR: false, destP: false },
  { id: 4, ait: "MG0432190", unit: 11596, infracao: "Avanço de sinal vermelho", local: "Av. do Contorno — Belo Horizonte / MG", valor: 293.47, pontos: 7, dias: 50, coluna: "paga" as const, destR: false, destP: false },
  { id: 5, ait: "MG0428805", unit: 11509, infracao: "Estacionar em local proibido", local: "R. dos Caetés — Belo Horizonte / MG", valor: 88.38, pontos: 3, dias: 65, coluna: "cancelada" as const, destR: false, destP: false },
];

const cardMulta = (m: (typeof MULTAS)[number]) => {
  const v = veiculoF(m.unit);
  return {
    id: m.id,
    ait: m.ait,
    placa: v.placa,
    veiculo: v.prefixo,
    motorista: v.motorista,
    uf: "MG",
    orgao: "DNIT",
    infracao: m.infracao,
    local: m.local,
    valor: m.valor,
    autuada_em: diasAtras(m.dias),
    prazo_recurso: diasAtras(m.dias - 30),
    prazo_pagamento: diasAtras(m.dias - 60),
    status_oficial: m.coluna,
    coluna: m.coluna,
    destaque_recurso: m.destR,
    destaque_pagamento: m.destP,
    pontos: m.pontos,
    codigo_barras: null,
    pix: null,
    tem_boleto: false,
    exemplo: true,
  };
};

rota(/^\/api\/v1\/multas$/, () => {
  const colunas: { chave: string; rotulo: string; interna: boolean }[] = [
    { chave: "autuacao", rotulo: "Autuação", interna: false },
    { chave: "infracao", rotulo: "Infração (multa)", interna: false },
    { chave: "recorrida", rotulo: "Em recurso", interna: true },
    { chave: "paga", rotulo: "Paga", interna: false },
    { chave: "cancelada", rotulo: "Cancelada", interna: false },
  ];
  return {
    colunas: colunas.map((c) => {
      const cards = MULTAS.filter((m) => m.coluna === c.chave).map(cardMulta);
      return { ...c, quantidade: cards.length, valor_total: cards.reduce((s, x) => s + (x.valor ?? 0), 0), cards };
    }),
    sincronizacao: { situacao: "ok", ultima_em: agoraMenosMin(60 * 4), tentativa_em: agoraMenosMin(60 * 4) },
    avisos: [],
    pode_dados_pessoais: true,
    aviso_so_oficial: "Situação oficial vem do órgão de trânsito; as colunas internas são controle da operação.",
  };
});

rota(/^\/api\/v1\/multas\/\d+$/, (_q, caminho) => {
  const id = Number(caminho.split("/").pop());
  const m = MULTAS.find((x) => x.id === id) ?? MULTAS[0];
  const v = veiculoF(m.unit);
  return {
    multa: cardMulta(m),
    motorista: { nome: v.motorista, matricula: String(3000 + v.driverId - 9000), telefone: null, cnh_categoria: "E", cnh_validade: diasAtras(-320) },
    telemetria: {
      local_time: `${diasAtras(m.dias)}T14:32:00`,
      latitude: v.lat,
      longitude: v.lng,
      address: m.local,
      speed: m.infracao.startsWith("Excesso") ? 96 : 42,
      can_speed: m.infracao.startsWith("Excesso") ? 95 : 41,
      rpm: 1620,
      faixa: "Amarela",
    },
    local_aproximado: { lat: v.lat, lng: v.lng, precisao: "trecho da rodovia" },
    auditoria: [
      { id: 1, tipo: "importacao", origem: "exemplo", usuario_id: null, em: diasAtras(m.dias - 1), de: null, para: "autuacao" },
    ],
    pode_dados_pessoais: true,
    janela_telemetria_min: 5,
    gerado_em: agoraMenosMin(0),
  };
});
