import { useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { Download, FileDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { espelhoAjudanteQuery, exemploCecoti } from "@/lib/ajudantes-api";
import { baixarArquivo } from "@/lib/export";
import { espelhoQuery } from "@/lib/jornada-api";
import { LEIAUTE_PADRAO, campos, deAjudante, deMotorista, gerarArquivo, problemaMatricula } from "@/lib/marcacoes-protheus";
import { mensagemErro } from "@/lib/suporte-api";
import { chave, type Abrir, type Decisoes } from "./Ajudantes";

/**
 * Marcações do espelho para o Ponto Eletrônico do Protheus (PROTÓTIPO, só com
 * dados de exemplo). Não é AFD; regras em `lib/marcacoes-protheus.ts`.
 */

export type EmpregadoExportar = { tipo: "motorista" | "ajudante"; id: number; nome: string; matricula: string | null };
type Props = { g: string; pessoas: EmpregadoExportar[]; inicio: string; fim: string; decisoes: Decisoes; onAjudante: Abrir };

const campo = "h-9 w-full rounded-lg border border-border bg-white px-3 text-[13px]";
const dataBr = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const id = (p: EmpregadoExportar) => `${p.tipo}:${p.id}`;

export function ExportarProtheus(p: Props) {
  const [aberto, setAberto] = useState(false);
  const dias = (Date.parse(p.fim) - Date.parse(p.inicio)) / 86_400_000;
  const periodoBom = dias >= 0 && dias <= 30;
  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <button
        type="button"
        onClick={() => setAberto(true)}
        disabled={!p.pessoas.length || !periodoBom}
        title={periodoBom ? undefined : "Escolha um período de até 31 dias"}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-2 text-[13px] font-medium hover:bg-secondary disabled:opacity-40"
      >
        <FileDown className="h-4 w-4" /> Marcações para o Protheus
      </button>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Marcações para o Protheus</DialogTitle>
          <DialogDescription>
            Entrada, almoço e saída de {dataBr(p.inicio)} a {dataBr(p.fim)}, em arquivo de texto. As horas são calculadas no Protheus.
          </DialogDescription>
        </DialogHeader>
        <Conteudo {...p} fechar={() => setAberto(false)} />
      </DialogContent>
    </Dialog>
  );
}

function Conteudo({ g, pessoas, inicio, fim, decisoes, onAjudante, fechar }: Props & { fechar: () => void }) {
  const [quem, setQuem] = useState("");
  const [relogio, setRelogio] = useState(LEIAUTE_PADRAO.relogio);
  const [tamanho, setTamanho] = useState(LEIAUTE_PADRAO.tamanhoMatricula);
  const leiaute = { relogio, tamanhoMatricula: tamanho };
  const escolhidas = quem ? pessoas.filter((x) => id(x) === quem) : pessoas;
  const motoristas = escolhidas.filter((x) => x.tipo === "motorista");
  const ajudantes = escolhidas.filter((x) => x.tipo === "ajudante");
  const qm = useQueries({ queries: motoristas.map((x) => espelhoQuery(g, x.id, inicio, fim)) });
  const qa = useQueries({ queries: ajudantes.map((x) => espelhoAjudanteQuery(g, x.id, inicio, fim)) });

  const erro = [...qm, ...qa].find((q) => q.error)?.error;
  if (erro) return <p className="rounded-lg border border-coral-line bg-coral-tint px-4 py-3 text-[13px]">{mensagemErro(erro)}</p>;
  const pronto = [...qm, ...qa].every((q) => q.data);
  const fichas = pronto
    ? [
        ...qm.map((q, i) => deMotorista(q.data!, motoristas[i].nome, motoristas[i].matricula)),
        ...qa.map((q) => deAjudante(q.data!, (r) => decisoes[chave(r)])),
      ]
    : [];
  const arquivo = gerarArquivo(fichas, leiaute);
  const fora = fichas.flatMap((f) => f.fora.map((d) => ({ ...d, nome: f.nome })));
  const semMatricula = fichas.flatMap((f) => {
    const motivo = problemaMatricula(f.matricula, leiaute);
    return motivo ? [`${f.nome}: ${motivo}`] : [];
  });

  const baixar = () => {
    baixarArquivo(arquivo.texto, `EXEMPLO-marcacoes-protheus_${inicio}_${fim}.txt`, "text/plain;charset=us-ascii");
    toast.success(`${arquivo.linhas.length} marcações no arquivo.`);
  };

  return (
    <div className="space-y-4 text-[13px]">
      <p className="rounded-lg border border-border bg-secondary/50 px-4 py-3">
        <b>Protótipo com dados de exemplo.</b> Use só na base de testes do Protheus: uma matrícula de exemplo pode ser igual à de um empregado real. Este arquivo não é AFD e não substitui o relógio de ponto.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1">
          <span className="text-muted-foreground">Quem vai no arquivo</span>
          <select value={quem} onChange={(e) => setQuem(e.target.value)} className={campo}>
            <option value="">Todos da lista ({pessoas.length})</option>
            {pessoas.map((x) => <option key={id(x)} value={id(x)}>{x.nome}</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-muted-foreground">Código do relógio</span>
          <input value={relogio} inputMode="numeric" onChange={(e) => setRelogio(e.target.value.replace(/\D/g, "").slice(0, 3))} className={campo} />
        </label>
        <label className="space-y-1">
          <span className="text-muted-foreground">Tamanho da matrícula</span>
          <select value={tamanho} onChange={(e) => setTamanho(Number(e.target.value))} className={campo}>
            {[4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => <option key={n} value={n}>{n} posições</option>)}
          </select>
        </label>
      </div>

      {!pronto ? (
        <p className="flex items-center gap-2 py-4 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Juntando as marcações…</p>
      ) : (
        <>
          <p>
            <b>{arquivo.linhas.length} marcações</b> de {arquivo.dias} jornadas vão no arquivo. <b>{fora.length} dias ficam de fora</b> até alguém conferir.
          </p>
          {semMatricula.length > 0 && (
            <div className="rounded-lg border border-coral-line bg-coral-tint px-4 py-3">
              <b>Empregados fora do arquivo</b>
              <ul>{semMatricula.map((s) => <li key={s}>{s}</li>)}</ul>
            </div>
          )}
          {fora.length > 0 && (
            <ul className="max-h-44 divide-y divide-border overflow-y-auto rounded-lg border border-border" aria-label="Dias fora do arquivo">
              {fora.map((d) => (
                <li key={`${d.nome}|${d.dia}`} className="flex items-center gap-3 px-3 py-2">
                  <span className="tabular-nums">{dataBr(d.dia)}</span>
                  <span className="min-w-0 flex-1"><b>{d.nome}</b> · {d.motivo}</span>
                  {d.ajudante && (
                    <button
                      type="button"
                      className="font-medium text-brand-blue hover:underline"
                      onClick={() => {
                        const regra = qa.find((q) => q.data?.ajudante_id === d.ajudante!.ajudante_id)!.data!.regra;
                        fechar();
                        onAjudante(d.ajudante!, regra);
                      }}
                    >
                      Conferir
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1 font-semibold">Posições para o cadastro do relógio</p>
              <table className="w-full">
                <tbody className="divide-y divide-border">
                  {campos(leiaute).map((c) => (
                    <tr key={c.nome}><td className="py-1">{c.nome}</td><td className="py-1 text-right tabular-nums">{c.de} a {c.ate}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <p className="mb-1 font-semibold">Primeiras linhas</p>
              <pre className="overflow-x-auto rounded-lg border border-border bg-secondary/50 p-3 font-mono text-[12px]">{arquivo.linhas.slice(0, 8).join("\n") || "Nenhuma marcação"}</pre>
            </div>
          </div>
          {exemploCecoti() && <p className="text-muted-foreground">Nesta empresa vão só os ajudantes de exemplo. Os motoristas reais ficam de fora.</p>}
          <button
            type="button"
            onClick={baixar}
            disabled={!arquivo.linhas.length || !Number(relogio)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-navy px-4 py-2 font-medium text-white disabled:opacity-40"
          >
            <Download className="h-4 w-4" /> Baixar arquivo (.txt)
          </button>
        </>
      )}
    </div>
  );
}
