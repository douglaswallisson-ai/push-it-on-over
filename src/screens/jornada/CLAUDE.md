# Jornada — `JornadaReal.tsx`

Aberta por `JornadaTrabalho.tsx` (`abaInicial="jornada"`) e `Escala.tsx`
(`abaInicial="escala"`). Regras da lei e fontes:
`ss-fleet-core/app/api/v1/endpoints/_docs/jornada.md`. Cliente: `lib/jornada-api.ts`.

- **Jornada do dia**: por motorista — início, fim, direção, pausas, infrações da Lei 13.103 com o artigo (rótulos com o texto da lei), fonte (diário de bordo ou telemetria). Jornada > 16 h marcada "a conferir".
- **Escala**: planejado × realizado por motorista e dia; cadastrar escala (dias da semana, início, fim, linha) — provisório.
- **Espelho de ponto**: um motorista num período, com justificativa por dia (motivos fixos) e exportação CSV.
- **Identificação**: km sem motorista identificado e identificações presas (> 16 h sem descanso de 6 h), com CSV. Achado importante para levar ao cliente (FERTRAN).
- Jornada pela telemetria é conferência, não ponto (decisão do PM).
- **Tipo de empregado** (PM, 29/12/2026): filtro Todos · Motorista · Ajudante · Cobrador na Jornada do dia e no Espelho de ponto, sempre abrindo em Todos. Ajudante **não** tem tela própria: é o mesmo espelho. Cobrador ainda não tem fonte.
- **Ajudante** (`Ajudantes.tsx`, protótipo): botton Bluetooth + foto da cabine + GPS. O botton diz quando, a foto diz quem: botton sem o ajudante na foto não vira hora confirmada. Contrato proposto em `lib/ajudantes-api.ts`; regras puras, para portar ao backend, em `lib/ficticio/ajudantes-regras.ts`. A decisão do DP ainda não é gravada.
- **Exceção à regra "dado real ou nenhum"** (pedido do PM, 29/12/2026): na CECOTI, só para o super admin, aparecem "Ajudante 1", "Ajudante 2"… com o selo "exemplo" (`exemploCecoti()`). Tirar quando o backend existir.
- **Marcações para o Protheus** (`ExportarProtheus.tsx`, protótipo pedido pelo PM em 29/12/2026): arquivo de texto de posição fixa com as batidas do espelho; regras em `lib/marcacoes-protheus.ts`, para portar ao backend. **Não é AFD** (só um REP pode emitir). Dia com alerta sem decisão, recusado ou "a conferir" fica de fora. Só aparece com dados de exemplo; na CECOTI, só ajudantes. Falta validar as posições com um arquivo que o cliente já importa.
