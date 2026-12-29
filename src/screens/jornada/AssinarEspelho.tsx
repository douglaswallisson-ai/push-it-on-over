import { useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { codigoDe, conteudoEspelho, type Assinatura, type Ficha, type TotaisFicha } from "@/lib/fechamento";

/**
 * O que o empregado veria no celular (PROTÓTIPO): confere os dias, assina com o
 * dedo ou diz que algo está errado. Fica só na tela, sem valor legal: na versão
 * real falta confirmar quem está assinando (senha ou código no celular).
 */

type Props = { ficha: Ficha; t: TotaisFicha; periodo: string; onFechar: () => void; onConcluir: (a: Assinatura) => void };

const h = (m: number) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
const dm = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;

export function AssinarEspelho({ ficha, t, periodo, onFechar, onConcluir }: Props) {
  const tela = useRef<HTMLCanvasElement>(null);
  const [desenhou, setDesenhou] = useState(false);
  const [li, setLi] = useState(false);
  const [contestando, setContestando] = useState(false);
  const [texto, setTexto] = useState("");
  const [fim, setFim] = useState<Assinatura | null>(null);

  const ponto = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height] as const;
  };
  const comecar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const ctx = e.currentTarget.getContext("2d")!;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1f2937";
    ctx.beginPath();
    ctx.moveTo(...ponto(e));
  };
  const riscar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const ctx = e.currentTarget.getContext("2d")!;
    ctx.lineTo(...ponto(e));
    ctx.stroke();
    setDesenhou(true);
  };
  const limpar = () => {
    tela.current?.getContext("2d")?.clearRect(0, 0, tela.current.width, tela.current.height);
    setDesenhou(false);
  };

  const concluir = async (contestacao?: string) => {
    const conteudo = conteudoEspelho(ficha, periodo);
    const em = new Date().toISOString();
    const a: Assinatura = contestacao
      ? { situacao: "contestado", conteudo, em, contestacao }
      : { situacao: "assinado", conteudo, em, desenho: tela.current!.toDataURL("image/png"), codigo: await codigoDe(`${conteudo}\n${em}`) };
    onConcluir(a);
    setFim(a);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-h-[94vh] w-[390px] max-w-[95vw] overflow-y-auto rounded-[28px] border-[6px] border-brand-ink p-5 text-[14px]">
        <div>
          <DialogTitle className="text-[16px]">Meu espelho de ponto</DialogTitle>
          <DialogDescription className="text-[13px]">
            {ficha.nome} · {dm(periodo.slice(0, 10))} a {dm(periodo.slice(-10))}
          </DialogDescription>
        </div>
        {fim ? (
          <div className="space-y-3 py-6 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-leaf" />
            <p className="font-semibold">{fim.situacao === "assinado" ? "Espelho assinado" : "Recebemos sua contestação"}</p>
            <p className="text-[13px] text-muted-foreground">
              {fim.situacao === "assinado" ? `${new Date(fim.em).toLocaleString("pt-BR")} · código ${fim.codigo!.slice(0, 12)}` : "O DP vai conferir e enviar o espelho de novo."}
            </p>
            <button type="button" onClick={onFechar} className="w-full rounded-xl bg-brand-navy py-3 font-medium text-white">Fechar</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[["Dias", String(t.dias)], ["Horas", h(t.trabalhado)], ["Extras", h(t.extra50 + t.extra100)]].map(([a, b]) => (
                <div key={a} className="rounded-xl border border-border py-2">
                  <p className="text-[12px] text-muted-foreground">{a}</p>
                  <p className="text-[16px] font-semibold tabular-nums">{b}</p>
                </div>
              ))}
            </div>
            <ul className="max-h-52 divide-y divide-border overflow-y-auto rounded-xl border border-border text-[13px]" aria-label="Dias do mês">
              {ficha.dias.map((d) => (
                <li key={d.dia} className="flex justify-between gap-2 px-3 py-2 tabular-nums">
                  <span>{dm(d.dia)}</span>
                  <span className="text-muted-foreground">{d.entrada ? `${d.entrada} – ${d.saida}` : d.obs}</span>
                  <span className="font-medium">{d.trabalhado ? h(d.trabalhado) : "—"}</span>
                </li>
              ))}
            </ul>
            {contestando ? (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (texto.trim()) void concluir(texto.trim());
                }}
              >
                <label className="block space-y-1">
                  <span className="font-medium">O que está errado?</span>
                  <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} placeholder="Ex.: no dia 12 eu saí às 18h" className="w-full rounded-xl border border-border px-3 py-2" />
                </label>
                <button type="submit" disabled={!texto.trim()} className="w-full rounded-xl bg-coral py-3 font-medium text-white disabled:opacity-40">Enviar para o DP</button>
                <button type="button" onClick={() => setContestando(false)} className="w-full py-1 font-medium text-muted-foreground">Voltar</button>
              </form>
            ) : (
              <div className="space-y-3">
                <div>
                  <p className="mb-1 flex justify-between font-medium">
                    Assine com o dedo
                    <button type="button" onClick={limpar} className="text-[13px] text-brand-blue">Limpar</button>
                  </p>
                  <canvas ref={tela} width={640} height={220} onPointerDown={comecar} onPointerMove={riscar} aria-label="Área da assinatura" className="h-28 w-full touch-none rounded-xl border border-dashed border-border bg-white" />
                </div>
                <label className="flex items-start gap-2 text-[13px]">
                  <input type="checkbox" checked={li} onChange={(e) => setLi(e.target.checked)} className="mt-0.5" /> Conferi os dias e os horários acima.
                </label>
                <button type="button" onClick={() => void concluir()} disabled={!li || !desenhou} className="w-full rounded-xl bg-brand-navy py-3 font-medium text-white disabled:opacity-40">Assinar</button>
                <button type="button" onClick={() => setContestando(true)} className="w-full py-1 font-medium text-coral">Tem algo errado</button>
              </div>
            )}
            <p className="text-center text-[12px] text-muted-foreground">Protótipo: esta assinatura não tem valor legal.</p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
