/**
 * Cliente fictício — operação: monitor de viagens, gestão de viagens do CCO,
 * sinótico urbano, contagem de passageiros, escala de viagem e jornada.
 */
import { feriadoNacional } from "@/lib/fechamento";
import { agoraMenosMin, diaAs, diasAtras, diasEntre, FROTA_F, GRUPO_F, rota, veiculoF } from "./base";

/* ------------------------ monitor (fretamento/urbano) ---------------------- */

rota(/^\/api\/v1\/operacao\/monitor$/, (q) => {
  const dia = q.get("dia") ?? diasAtras(0);
  const agora = new Date();
  const linhas = [
    { id: "9101", codigo: "101", nome: "Contagem × Centro BH" },
    { id: "9102", codigo: "F-12", nome: "Fretamento Planta Betim" },
  ];
  const motoristas = ["Marco Taborda", "Najla Maltaca", "Richard Acácio", "Carla Mendes", "Paulo Siqueira"];
  const viagens: unknown[] = [];
  let n = 0;
  for (const linha of linhas) {
    for (let h = 5; h <= 21; h += 2) {
      for (const sentido of ["ida", "volta"] as const) {
        n += 1;
        const v = FROTA_F[n % FROTA_F.length];
        const partida = diaAs(dia, h, sentido === "ida" ? 0 : 50);
        const chegada = diaAs(dia, h + 1, sentido === "ida" ? 30 : 59);
        const jaPassou = new Date(partida) < agora;
        const emCurso = jaPassou && new Date(chegada) > agora;
        // Um atraso e uma não realizada por linha, para o painel ter o que contar.
        const situacao = !jaPassou
          ? "aguardando"
          : emCurso
            ? "em_andamento"
            : h === 9
              ? "atrasada"
              : h === 15 && linha.id === "9101"
                ? "nao_realizada"
                : "ok";
        const atrasoMin = situacao === "atrasada" ? 12 : 0;
        const realizada = jaPassou && situacao !== "nao_realizada";
        viagens.push({
          id: `${linha.id}-${dia}-${n}`,
          programadaId: String(7000 + n),
          linhaId: linha.id,
          linha: linha.codigo,
          linhaDescricao: linha.nome,
          tabela: String((n % 4) + 1),
          sentido,
          partidaProgramada: hm(h, sentido === "ida" ? 0 : 50),
          chegadaProgramada: hm(h + 1, sentido === "ida" ? 30 : 59),
          partidaRealizada: realizada ? hm(h, sentido === "ida" ? 0 : 50, atrasoMin) : null,
          chegadaRealizada: realizada && !emCurso ? hm(h + 1, sentido === "ida" ? 30 : 59, atrasoMin) : null,
          veiculoProgramadoId: String(v.unit),
          veiculoProgramado: v.prefixo,
          veiculoRealizadoId: realizada ? String(v.unit) : null,
          veiculoRealizado: realizada ? v.prefixo : null,
          placaRealizada: realizada ? v.placa : null,
          motoristaRealizado: realizada ? motoristas[n % motoristas.length] : null,
          passageiros: realizada ? 28 + ((n * 7) % 24) : null,
          lotacao: 46,
          kmRodado: realizada && !emCurso ? 32 + (n % 9) : null,
          percursoPct: emCurso ? 40 + ((n * 13) % 50) : realizada ? 100 : null,
          situacao,
        });
      }
    }
  }
  return {
    dia,
    fonte: "programacao",
    tolerancias: { antes: Number(q.get("tolerancia_antes") ?? 5), depois: Number(q.get("tolerancia_depois") ?? 7), sem_inicio: 30 },
    feriado_considerado: false,
    linhas,
    viagens,
  };
});

rota(/^\/api\/v1\/operacao\/produtivas$/, (q) => {
  const dia = q.get("inicio") ?? diasAtras(0);
  const porLinha = [
    { linha: 101, descricao: "Contagem × Centro BH", viagens: 34, ida: 17, volta: 17, km: 1088, horas: 42.5, minutos_medio: 75, kml: 2.9, veiculos: 6, motoristas: 8, eventos: 11 },
    { linha: 102, descricao: "Eldorado × Savassi", viagens: 28, ida: 14, volta: 14, km: 924, horas: 37.3, minutos_medio: 80, kml: 2.7, veiculos: 5, motoristas: 7, eventos: 7 },
    { linha: 205, descricao: "Betim × Barreiro", viagens: 18, ida: 9, volta: 9, km: 648, horas: 24.1, minutos_medio: 80, kml: 3.1, veiculos: 4, motoristas: 5, eventos: 4 },
  ];
  const viagens = Array.from({ length: 24 }, (_, i) => {
    const v = FROTA_F[i % FROTA_F.length];
    const l = porLinha[i % porLinha.length];
    const inicioH = 5 + Math.floor(i / 2);
    return {
      linha: l.linha,
      linhaDescricao: l.descricao,
      sentido: i % 2 === 0 ? ("ida" as const) : ("volta" as const),
      numero: i + 1,
      produtiva: true,
      inicio: diaAs(dia, inicioH, (i * 11) % 60),
      fim: diaAs(dia, inicioH + 1, (i * 11 + 15) % 60),
      minutos: 68 + (i % 22),
      km: 30 + (i % 8),
      kml: Math.round((2.5 + (i % 7) / 10) * 100) / 100,
      veiculo: v.prefixo,
      placa: v.placa,
      unit_id: v.unit,
      motorista: v.motorista,
      origem: i % 2 === 0 ? "Terminal Contagem" : "Centro BH",
      destino: i % 2 === 0 ? "Centro BH" : "Terminal Contagem",
      vel_max: 62 + (i % 20),
      eventos: i % 5 === 0 ? 1 : 0,
    };
  });
  return {
    inicio: dia,
    fim: dia,
    total: viagens.length,
    produtivas: viagens.length,
    veiculos: 8,
    motoristas: 9,
    truncado: false,
    por_linha: porLinha,
    viagens,
  };
});

/* ------------------------- gestão de viagens (CCO) ------------------------- */

/** "HH:MM" somando `mais` minutos (a tela mostra esses campos como texto). */
const hm = (h: number, m: number, mais = 0) => {
  const t = ((h * 60 + m + mais) % 1440 + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

rota(/^\/api\/v1\/operacao\/gestao-viagens$/, (q) => {
  const dia = q.get("dia") ?? diasAtras(0);
  const agora = new Date();
  const linhasDef = [
    { linha: "101", descricao: "Contagem × Centro BH" },
    { linha: "102", descricao: "Eldorado × Savassi" },
    { linha: "205", descricao: "Betim × Barreiro" },
  ];
  const viagens: Record<string, unknown>[] = [];
  let n = 0;
  for (const l of linhasDef) {
    for (let h = 5; h <= 22; h += 1) {
      for (const sentido of ["ida", "volta"] as const) {
        n += 1;
        const v = FROTA_F[n % FROTA_F.length];
        const inicioProg = diaAs(dia, h, sentido === "ida" ? 0 : 30);
        const fimProg = diaAs(dia, h, sentido === "ida" ? 55 : 59);
        const jaPassou = new Date(inicioProg) < agora;
        const emCurso = jaPassou && new Date(fimProg) > agora;
        const desvio = n % 9 === 0 ? 11 : n % 7 === 0 ? -6 : n % 4 === 0 ? 3 : 0;
        const situacao = !jaPassou
          ? "aguardando"
          : emCurso
            ? "em_andamento"
            : n % 13 === 0
              ? "nao_realizada"
              : desvio > 7
                ? "atrasada"
                : desvio < -4
                  ? "adiantada"
                  : "ok";
        const realizada = jaPassou && situacao !== "nao_realizada" && situacao !== "aguardando";
        const headwayProg = 30;
        const headwayReal = realizada ? headwayProg + (n % 9 === 0 ? 14 : n % 11 === 0 ? -12 : desvio) : null;
        viagens.push({
          id: `${l.linha}-${dia}-${n}`,
          linha: l.linha,
          linha_desc: l.descricao,
          sentido,
          tabela: String((n % 4) + 1),
          situacao,
          desvio_min: realizada ? desvio : null,
          veiculo_prog: v.prefixo,
          veiculo_real: realizada ? v.prefixo : null,
          placa_real: realizada ? v.placa : null,
          motorista: realizada ? v.motorista : null,
          pct: emCurso ? 35 + ((n * 17) % 60) : realizada ? 100 : null,
          inicio_prog: hm(h, sentido === "ida" ? 0 : 30),
          inicio_real: realizada ? hm(h, sentido === "ida" ? 0 : 30, desvio) : null,
          termino_prog: hm(h, sentido === "ida" ? 55 : 59),
          termino_real: realizada && !emCurso ? hm(h, sentido === "ida" ? 55 : 59, desvio) : null,
          termino_previsto: emCurso ? hm(h, sentido === "ida" ? 55 : 59, desvio) : null,
          headway_real_min: headwayReal,
          headway_prog_min: headwayProg,
          headway_ref_min: headwayProg,
          headway_flag: headwayReal == null ? null : headwayReal > headwayProg * 1.4 ? "lacuna" : headwayReal < headwayProg * 0.5 ? "agrupamento" : null,
          conflito_proxima: n % 23 === 0,
          ordem: String(n).padStart(4, "0"),
        });
      }
    }
  }
  const feitas = viagens.filter((v) => v.situacao !== "aguardando");
  const cumpridas = feitas.filter((v) => v.situacao === "ok" || v.situacao === "adiantada" || v.situacao === "em_andamento").length;
  const contagens: Record<string, number> = {};
  for (const v of viagens) contagens[v.situacao as string] = (contagens[v.situacao as string] ?? 0) + 1;
  return {
    dia,
    janela: ["04:00", "03:59"],
    corte: "04:00",
    quadro: true,
    fonte: "sistema",
    tolerancia: { antes: 3, depois: 7 },
    resumo: {
      pct: feitas.length ? Math.round((cumpridas / feitas.length) * 1000) / 10 : null,
      cumpridas,
      devidas: feitas.length,
      programadas_dia: viagens.length,
      realizadas: feitas.filter((v) => v.situacao !== "nao_realizada").length,
      contagens,
      regularidade_pct: 87.4,
      agrupamentos: viagens.filter((v) => v.headway_flag === "agrupamento").length,
      lacunas: viagens.filter((v) => v.headway_flag === "lacuna").length,
      conflitos: viagens.filter((v) => v.conflito_proxima).length,
    },
    linhas: linhasDef.map((l) => {
      const da = viagens.filter((v) => v.linha === l.linha);
      return {
        linha: l.linha,
        descricao: l.descricao,
        viagens: da.length,
        problemas: da.filter((v) => v.situacao === "atrasada" || v.situacao === "nao_realizada").length,
        agrupamentos: da.filter((v) => v.headway_flag === "agrupamento").length,
        lacunas: da.filter((v) => v.headway_flag === "lacuna").length,
      };
    }),
    linhas_na_grade: linhasDef.map((l) => l.linha),
    viagens,
    atualizado_em: agoraMenosMin(0),
  };
});

/* ------------------------------ sinótico urbano ---------------------------- */

rota(/^\/api\/v1\/sinotico\/linhas$/, () => [
  { linha: "101", agora: 6, carros_3h: 8 },
  { linha: "102", agora: 5, carros_3h: 7 },
  { linha: "205", agora: 3, carros_3h: 4 },
]);

rota(/^\/api\/v1\/sinotico$/, (q) => {
  const linha = q.get("linha") ?? "101";
  const pontos = [
    { nome: "Terminal Contagem", m: 0 },
    { nome: "Eldorado", m: 4200 },
    { nome: "Carlos Prates", m: 9800 },
    { nome: "Praça Sete", m: 14600 },
    { nome: "Centro BH", m: 17800 },
  ];
  const sentidoDe = (sentido: number, nome: string) => {
    const carros = FROTA_F.slice(sentido === 1 ? 0 : 5, sentido === 1 ? 5 : 9);
    const onibus = carros.map((v, i) => {
      const m = 1500 + i * 3900 + (sentido - 1) * 700;
      const atraso = i === 2 ? 7 : i === 3 ? -4 : 0;
      return {
        unit_id: v.unit,
        prefixo: v.prefixo,
        placa: v.placa,
        viagem: 300 + sentido * 10 + i,
        velocidade: v.velocidade || 24,
        ultimo: agoraMenosMin(1),
        motorista: v.motorista,
        m,
        pct: Math.round((m / 17800) * 100),
        fora_rota: false,
        distancia_rota_m: 12,
        frente_m: i === 0 ? null : 3900,
        frente_min: i === 0 ? null : i === 2 ? 4 : 11,
        espacamento: i === 2 ? ("colado" as const) : i === 4 ? ("buraco" as const) : ("regular" as const),
        situacao: atraso > 5 ? ("atrasado" as const) : atraso < -3 ? ("adiantado" as const) : ("no_horario" as const),
      };
    });
    return {
      sentido,
      nome,
      regua: {
        comprimento_m: 17800,
        duracao_min: 62,
        pontos,
        base: { viagem: 300 + sentido * 10, dia: diasAtras(0), inicio: diaAs(diasAtras(0), 5, 0), fim: diaAs(diasAtras(0), 6, 2) },
      },
      onibus,
      intervalo_medio_min: 10,
      maior_buraco_min: 19,
      colados: 1,
      cvh: 0.34,
      nivel_servico: "C",
    };
  };
  return { linha, sentidos: [sentidoDe(1, "Terminal Contagem → Centro BH"), sentidoDe(2, "Centro BH → Terminal Contagem")] };
});

/* -------------------------- contagem de passageiros ------------------------ */

rota(/^\/api\/v1\/passageiros\/contagem$/, (q) => {
  const inicio = q.get("inicio") ?? diasAtras(7);
  const fim = q.get("fim") ?? diasAtras(0);
  const dias = Math.max(1, Math.min(31, Math.round((+new Date(fim) - +new Date(inicio)) / 86_400_000) + 1));
  const nomes = ["Ana Clara Ribeiro", "Bruno Siqueira", "Caio Dutra", "Daniela Fontes", "Edson Marinho", "Fernanda Luz", "Gustavo Prado", "Helena Castro", "Igor Valente", "Júlia Sampaio", "Kleber Nunes", "Larissa Mota"];
  const viagens = Array.from({ length: 36 }, (_, i) => {
    const v = FROTA_F[i % FROTA_F.length];
    const embarques = 22 + ((i * 7) % 20);
    return {
      id: 5000 + i,
      inicio: diaAs(diasAtras(i % dias), 5 + (i % 15), (i * 13) % 60),
      fim: diaAs(diasAtras(i % dias), 6 + (i % 15), (i * 13 + 10) % 60),
      veiculo: v.prefixo,
      linha: ["101", "102", "F-12"][i % 3],
      tabela: String((i % 4) + 1),
      centro_custo: i % 3 === 2 ? "Planta Betim" : null,
      motorista: v.motorista,
      sentido: i % 2 === 0 ? "ida" : "volta",
      embarques,
      capacidade: 46,
      na_lista: embarques - (i % 3),
      ocupacao: Math.round((embarques / 46) * 100),
    };
  });
  const embarques = viagens.reduce((s, v) => s + v.embarques, 0);
  return {
    resumo: {
      embarques,
      passageiros: nomes.length * 9,
      sem_cadastro: 14,
      fora_da_lista: 9,
      dias,
      desembarques: embarques - 6,
      viagens: viagens.length,
      media_por_viagem: Math.round((embarques / viagens.length) * 10) / 10,
      na_lista_sem_embarque: 5,
    },
    por_dia: Array.from({ length: dias }, (_, i) => ({ dia: diasAtras(dias - 1 - i), embarques: 150 + ((i * 29) % 70), passageiros: 120 + ((i * 17) % 50) })),
    por_hora: Array.from({ length: 24 }, (_, hora) => ({ hora, embarques: hora < 5 ? 0 : Math.round(60 * Math.exp(-((hora - 7) ** 2) / 6) + 55 * Math.exp(-((hora - 17.5) ** 2) / 7) + 6) })),
    por_ponto: [
      { poi_id: 1, ponto: "Terminal Contagem", embarques: 412, passageiros: 300 },
      { poi_id: 2, ponto: "Eldorado", embarques: 268, passageiros: 214 },
      { poi_id: 3, ponto: "Planta Betim — portaria 2", embarques: 196, passageiros: 102 },
      { poi_id: null, ponto: "Fora de ponto cadastrado", embarques: 57, passageiros: 49 },
    ],
    viagens,
    viagens_total: viagens.length,
    frequencia: nomes.map((nome, i) => ({
      passageiro_id: 7000 + i,
      passageiro: nome,
      matricula: String(24000 + i * 7),
      centro_custo: i % 2 === 0 ? "Planta Betim" : "Administrativo",
      linha: ["101", "F-12"][i % 2],
      tabela: String((i % 3) + 1),
      viagens: dias * 2,
      embarques: i === 4 ? 0 : dias * 2 - (i % 4),
      taxa: i === 4 ? 0 : Math.round(((dias * 2 - (i % 4)) / (dias * 2)) * 100),
    })),
    frequencia_total: nomes.length,
    cartoes_sem_cadastro: [
      { cartao: "00482913", leituras: 9, ultima: agoraMenosMin(240), veiculo: "11596" },
      { cartao: "00519077", leituras: 4, ultima: agoraMenosMin(1500), veiculo: "11278" },
    ],
  };
});

/* ----------------------------- escala de viagem ---------------------------- */

const PONTOS_GR = [
  { tipo: "origem" as const, nome: "Garagem Matriz — Contagem", latitude: -19.8889, longitude: -44.0535, raio_m: 300, previsto: null },
  { tipo: "posto" as const, nome: "Posto BR-040 — Itabirito", latitude: -20.1446, longitude: -44.2021, raio_m: 250, previsto: null },
  { tipo: "pernoite" as const, nome: "Pátio de pernoite — Lavras", latitude: -21.2521, longitude: -44.9989, raio_m: 400, previsto: null },
  { tipo: "destino" as const, nome: "CD do cliente — Juiz de Fora", latitude: -21.7613, longitude: -43.3496, raio_m: 300, previsto: null },
];

rota(/^\/api\/v1\/escala-viagem\/viagens$/, (q) => {
  const dia = q.get("dia") ?? diasAtras(0);
  const viagens = [0, 1, 2].map((i) => {
    const v = FROTA_F[i * 3];
    const emRota = i === 0;
    const concluida = i === 2;
    return {
      id: 400 + i,
      codigo: `EV-${dia.replaceAll("-", "").slice(2)}-${i + 1}`,
      group_id: GRUPO_F,
      unit_id: v.unit,
      motorista: v.motorista,
      rota_nome: "Contagem → Juiz de Fora (BR-040)",
      rodovia: "BR-040",
      carga_cliente: "Indústria de Alimentos Horizonte",
      carga_descricao: "Carga seca paletizada",
      carga_valor: 480000,
      saida_prevista: diaAs(dia, 5 + i * 2, 0),
      chegada_prevista: diaAs(dia, 14 + i * 2, 0),
      pontos: PONTOS_GR,
      destinatarios: [{ nome: "Mesa de monitoramento GR", papel: "gerenciadora", email: "mesa@gr-exemplo.com.br" }],
      status_gr: "aprovada" as const,
      observacao: null,
      cancelada: false,
      veiculo: { id: v.unit, label: v.prefixo, label2: v.placa, model: v.modelo },
      realizado: {
        situacao: concluida ? ("concluida" as const) : emRota ? ("em_rota" as const) : ("aguardando_saida" as const),
        com_desvio: emRota,
        saida_real: concluida || emRota ? diaAs(dia, 5 + i * 2, 8) : null,
        chegada_real: concluida ? diaAs(dia, 14 + i * 2, 21) : null,
        km: concluida ? 318 : emRota ? 164 : 0,
        vel_max: concluida || emRota ? 92 : 0,
        paradas: concluida || emRota
          ? [{
              inicio: diaAs(dia, 8 + i * 2, 10),
              fim: diaAs(dia, 8 + i * 2, 40),
              em_andamento: false,
              minutos: 30,
              latitude: -20.1446,
              longitude: -44.2021,
              endereco: "BR-040, Itabirito / MG",
              poi_proximo: "Posto BR-040 — Itabirito",
              conforme: true,
              ponto: "Posto BR-040 — Itabirito",
              tipo: "posto" as const,
              ponto_mais_proximo: null,
              distancia_ponto_m: 40,
            },
            ...(emRota
              ? [{
                  inicio: agoraMenosMin(24),
                  fim: null,
                  em_andamento: true,
                  minutos: 24,
                  latitude: -20.66,
                  longitude: -44.61,
                  endereco: "BR-381, Carmópolis de Minas / MG",
                  poi_proximo: null,
                  conforme: false,
                  ponto: null,
                  tipo: null,
                  ponto_mais_proximo: "Pátio de pernoite — Lavras",
                  distancia_ponto_m: 68000,
                }]
              : [])]
          : [],
        paradas_cumpridas: concluida ? 3 : emRota ? 1 : 0,
        paradas_previstas: 3,
        ocorrencias: emRota
          ? [{
              id: "oc-1",
              tipo: "parada_fora_de_ponto" as const,
              titulo: "Parada fora de ponto autorizado",
              inicio: agoraMenosMin(24),
              em_andamento: true,
              minutos: 24,
              latitude: -20.66,
              longitude: -44.61,
              endereco: "BR-381, Carmópolis de Minas / MG",
              ponto_mais_proximo: "Pátio de pernoite — Lavras",
              distancia_ponto_m: 68000,
              notificacao: "Aviso enviado à mesa de monitoramento",
              destinatarios: ["Mesa de monitoramento GR"],
            }]
          : [],
        motoristas_identificados: [v.motorista],
        ultimo_sinal: {
          hora: agoraMenosMin(2),
          latitude: v.lat,
          longitude: v.lng,
          velocidade: v.velocidade,
          endereco: v.endereco,
        },
      },
      gerado_em: agoraMenosMin(600),
    };
  });
  return { dia, viagens };
});

rota(/^\/api\/v1\/escala-viagem\/indicadores$/, () => ({
  mes: diasAtras(0).slice(0, 7),
  concluidas: 42,
  conformes: 38,
  conformidade_pct: 90.5,
  meta_pct: 90,
}));

rota(/^\/api\/v1\/escala-viagem\/pois$/, () =>
  PONTOS_GR.map((p, i) => ({ id: i + 1, nome: p.nome, latitude: p.latitude, longitude: p.longitude, raio_m: p.raio_m })),
);

rota(/^\/api\/v1\/escala-viagem\/rotas$/, () => [
  {
    id: 1,
    nome: "Contagem → Juiz de Fora (BR-040)",
    pontos: PONTOS_GR,
    destinatarios: [{ nome: "Mesa de monitoramento GR", papel: "gerenciadora", email: "mesa@gr-exemplo.com.br" }],
  },
]);

/* ---------------------------------- jornada -------------------------------- */

type CasoF = "normal" | "infracao" | "conferir" | "atrasou" | "falta" | "folga";
const hhmmF = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const h1 = (min: number) => Math.round((min / 60) * 100) / 100;

function jornadaDe(dia: string, i: number, k: number, caso: CasoF) {
  const entrada = (5 + (i % 3)) * 60;
  const inicio = entrada + (caso === "atrasou" ? 22 : (k * 7) % 9);
  // 8 h a 9h15 de trabalho, mais a refeição: extra dentro das 2 h da lei.
  const fim = inicio + (caso === "conferir" ? 18 * 60 : [542, 572, 617][k % 3]);
  const continua = caso === "infracao" ? 372 : 240 + ((k * 13) % 60);
  const almoco = inicio + continua;
  const pausa = almoco + 62 + 75;
  // Só a refeição sai da jornada, como no backend; a pausa de 30 min conta.
  const jornada = fim - inicio - 62;
  return {
    inicio: diaAs(dia, 0, inicio),
    fim: diaAs(dia, 0, fim),
    amplitude_h: h1(fim - inicio),
    refeicao: { de: diaAs(dia, 0, almoco), ate: diaAs(dia, 0, almoco + 62), min: 62 },
    jornada_h: h1(jornada),
    direcao_h: h1(jornada - 50),
    extra_h: h1(Math.max(0, jornada - 480)),
    noturno_h: h1(Math.max(0, fim - 22 * 60)),
    maior_direcao_continua_min: continua,
    maior_pausa_min: 62,
    pausas: [
      { de: hhmmF(almoco), ate: hhmmF(almoco + 62), min: 62 },
      { de: hhmmF(pausa), ate: hhmmF(pausa + 30), min: 30 },
    ],
    interjornada_h: 11.5,
    veiculos: [FROTA_F[i].prefixo],
    infracoes:
      caso === "infracao"
        ? [{ regra: "direcao_continua" as const, titulo: "Direção contínua acima de 5h30", detalhe: "6h12 de direção sem pausa de 30 min (art. 67-C)" }]
        : [],
    a_conferir: caso === "conferir",
    fonte: "telemetria" as const,
    nome: FROTA_F[i].motorista,
  };
}

/** Um motorista num dia: a jornada do dia e o espelho usam a mesma fonte. */
function diaMotorista(dia: string, i: number) {
  const ontem = diasAtras(1);
  const n = diasEntre(dia, ontem, 400).length - 1;
  // Feriado também é folga, menos para dois motoristas: assim o fechamento mostra a extra de 100%.
  const fimDeSemana = [0, 6].includes(new Date(`${dia}T12:00:00`).getDay()) || (feriadoNacional(dia) && i % 5 !== 0);
  const s = (n * 7 + i * 5) % 23;
  // Ontem mostra um caso de cada; ele nunca é folga, para a tela não abrir vazia.
  const caso: CasoF =
    n <= 0
      ? (({ 2: "infracao", 4: "atrasou", 7: "conferir", 9: "falta" }) as Record<number, CasoF>)[i] ?? "normal"
      : fimDeSemana
        ? "folga"
        : (({ 4: "falta", 9: "atrasou", 13: "infracao", 18: "atrasou" }) as Record<number, CasoF>)[s] ?? "normal";
  const h = 5 + (i % 3);
  const planejado = `${hhmmF(h * 60)}–${hhmmF(h * 60 + 580)}`;
  return {
    jornada: caso === "folga" || caso === "falta" ? null : jornadaDe(dia, i, i + Math.max(0, n), caso),
    escala:
      caso === "folga"
        ? null
        : caso === "falta"
          ? { situacao: "falta" as const, planejado }
          : caso === "atrasou"
            ? { situacao: "atrasou" as const, planejado, atraso_min: 22 }
            : { situacao: "no_horario" as const, planejado },
    justificativa:
      caso === "folga"
        ? { motivo: "Folga combinada", texto: null, folga: 1 }
        : caso === "falta"
          ? { motivo: "Atestado médico", texto: "Consulta agendada", folga: 0 }
          : null,
  };
}

rota(/^\/api\/v1\/jornada\/dia$/, (q) => {
  const dia = q.get("dia") ?? diasAtras(1);
  const linhas = FROTA_F.map((v, i) => ({ driver_id: v.driverId, nome: v.motorista, ...diaMotorista(dia, i) }));
  const infracoes = linhas.filter((l) => l.jornada?.infracoes.length).length;
  return {
    dia,
    operacao: "carga",
    regra: { jornada_h: 8, extra_max_h: 2, extra_convencao_h: 4, direcao_continua_min: 330, descanso_min: 30, refeicao_min: 60, interjornada_h: 11 },
    pausa_min: 5,
    motivos: ["Atestado médico", "Folga combinada", "Falha do equipamento", "Treinamento", "Outro"],
    totais: {
      motoristas: linhas.filter((l) => l.jornada).length,
      com_infracao: infracoes,
      a_conferir: linhas.filter((l) => l.jornada?.a_conferir).length,
      trechos_sem_identificacao: 3,
      infracoes: { direcao_continua: infracoes },
      extra_h: linhas.reduce((s, l) => s + (l.jornada && !l.jornada.a_conferir ? l.jornada.extra_h : 0), 0),
      faltas: linhas.filter((l) => l.escala?.situacao === "falta").length,
      fora_escala: linhas.filter((l) => l.escala?.situacao === "atrasou").length,
      escalados: linhas.filter((l) => l.escala).length,
    },
    linhas,
  };
});

rota(/^\/api\/v1\/jornada\/espelho$/, (q) => {
  const driver = Number(q.get("driver_id") ?? FROTA_F[0].driverId);
  const i = Math.max(0, FROTA_F.findIndex((f) => f.driverId === driver));
  const v = FROTA_F[i];
  const inicio = q.get("inicio") ?? diasAtras(14);
  const fim = q.get("fim") ?? diasAtras(1);
  const dias = diasEntre(inicio, fim, 31)
    .filter((dia) => dia <= diasAtras(1))
    .map((dia) => ({ dia, ...diaMotorista(dia, i) }));
  const uteis = dias.filter((d) => d.jornada);
  return {
    driver_id: driver,
    nome: v.motorista,
    inicio,
    fim,
    dias,
    totais: {
      dias_trabalhados: uteis.length,
      jornada_h: Math.round(uteis.reduce((s, d) => s + (d.jornada?.jornada_h ?? 0), 0) * 10) / 10,
      direcao_h: Math.round(uteis.reduce((s, d) => s + (d.jornada?.direcao_h ?? 0), 0) * 10) / 10,
      extra_h: Math.round(uteis.reduce((s, d) => s + (d.jornada && !d.jornada.a_conferir ? d.jornada.extra_h : 0), 0) * 10) / 10,
      noturno_h: Math.round(uteis.reduce((s, d) => s + (d.jornada?.noturno_h ?? 0), 0) * 10) / 10,
      infracoes: uteis.reduce((s, d) => s + (d.jornada?.infracoes.length ?? 0), 0),
      faltas: dias.filter((d) => d.escala?.situacao === "falta").length,
    },
  };
});

rota(/^\/api\/v1\/jornada\/motoristas$/, () =>
  FROTA_F.map((v) => ({ id: v.driverId, nome: v.motorista, matricula: String(3000 + v.driverId - 9000) })),
);

rota(/^\/api\/v1\/jornada\/escala$/, (q) => {
  const inicio = q.get("inicio") ?? diasAtras(7);
  const fim = q.get("fim") ?? diasAtras(0);
  const nDias = Math.max(1, Math.min(31, Math.round((+new Date(fim) - +new Date(inicio)) / 86_400_000) + 1));
  const itens: unknown[] = [];
  let id = 1;
  for (let i = 0; i < nDias; i += 1) {
    const dia = new Date(`${inicio}T12:00:00`);
    dia.setDate(dia.getDate() + i);
    if ([0, 6].includes(dia.getDay())) continue;
    const diaIso = dia.toISOString().slice(0, 10);
    for (const v of FROTA_F.slice(0, 8)) {
      itens.push({
        id: id++,
        driver_id: v.driverId,
        dia: diaIso,
        inicio: "06:00",
        fim: "15:20",
        unit_id: v.unit,
        linha: null,
        obs: null,
      });
    }
  }
  return itens;
});

rota(/^\/api\/v1\/jornada\/identificacao$/, () => ({
  totais: { km: 83520, km_sem: 5180, pct_sem: 6.2, veiculos: 10, veiculos_sem_nenhuma: 1, identificacoes_presas: 2 },
  veiculos: FROTA_F.map((v, i) => ({
    unit_id: v.unit,
    veiculo: `${v.prefixo} · ${v.placa}`,
    km: 8352 - i * 120,
    km_sem: i === 9 ? 2680 : 180 + i * 60,
    trechos: 120 - i * 4,
    trechos_sem: i === 9 ? 38 : 2 + i,
    motoristas: i === 9 ? 0 : 1 + (i % 2),
    pct_sem: i === 9 ? 38.9 : Math.round(((180 + i * 60) / (8352 - i * 120)) * 1000) / 10,
  })),
  presas: [
    { unit_id: 11505, veiculo: `${veiculoF(11505).prefixo} · ${veiculoF(11505).placa}`, driver_id: 9007, motorista: "Jorge Vilhena", desde: agoraMenosMin(60 * 42), ate: agoraMenosMin(30), horas: 41.5, km: 612 },
    { unit_id: 11096, veiculo: `${veiculoF(11096).prefixo} · ${veiculoF(11096).placa}`, driver_id: 9009, motorista: "Paulo Siqueira", desde: agoraMenosMin(60 * 26), ate: agoraMenosMin(90), horas: 24.5, km: 418 },
  ],
  regra: "Identificação presa: mais de 16 h contínuas sem descanso de 6 h.",
}));
