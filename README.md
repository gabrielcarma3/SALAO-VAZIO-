# Salão Ativo · protótipo para o iFood Comer Fora

Transforma qualquer restaurante em ponto de ativação do Comer Fora em minutos: a IA lê o cardápio, escolhe uma oferta que **cabe na margem** (calculada por código), gera o kit de salão com QR único por peça e o painel mede cada cliente que escaneou, ativou e resgatou.

> Protótipo de case para processo seletivo. Não oficial, sem vínculo com o iFood. Todos os dados são fictícios.

- Especificação completa: [`CLAUDE.md`](CLAUDE.md)
- Progresso: [`docs/PROGRESSO.md`](docs/PROGRESSO.md)
- Evolução dos prompts: [`docs/PROMPTS_CHANGELOG.md`](docs/PROMPTS_CHANGELOG.md)

## Rodar localmente
```bash
cp .env.example .env.local   # preencha as variáveis
npm install
npm run db:setup             # cria tabelas e dados de exemplo
npm run dev
```
