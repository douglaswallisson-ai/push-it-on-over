import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { respostaFicticia } from "@/lib/ficticio";
import { clienteFicticio } from "@/lib/modo";
import { lerSessao } from "@/lib/session";

/**
 * Presença do ajudante (PROTÓTIPO): botton Bluetooth + foto da cabine + GPS.
 *
 * Ainda não existe no ss-fleet-core: quem responde é `lib/ficticio/ajudantes.ts`,
 * no cliente fictício e, a pedido do PM (29/12/2026), na CECOTI para o super
 * admin. Este arquivo é o contrato proposto para o
 * backend. Horários em minutos desde a meia-noite do dia.
 */

/** O que a análise da foto viu no banco do ajudante. */
export type Ocupante = "ajudante" | "vazio" | "outra_pessoa" | "indefinido";

export type Ponto = { nome: string; lat: number; lng: number };

export type RegraAjudante = {
  /** Sem sinal do botton por mais que isto = intervalo. */
  ausencia_min: number;
  almoco_min: number;
  /** Almoço só é obrigatório acima desta presença. */
  almoco_apos_min: number;
  tolerancia_min: number;
  raio_embarque_m: number;
  foto_programada_min: number;
};

export type Foto = {
  min: number;
  lat: number;
  lng: number;
  ocupante: Ocupante;
  origem: "botton" | "programada";
};

export type MotivoFoto = "entrada" | "saida_almoco" | "volta_almoco" | "saida" | "divergencia" | "primeira_confirmacao" | "ultima_confirmacao";
export type FotoGuardada = Foto & { motivos: MotivoFoto[] };

export type SituacaoAjudante =
  | "confirmado"
  | "parcial"
  | "botton_sem_ajudante"
  | "outra_pessoa"
  | "botton_esquecido"
  | "sem_prova"
  | "falta";

export type AlertaAjudante = {
  codigo:
    | "botton_sem_ajudante"
    | "outra_pessoa"
    | "presenca_parcial"
    | "botton_longe"
    | "embarque_fora"
    | "atraso"
    | "sem_almoco"
    | "almoco_curto"
    | "botton_esquecido"
    | "camera_obstruida"
    | "falta";
  gravidade: "grave" | "atencao";
  titulo: string;
  detalhe: string;
};

export type Apuracao = {
  situacao: SituacaoAjudante;
  /** De onde vieram os horários: botton (com foto) ou só fotos programadas. */
  base: "botton" | "fotos" | null;
  entrada: number | null;
  almoco: { de: number; ate: number } | null;
  saida: number | null;
  /** Períodos com sinal do botton, separados pelas ausências. */
  blocos: { de: number; ate: number }[];
  /** Trechos em que a foto confirma o ajudante. */
  confirmados: { de: number; ate: number }[];
  minutos_botton: number;
  minutos_confirmados: number;
  distancia_embarque_m: number | null;
  fotos: FotoGuardada[];
  fotos_tiradas: number;
  alertas: AlertaAjudante[];
};

export type DiaAjudante = {
  ajudante_id: number;
  nome: string;
  matricula: string;
  dia: string;
  motorista: string;
  veiculo: string;
  ponto: Ponto;
  previsto: number;
  apuracao: Apuracao;
};

export type AjudantesDia = { dia: string; regra: RegraAjudante; linhas: DiaAjudante[] };
export type EspelhoAjudante = {
  ajudante_id: number;
  nome: string;
  matricula: string;
  regra: RegraAjudante;
  dias: { dia: string; registro: DiaAjudante | null }[];
};
export type DuplaDivergente = { motorista: string; ajudante_id: number; ajudante: string; dias: number; divergentes: number; minutos_sem_prova: number };

const B = "/api/v1/jornada/ajudantes";

/**
 * CECOTI aberta pela SS: ajudantes de exemplo ("Ajudante 1", "Ajudante 2"…) ao
 * lado dos motoristas reais, sempre com o selo "exemplo". O usuário do cliente
 * não vê. Vai pelo nome porque o código do grupo não está no front. Tirar
 * quando o backend existir.
 */
export function exemploCecoti(): boolean {
  const s = lerSessao();
  return s?.perfil === "super_admin" && /cecott?i/i.test(s.organizacaoAtiva ?? "");
}
export const temAjudantes = () => clienteFicticio() || exemploCecoti();
const buscar = <T>(caminho: string) =>
  exemploCecoti() ? respostaFicticia<T>("GET", `${caminho}&neutro=1`) : api.get<T>(caminho);

export const ajudantesDiaQuery = (g: string, dia: string) =>
  queryOptions({
    queryKey: ["ajudantes", "dia", g, dia],
    queryFn: () => buscar<AjudantesDia>(`${B}/dia?group_id=${g}&dia=${dia}`),
    enabled: temAjudantes(),
  });

export const ajudantesQuery = (g: string) =>
  queryOptions({
    queryKey: ["ajudantes", "lista", g],
    queryFn: () => buscar<{ id: number; nome: string; matricula: string }[]>(`${B}?group_id=${g}`),
    enabled: temAjudantes(),
  });

export const espelhoAjudanteQuery = (g: string, id: number | null, inicio: string, fim: string) =>
  queryOptions({
    queryKey: ["ajudantes", "espelho", g, id ?? "", inicio, fim],
    queryFn: () => buscar<EspelhoAjudante>(`${B}/espelho?group_id=${g}&ajudante_id=${id}&inicio=${inicio}&fim=${fim}`),
    enabled: temAjudantes() && id != null && Boolean(inicio && fim) && inicio <= fim,
  });

export const duplasQuery = (g: string) =>
  queryOptions({
    queryKey: ["ajudantes", "duplas", g],
    queryFn: () => buscar<DuplaDivergente[]>(`${B}/duplas?group_id=${g}`),
    enabled: temAjudantes(),
  });
