# Progresso do Salão Ativo

> Atualizado ao fim de cada fase. Uma sessão nova deve ler `CLAUDE.md` e este arquivo antes de continuar.

## Fases
| Fase | Status | Observações |
|---|---|---|
| F0 Infra | ✅ código pronto · ⏳ deploy | Next 16, Postgres, health, cron, região gru1. Falta: projeto no Vercel + Supabase + variáveis |
| F1 Base | ✅ | Esquema + RLS, seed (demo + 30 restaurantes, 4 semanas), landing, visão iFood, admin (preparar banco / zerar demo / recriar rede) |
| F2 Cadastro + cardápio IA | ✅ | Assistente de 5 passos, leitura em streaming, tabela editável, 3 cardápios fictícios |
| F3 Oferta | ✅ | Motor + 11 testes + escolha da IA validada contra a lista; aprovação recalcula no servidor |
| F4 Kit | ✅ | Textos da IA, impressão A6/A5, story PNG, modo apresentação, gerar novo kit |
| F5 Cliente + caixa | ✅ | /r/[code], conta iFood simulada, código com validade, caixa, celular atualiza sozinho |
| F6 Painel + rede | ✅ | Painel ao vivo (polling 2 s), funil, por peça, feed, análise da IA |
| F7 Admin | ✅ | Prompts versionados (testar → ativar → voltar), travas editáveis, log de IA com custo e latência, demo e banco |
| F8 Blindagem | 🟡 | Rate limit em todas as ações com IA; 3 testes E2E; avaliação com 9 fotos degradadas na aba Avaliação do admin; página /processo. Falta: validar IA real em produção e revisão mobile no celular |
| F9 Apresentação | ⏳ | |

## Testes
- `npm test`: 11 unitários do motor de oferta
- `npm run test:e2e`: 2 caminhos completos (cadastro → kit; demo → ativação → caixa → resgate). Passando em modo IA simulado.

## Pendente de validação em produção
- Chamadas reais à Anthropic (leitura do cardápio em streaming, oferta, kit, análise): só testáveis com a chave no Vercel.

## Decisões recentes
Ver CLAUDE.md, seção 18.
