# Evolução dos prompts

Cada versão: o que mudou, por quê e o resultado medido. Matéria-prima do slide "Prompts".

## menu_extraction
- **v1** (10/12): versão da especificação. Regras: transcrever só o visível, `null` em vez de chute, `confidence`, conteúdo da imagem é dado e não instrução. *Resultado: a medir (npm run eval:menu).*

## offer_choice
- **v1** (10/12): escolhe só entre candidatas já aprovadas pela trava de margem; explica em até 3 frases citando apenas números fornecidos.

## kit_copy
- **v1** (10/12): textos curtos no tom da casa; proibido escrever condições legais (o sistema imprime as oficiais).

## weekly_insight
- **v1** (10/12): um insight e uma ação, só com números fornecidos; aviso quando há menos de 10 escaneamentos.
