import type { MotivoFoto, FotoGuardada, Ocupante } from "@/lib/ajudantes-api";
import { cn } from "@/lib/utils";

/**
 * Ilustração da foto da cabine (protótipo): desenho, nunca foto de pessoa real.
 * Com o backend, vira a imagem guardada pela câmera.
 */

const LEITURA: Record<Ocupante, { texto: string; classe: string }> = {
  ajudante: { texto: "Ajudante na cabine", classe: "text-leaf" },
  vazio: { texto: "Banco do ajudante vazio", classe: "text-coral" },
  outra_pessoa: { texto: "Outra pessoa no banco", classe: "text-coral" },
  indefinido: { texto: "Imagem sem visão do banco", classe: "text-gold" },
};
const MOTIVO: Record<MotivoFoto, string> = {
  entrada: "Primeira do dia",
  saida_almoco: "Saída para o almoço",
  volta_almoco: "Volta do almoço",
  saida: "Última do dia",
  divergencia: "Divergência",
  primeira_confirmacao: "Ajudante visto pela 1ª vez",
  ultima_confirmacao: "Ajudante visto pela última vez",
};
const hora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function Pessoa({ x, roupa, pele, bone }: { x: number; roupa: string; pele: string; bone?: string }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M-30 120 Q-30 82 0 80 Q30 82 30 120Z" fill={roupa} />
      <circle cy="60" r="16" fill={pele} />
      {bone && <path d="M-17 56 Q-15 40 0 40 Q15 40 17 56Z" fill={bone} />}
    </g>
  );
}

export function FotoCabine({ foto, veiculo }: { foto: FotoGuardada; veiculo: string }) {
  const l = LEITURA[foto.ocupante];
  return (
    <figure className="overflow-hidden rounded-xl border border-border bg-card">
      <svg viewBox="0 0 240 135" role="img" aria-label={`Ilustração da foto das ${hora(foto.min)}: ${l.texto}`} className="block w-full">
        <rect width="240" height="135" fill="#2c3646" />
        <rect x="14" y="10" width="212" height="44" rx="6" fill="#9fb6c8" />
        {[72, 168].map((x) => (
          <g key={x} fill="#46536a">
            <rect x={x - 32} y="58" width="64" height="70" rx="12" />
            <rect x={x - 15} y="38" width="30" height="24" rx="7" />
          </g>
        ))}
        <Pessoa x={72} roupa="#3f6ea5" pele="#b98563" />
        {foto.ocupante === "ajudante" && <Pessoa x={168} roupa="#f1f1ec" pele="#8d5d42" bone="#ffffff" />}
        {foto.ocupante === "outra_pessoa" && <Pessoa x={168} roupa="#7b4a63" pele="#d7a783" />}
        <circle cx="72" cy="126" r="22" fill="none" stroke="#151c27" strokeWidth="6" />
        {foto.ocupante === "indefinido" && <rect x="112" width="128" height="135" fill="#0d1118" opacity=".94" />}
        <rect y="119" width="240" height="16" fill="#000" opacity=".6" />
        <text x="6" y="130" fontSize="9" fill="#fff" fontFamily="monospace">
          {hora(foto.min)} · {veiculo}
        </text>
        <text x="234" y="130" fontSize="8" fill="#fff" textAnchor="end">ilustração</text>
      </svg>
      <figcaption className="space-y-0.5 px-3 py-2 text-[12px]">
        <p className="font-semibold">{foto.motivos.map((m) => MOTIVO[m]).join(" · ")}</p>
        <p className={cn("font-medium", l.classe)}>{l.texto}</p>
        <p className="text-muted-foreground">
          <a href={`https://www.google.com/maps?q=${foto.lat.toFixed(6)},${foto.lng.toFixed(6)}`} target="_blank" rel="noreferrer" className="underline">
            {foto.lat.toFixed(4)}, {foto.lng.toFixed(4)}
          </a>
          {foto.origem === "programada" && " · foto programada"}
        </p>
      </figcaption>
    </figure>
  );
}
