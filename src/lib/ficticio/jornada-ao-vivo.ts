/**
 * Cliente fictício — jornada ao vivo. Os horários partem de quando a página
 * abriu, então o tempo corre de verdade na tela. Com `neutro=1` (CECOTI) vão só
 * os ajudantes de exemplo, sem nome nem veículo que pareça real.
 */
import type { AjudanteAoVivo, JornadaAoVivo, MotoristaAoVivo } from "@/lib/jornada-ao-vivo";
import { FROTA_F, rota } from "./base";

const ABERTURA = Date.now();
const ha = (min: number) => new Date(ABERTURA - min * 60_000).toISOString();

/** [jornada até agora, direção sem parar (0 = parado), parado há, refeição feita], em minutos. */
const MOTORISTAS: [number, number, number, number][] = [
  [410, 118, 0, 62],
  [345, 345, 0, 0],
  [312, 308, 0, 0],
  [645, 95, 0, 65],
  [250, 0, 22, 0],
  [180, 176, 0, 0],
  [555, 70, 0, 60],
  [95, 90, 0, 0],
  [338, 150, 0, 0],
];

const motoristas = (): MotoristaAoVivo[] =>
  MOTORISTAS.map(([inicio, direcao, parado, refeicao], i) => ({
    driver_id: FROTA_F[i].driverId,
    nome: FROTA_F[i].motorista,
    veiculo: `${FROTA_F[i].prefixo} · ${FROTA_F[i].placa}`,
    inicio: ha(inicio),
    dirigindo_desde: direcao ? ha(direcao) : null,
    parado_desde: parado ? ha(parado) : null,
    refeicao_min: refeicao,
  }));

const ajudantes = (neutro: boolean): AjudanteAoVivo[] =>
  Array.from({ length: 8 }, (_, i) => {
    const n = i + 1;
    const semBotton = n === 5;
    return {
      ajudante_id: 800 + n,
      nome: `Ajudante ${n}`,
      motorista: neutro ? `Motorista ${n}` : FROTA_F[i].motorista,
      veiculo: neutro ? `Veículo ${n}` : `${FROTA_F[i].prefixo} · ${FROTA_F[i].placa}`,
      previsto: ha(semBotton ? 40 : 60 + i * 9),
      botton_desde: semBotton ? null : ha(n === 2 ? 48 : 58 + i * 9),
      foto: { em: ha(2 + (i % 4)), ocupante: n === 2 || semBotton ? "vazio" : n === 7 ? "outra_pessoa" : "ajudante" },
    };
  });

rota(/^\/api\/v1\/jornada\/ao-vivo$/, (q): JornadaAoVivo => {
  const neutro = q.get("neutro") === "1";
  return {
    regra: { jornada_h: 8, extra_max_h: 2, direcao_continua_min: 330, refeicao_min: 60 },
    motoristas: neutro ? [] : motoristas(),
    ajudantes: ajudantes(neutro),
  };
});
