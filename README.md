# Contagem de Estoque – Info Soluções

App web (PWA) para contagem de estoque com leitura de código de barras, compatível com a Conferência de Estoque do Clipp (substitui o plugin pago "Confere Estoque").

Endereço: https://prstrei-hub.github.io/contagem-estoque/

## Como usar
1. **Gere o arquivo no Clipp** (um dos dois):
   - **Com o plugin pago Confere Estoque:** Estoque › Conferência de Estoque › coloque os produtos na lista › **Exportar**. Gera um `.json`. Para ler código de barras, marque **Código de Barras** como identificador. Deixe "Quantidade em Estoque" marcada para ver a diferença.
   - **Sem o plugin (cliente não tem o botão Exportar):** exporte a grade de produtos do Estoque em **`.csv`**. O app lê esse CSV direto (separado por `;`, textos entre aspas, decimal com vírgula, tanto em ANSI/Windows-1252 quanto em UTF-8).
2. Envie o arquivo (`.json` ou `.csv`) para o celular (WhatsApp, cabo etc.).
3. **No celular (Chrome):** abra o endereço acima › **📂 Carregar arquivo do Clipp (.json ou .csv)**. O app reconhece sozinho se é JSON ou CSV. Para instalar, use o menu do Chrome › "Adicionar à tela inicial".
4. Conte:
   - **📷 Ler código** usa a câmera. Com **Lançamento rápido** ligado, cada leitura soma +1. Desligado, você digita a quantidade (aceita vírgula, ex.: 1,5) e escolhe Somar ou Substituir.
   - Também dá para digitar o código no campo e tocar em OK. Toque num item da lista para corrigir.
   - No CSV, o código do item é o **ID_ESTOQUE** do Clipp. A leitura procura primeiro pelo código (ID_ESTOQUE), depois pelo **código de barras** (COD_BARRA) e depois pela **referência** (REFERENCIA). Assim dá para bipar o código de barras mesmo que o item seja gravado com o código interno.
   - Se o código de barras (ou a referência) estiver em mais de um produto, o app avisa e mostra quais são; no modo rápido ele não soma sozinho, abre a tela de quantidade para você conferir.
   - Itens que não estão na lista são aceitos e aparecem como "fora da lista" (descrição editável).
   - Sem arquivo, use **Lançamento manual**.
5. **📤 Exportar** › Compartilhar (WhatsApp) ou "Só baixar o arquivo". Por padrão **só os itens contados** são exportados. O arquivo de volta é sempre o `.json` da Conferência de Estoque, com o `codigo` = ID_ESTOQUE (código de barras e referência não vão no arquivo).
6. **No Clipp:** Conferência de Estoque › **Importar** › **Importação via arquivo** › selecione o arquivo. Confira a "Qtd Coletada" antes de clicar em **Atualizar cadastros**.

**Novidades (v1.1):**
- Confirmação ao carregar novo arquivo se já houver contagem.
- Botão **↩ Desfazer** (últimas 15 ações).
- Lanterna no scanner (quando o celular permitir).
- Ordenação da lista (recentes, código, descrição, diferença).
- Edição de descrição de itens manuais.
- Backup / Restaurar progresso (menu ⋯).
- Destaque visual mais forte para itens com diferença.
- Melhor acessibilidade (aria-live, labels).

O progresso fica salvo no celular, mesmo se você fechar o navegador. Para começar outra contagem, use o menu ⋯ › Nova contagem.

## Pontos fracos
- Testado só a importação por **código do produto**. A importação por código de barras ou referência no Clipp ainda não foi testada.
- Itens "fora da lista" (código que não existe no Clipp) podem ser recusados ou ignorados pelo Clipp na importação.
- Atualizações do Clipp podem mudar o formato do arquivo, então teste de novo a cada versão.
- A leitura pela câmera depende do celular. No Chrome Android usa o leitor nativo, e nos outros navegadores usa o ZXing, que é mais lento. Códigos amassados ou com pouca luz podem falhar, e nesse caso é só digitar.
- Os dados ficam só no navegador do celular. Se você limpar os dados do Chrome, perde a contagem em andamento. Não há sincronização entre vários celulares.
- Opção "incluir não contados como 0": se você atualizar os cadastros depois, o estoque desses itens é zerado. Use só se tiver certeza.

## Pontos de atenção do CSV
- O CSV traz todos os produtos da grade (inclusive matéria-prima, uso e consumo etc.), não só os da lista de conferência.
- Em alguns cadastros o ID_IDENTIFICADOR é diferente do ID_ESTOQUE; o app usa o ID_ESTOQUE.
- Às vezes a referência de um produto é igual ao código interno de outro (ex.: ALHO KILO, código 8, referência 66; PAO DE QUEIJO, código 66). Como o código interno é procurado primeiro, digitar 66 acha o PAO DE QUEIJO.
- Códigos de barras repetidos em mais de um produto existem em bases reais; o app avisa nesses casos.
- **Ainda não testado:** se o Clipp, ao importar o `.json` de volta pela Conferência de Estoque, casa o `codigo` com o ID_ESTOQUE quando a lista foi montada sem o plugin. Faça um teste com poucos itens antes de usar com cliente.

## Desenvolvimento
- `node test/core.test.js`: testa leitura do arquivo (JSON e CSV), contagem e formato de exportação.
- `test/e2e.js`: teste no navegador com Playwright e bwip-js, rodando um servidor local na porta 8765.
- `vendor/zxing.min.js`: @zxing/library 0.21.3 (Apache-2.0), incluído localmente.
