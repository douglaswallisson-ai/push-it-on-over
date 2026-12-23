import { gravar, ler, lerSessao } from "@/lib/session";
import { USE_MOCK } from "@/lib/api";

/**
 * Alternância entre dados de exemplo e API real, em tempo de execução.
 *
 * Antes isso exigia editar `USE_MOCK` no código e rebuildar, o que impedia
 * validar a integração sem republicar. Aqui a escolha vive na sessão e o
 * cliente HTTP consulta a cada chamada.
 *
 * O valor compilado (`USE_MOCK`) continua sendo o padrão: em produção, com a
 * API desligada, o sistema abre em dados de exemplo e ninguém precisa saber que
 * o interruptor existe.
 */

export type ModoDados = "mock" | "api";

const CHAVE = "modo-dados";

/**
 * Modo em uso.
 *
 * O padrão é a API real: o sistema existe para operar dados de verdade, e
 * abrir em exemplo faz o usuário achar que está vendo a frota dele quando não
 * está. Sem endereço configurado, cai para exemplo — aí não há para onde
 * consultar, e uma tela de erro seria pior que uma demonstração.
 */
/**
 * Modo em uso.
 *
 * Com endereço de API configurado, o sistema opera **sempre** em modo real —
 * não há alternância. A base de exemplo existia para desenvolver sem servidor,
 * e conviver com o dado real provou ser pior que não ter nenhum: número
 * inventado se mistura ao verdadeiro, e nada na tela distingue os dois.
 *
 * Sem `VITE_API_BASE` não há para onde consultar, e o exemplo volta a ser a
 * única fonte possível.
 */
export function modoAtual(): ModoDados {
  if (!temApiConfigurada()) return "mock";
  // O cliente fictício NÃO muda o modo: as telas reais continuam renderizando
  // e consultando normalmente — quem responde com exemplo é o cliente HTTP
  // (`lib/api.ts` + `lib/ficticio.ts`). Jogar a plataforma em "mock" mostrava
  // os protótipos antigos, que não se parecem com as telas reais (reclamação
  // do PM no Gerencial, 23/12/2026).
  return "api";
}

/**
 * Cliente fictício ativo?
 *
 * Com ele, `lib/api.ts` responde cada GET com a resposta de exemplo de
 * `lib/ficticio.ts` — nada é lido ou escrito no banco, e as telas REAIS
 * aparecem cheias, iguais às de um cliente de verdade. Só super admin (SS).
 */
export function clienteFicticio(): boolean {
  const s = lerSessao();
  return s?.organizacaoAtivaId === ORG_FICTICIA_ID && s.perfil === "super_admin";
}

/** O build tem API configurada — independe do cliente fictício estar ativo. */
export const temApiConfigurada = () => Boolean(import.meta.env.VITE_API_BASE);

/**
 * Cliente fictício para demonstração e teste (pedido do PM, 16/12/2026).
 *
 * Aparece no seletor de empresas só para o super admin. Com ele ativo, as
 * telas REAIS continuam renderizando, mas cada consulta é respondida pela base
 * de exemplo de `lib/ficticio.ts` — nada é lido ou escrito no banco. Telas sem
 * versão real (protótipos) aparecem pela regra `demonstrando()`. Escolher um
 * cliente real no seletor volta tudo ao modo API. O id não é numérico de
 * propósito: nenhuma consulta ao backend o aceitaria como grupo.
 */
export const ORG_FICTICIA_ID = "ficticio";
export const ORG_FICTICIA_NOME = "Transportadora Modelo (fictícia)";

export const usandoMock = () => modoAtual() === "mock";

export function definirModo(m: ModoDados) {
  gravar(CHAVE, m);
}

/** Base da API configurada no build. Exibida junto do interruptor. */
export const baseApi = () => (import.meta.env.VITE_API_BASE as string) || "mesma origem";

/**
 * Intervalo de atualização automática, em segundos, quando ligado à API real.
 * Com dados de exemplo não há o que recarregar, e o polling só gastaria ciclo.
 */
export function intervaloAtualizacao(): number {
  return ler<number>("intervalo-atualizacao", 30);
}

export function definirIntervalo(s: number) {
  gravar("intervalo-atualizacao", s);
}

/** Devolve o intervalo em milissegundos, ou false quando não deve recarregar. */
export function refetchInterval(): number | false {
  if (usandoMock()) return false;
  const s = intervaloAtualizacao();
  return s > 0 ? s * 1000 : false;
}

/**
 * Demonstração para a SS (pedido do PM, 11/12/2026).
 *
 * Em modo real, as telas-protótipo escondem o exemplo ("dado real ou nenhum").
 * Para demonstrar a plataforma a um cliente, porém, a SS precisa ver essas
 * telas cheias. Este interruptor devolve o exemplo **só** para super admin
 * (SS), com a tela declarando a demonstração; usuário de cliente nunca vê.
 * A escolha vive na sessão: fechar a aba desliga.
 */
const CHAVE_DEMONSTRACAO = "demonstracao-ss";

export function demonstracaoAtiva(): boolean {
  if (usandoMock()) return false;
  if (lerSessao()?.perfil !== "super_admin") return false;
  return ler<boolean>(CHAVE_DEMONSTRACAO, false);
}

export function definirDemonstracao(ligada: boolean) {
  gravar(CHAVE_DEMONSTRACAO, ligada);
}

/** Exemplo deve aparecer? Demonstração pura, demonstração da SS ou cliente fictício. */
export const demonstrando = () => usandoMock() || demonstracaoAtiva() || clienteFicticio();

/**
 * Base de exemplo a usar, conforme o modo.
 *
 * Devolve os dados de exemplo em modo de demonstração e uma lista vazia em
 * modo API — nunca os dois misturados.
 *
 * Existe porque o padrão contrário já apareceu em cinco telas: cair no exemplo
 * quando a API não devolve nada. Ligado ao banco real, isso mostra veículos,
 * motoristas e clientes que não existem, sem nada na tela avisando. O usuário
 * confere um número, vê que não bate com a operação, e perde a confiança no
 * sistema inteiro.
 *
 * Lista vazia é honesta. Lista inventada não é.
 */
export function exemploOuVazio<T>(dados: T[]): T[] {
  return demonstrando() ? dados : [];
}

/**
 * Número de exemplo escrito na tela, só com dados de exemplo ligados.
 *
 * Ligado à API vira "—": o valor era literal no código ("66.030 h", "R$ 3.180")
 * e aparecia ao lado do dado real como se fosse medido.
 */
export function ex(valor: string): string {
  return demonstrando() ? valor : "—";
}

/**
 * Módulo sem endpoint no backend.
 *
 * Alguns módulos — manutenção, contratos, multas — não têm origem nenhuma. Para
 * eles o exemplo é a única fonte possível, em qualquer modo, e o selo na tela
 * declara isso. Marcar explicitamente evita que a regra acima os esvazie.
 */
export function exemploSempre<T>(dados: T[]): T[] {
  return dados;
}
