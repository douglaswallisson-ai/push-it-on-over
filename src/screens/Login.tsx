import { useEffect, useState } from "react";
import { useNavigate } from "@/lib/router-compat";
import { entrar, entrarComPerfil, pedirRedefinicaoSenha } from "@/lib/session";
import { entrarNaApi, entrarPorTicket } from "@/lib/auth-api";
import { temApiConfigurada } from "@/lib/modo";
import { ArrowRight, Eye, EyeOff, Lock, Mail, Sparkles } from "lucide-react";
import { SSOrb } from "@/components/ss/brand/SSOrb";
import { SSLogo } from "@/components/ss/brand/SSLogo";
import { Button } from "@/components/ss/ui/button";
import { Field } from "@/components/ss/ui/field";
import heroImg from "@/assets/hero-fleet.jpg";

/**
 * Login em duas colunas: marca à esquerda, acesso à direita.
 *
 * A tela antiga gastava 100% da largura num formulário de 370px e não dizia
 * nada — nenhum posicionamento, nenhuma marca além do logo. Aqui a coluna da
 * esquerda carrega o discurso do site (slogan, orb girando, números) e a da
 * direita fica limpa, com o formulário como único foco. Em telas < lg a coluna
 * de marca vira uma faixa compacta no topo.
 */

const STATS = [
  { k: "−28%", v: "meta de custo por km" },
  { k: "+40%", v: "meta de vida útil dos pneus" },
  { k: "24/7", v: "monitoramento com IA" },
];

/**
 * Perfil da interface a partir do usuário devolvido pela API.
 *
 * `master` vem como 1 ou 0, não como booleano — comparar com `true` daria falso
 * para o administrador e o seletor de cliente nunca apareceria.
 */
export function perfilDoUsuario(u: { master?: number | boolean | null; user_mova?: number | boolean | null } | null | undefined) {
  // Usuário SS (user_mova) é super admin no backend também.
  const ehMaster = u?.master === 1 || u?.master === true || u?.user_mova === 1 || u?.user_mova === true;
  return ehMaster ? ("super_admin" as const) : ("gestor" as const);
}

export default function Login() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  /**
   * Entrada vinda do sistema atual.
   *
   * Se a URL trouxer um ticket, valida e entra direto — o usuário nem vê esta
   * tela. É o que permite migrar de forma gradual, sem obrigar todo mundo a
   * aprender um login novo de uma vez.
   */
  useEffect(() => {
    const ticket = new URLSearchParams(window.location.search).get("ticket");
    if (!ticket || !temApiConfigurada()) return;

    setLoading(true);
    entrarPorTicket(ticket)
      .then((perfil) => {
        entrarComPerfil({
          nome: perfil?.name ?? perfil?.login ?? "Usuário",
          email: perfil?.email ?? "",
          organizacao: perfil?.account_name ?? "SS Telemática",
          // Mesmo motivo do login por senha abaixo: conta não é grupo.
          organizacaoId: perfil?.group_id != null ? String(perfil.group_id) : "",
          perfil: perfilDoUsuario(perfil),
        });
        navigate("/app");
      })
      .catch((e) => {
        setErro(e instanceof Error ? e.message : "Não foi possível entrar pelo link.");
        setLoading(false);
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [modo, setModo] = useState<"login" | "recuperar">("login");
  const [enviado, setEnviado] = useState(false);

  /**
   * Cria a sessão de verdade e só então navega. Antes era um setTimeout que
   * entrava no sistema com qualquer coisa (ou com nada) preenchida.
   */
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);

    // Sem API configurada (demonstração publicada) a validação é local, para
    // entrar sem depender de rede. Ligado à API, autentica de verdade.
    if (!temApiConfigurada()) {
      const r = entrar(email, senha);
      if (!r.ok) {
        setErro(r.erro ?? "Não foi possível entrar.");
        setLoading(false);
        return;
      }
      navigate("/app");
      return;
    }

    try {
      const { perfil } = await entrarNaApi(email, senha);
      // A sessão local segue existindo, mas agora espelha o usuário real
      // devolvido pela API — nome, conta e perfil vêm de mova.users.
      entrarComPerfil({
        nome: perfil?.name ?? perfil?.login ?? email,
        email: perfil?.email ?? email,
        // Nunca cair no nome do usuário: `perfil.name` é a pessoa, não a
        // empresa, e o rótulo da organização passava a mostrar "Douglas
        // Morais" onde deveria estar o cliente. Sem nome de conta, é melhor um
        // rótulo neutro que a interface substitui ao carregar as unidades.
        organizacao: perfil?.account_name ?? "SS Telemática",
        // Só o grupo serve aqui — nunca a conta. `organizacaoId` vira o
        // `group_id` das consultas (ver escopo-ativo), e `account_id` é outra
        // numeração: a conta 539 mandada como grupo 539 não casa com veículo
        // nenhum e a frota inteira aparece vazia, sem erro. O `/auth/me` não
        // devolve grupo (os grupos vêm de user_group_access), então o normal é
        // ficar vazio, e vazio significa "todo o escopo do usuário".
        organizacaoId: perfil?.group_id != null ? String(perfil.group_id) : "",
        perfil: perfilDoUsuario(perfil),
      });
      navigate("/app");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível entrar.");
      setLoading(false);
    }
  }

  function handleRecuperar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    const r = pedirRedefinicaoSenha(email);
    if (!r.ok) {
      setErro(r.erro ?? "Não foi possível enviar.");
      return;
    }
    setEnviado(true);
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.1fr_0.9fr] xl:grid-cols-[1.2fr_0.8fr]">
      <BrandPanel />

      <section className="flex min-h-[70vh] items-center justify-center px-6 py-12 lg:min-h-screen lg:py-16">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <SSLogo size={36} />
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-foreground">Acesse sua operação</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Entre com as credenciais da sua conta SS Telemática.
          </p>

          {modo === "login" && (
          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <Field
              label="E-mail"
              icon={Mail}
              type="email"
              name="email"
              autoComplete="username"
              placeholder="voce@empresa.com.br"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Field
              label="Senha"
              icon={Lock}
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
              trailing={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />

            <div className="flex items-center justify-between">
              <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  name="remember"
                  className="h-4 w-4 cursor-pointer rounded border-input accent-[var(--brand-navy)]"
                />
                Lembrar de mim
              </label>
              <button
                type="button"
                onClick={() => {
                  setModo("recuperar");
                  setErro(null);
                  setEnviado(false);
                }}
                className="text-sm font-medium text-primary transition-colors hover:text-accent"
              >
                Esqueci minha senha
              </button>
            </div>

            {erro && (
              <p role="alert" className="rounded-lg bg-coral-tint px-3 py-2 text-sm font-medium text-coral">
                {erro}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? "Entrando…" : "Entrar"}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>
          )}

          {/* Redefinição de senha — o link antes era href="#". */}
          {modo === "recuperar" && (
            <form onSubmit={handleRecuperar} className="mt-8 space-y-5">
              {enviado ? (
                <div className="space-y-4">
                  <div className="rounded-lg bg-leaf-tint px-4 py-3 text-sm text-leaf">
                    <p className="font-semibold">Pedido registrado.</p>
                    <p className="mt-1">
                      Se houver conta para <strong>{email}</strong>, as instruções de redefinição serão enviadas
                      para esse endereço.
                    </p>
                  </div>
                  <Button type="button" size="lg" className="w-full" onClick={() => setModo("login")}>
                    Voltar para o acesso
                  </Button>
                </div>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Informe o e-mail da conta. Enviaremos as instruções para redefinir a senha.
                  </p>
                  <Field
                    label="E-mail"
                    icon={Mail}
                    type="email"
                    name="email-recuperar"
                    autoComplete="username"
                    placeholder="voce@empresa.com.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  {erro && (
                    <p role="alert" className="rounded-lg bg-coral-tint px-3 py-2 text-sm font-medium text-coral">
                      {erro}
                    </p>
                  )}
                  <Button type="submit" size="lg" className="w-full">
                    Enviar instruções
                  </Button>
                  <button
                    type="button"
                    onClick={() => setModo("login")}
                    className="w-full text-center text-sm font-medium text-muted-foreground hover:text-foreground"
                  >
                    Voltar para o acesso
                  </button>
                </>
              )}
            </form>
          )}

          <div className="mt-8 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">Primeiro acesso?</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <a
            href="#"
            className="mt-4 flex items-center justify-center gap-2 text-sm font-medium text-foreground transition-colors hover:text-primary"
          >
            Falar com o suporte SS
            <ArrowRight className="h-3.5 w-3.5" />
          </a>

          <p className="mt-12 text-center text-xs text-muted-foreground/80">
            © {new Date().getFullYear()} SS Telemática · v2.0
          </p>
        </div>
      </section>
    </div>
  );
}

/** Coluna de marca: gradiente do site + foto em Ken Burns + discurso. */
function BrandPanel() {
  return (
    <section className="relative flex flex-col justify-between overflow-hidden bg-gradient-hero px-8 py-10 text-white lg:px-14 lg:py-14">
      <div className="absolute inset-0 opacity-40">
        <img
          src={heroImg}
          alt=""
          className="animate-ken-burns h-full w-full object-cover"
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[oklch(0.18_0.06_260)]/70 via-[oklch(0.18_0.06_260)]/55 to-[oklch(0.18_0.06_260)]" />
      </div>

      <div className="relative">
        <SSLogo size={40} tone="light" />
      </div>

      <div className="relative animate-rise-in py-12 lg:py-0">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[12px] font-medium tracking-wide backdrop-blur">
          <Sparkles className="h-3.5 w-3.5 text-brand-green" />
          DA TELEMETRIA À DECISÃO
        </span>

        <h2 className="mt-6 text-4xl font-bold leading-[1.05] tracking-tight xl:text-6xl">
          Não entregamos dados.
          <br />
          <span className="text-gradient">Entregamos decisão.</span>
        </h2>

        <p className="mt-5 max-w-md text-base text-white/75">
          A plataforma interpreta cada quilômetro rodado e devolve o que realmente importa:{" "}
          <strong className="font-semibold text-white">a próxima decisão certa.</strong>
        </p>

        <div className="mt-10 flex items-center gap-5">
          <SSOrb size={84} halo className="text-brand-green" />
          <p className="max-w-[220px] text-sm text-white/60">
            A inteligência da SS rodando 24/7 na sua operação.
          </p>
        </div>
      </div>

      <div className="relative grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-8">
        {STATS.map((s) => (
          <div key={s.k}>
            <div className="font-display text-2xl font-bold text-brand-green xl:text-3xl">{s.k}</div>
            <div className="mt-1 text-[12px] leading-snug text-white/60">{s.v}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
