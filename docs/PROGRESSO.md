# Progresso do Salão Ativo

> Atualizado ao fim de cada fase. Uma sessão nova deve ler `CLAUDE.md` e este arquivo antes de continuar.

## Fases
| Fase | Status | Observações |
|---|---|---|
| F0 Infra | ✅ código pronto · ⏳ deploy | Next 16, Postgres, health, cron, região gru1. Falta: projeto no Vercel + Supabase + variáveis |
| F1 Base | ✅ | Esquema + RLS, seed (demo + 30 restaurantes, 4 semanas), landing, visão iFood, admin (preparar banco / zerar demo / recriar rede) |
| F2 Cadastro + cardápio IA | ⏳ próxima | |
| F3 Oferta | 🟡 motor pronto | `src/lib/offers/engine.ts` + 11 testes unitários |
| F4 Kit | ⏳ | |
| F5 Cliente + caixa | ⏳ | |
| F6 Painel + rede | 🟡 rede pronta | métricas em `src/lib/metrics` |
| F7 Admin | 🟡 básico | falta prompts, travas, log |
| F8 Blindagem | ⏳ | |
| F9 Apresentação | ⏳ | |

## Decisões recentes
Ver CLAUDE.md, seção 18.
