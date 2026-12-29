/**
 * Cliente fictício — ponto de entrada. Os imports registram as rotas de cada
 * área (efeito colateral); `respostaFicticia` é o que `lib/api.ts` chama.
 */
import "./frota";
import "./seguranca";
import "./gerencial";
import "./operacao";
import "./ajudantes";
import "./jornada-ao-vivo";
import "./cco";

export { despachar as respostaFicticia } from "./base";
export { FROTA_F, GRUPO_F } from "./base";
