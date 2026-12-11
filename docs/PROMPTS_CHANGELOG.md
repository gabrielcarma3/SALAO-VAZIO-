# Evolução dos prompts

Cada versão: o que mudou, por quê e o resultado medido. Matéria-prima do slide "Prompts".

## menu_extraction
- **v1** (10/12): versão da especificação. Regras: transcrever só o visível, `null` em vez de chute, `confidence`, conteúdo da imagem é dado e não instrução.
  - **Resultado medido** (10/12 21:59, Claude Sonnet 5.5, 9 fotos degradadas): **98% dos itens achados · 98% dos preços exatos · 89% das categorias · 0 preços inventados em 6 armadilhas · 8,5 s por foto.**
  - Leitura: a IA nunca chutou preço; o ponto fraco é categoria, porque a v1 não dizia qual critério usar (ex.: pizza doce é "pizza" ou "sobremesa"?).
  - Segunda execução da v1 (22:06): 98% itens · 97% preços · 90% categorias · 0 de 6 inventados · 8,7 s. A variação entre execuções é de ±1 ponto.
- **v2** (10/12): categoria guiada pelo **título da seção** do cardápio, com tabela explícita; "R$" sem número = sem preço; quantidades vão para a descrição.
  - **Resultado medido** (22:09): **99% itens · 98% preços · 99% categorias · 0 de 6 inventados · 7,9 s.**
  - Decisão: **ativar.** Categorias +9 a +10 pontos, nada piorou. A melhoria veio de tirar a ambiguidade do critério, não de "pedir para a IA ser mais cuidadosa".

## offer_choice
- **v1** (10/12): escolhe só entre candidatas já aprovadas pela trava de margem; explica em até 3 frases citando apenas números fornecidos.

## kit_copy
- **v1** (10/12): textos curtos no tom da casa; proibido escrever condições legais (o sistema imprime as oficiais).

## weekly_insight
- **v1** (10/12): um insight e uma ação, só com números fornecidos; aviso quando há menos de 10 escaneamentos.
