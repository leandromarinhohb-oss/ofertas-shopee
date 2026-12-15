# Robô de Ofertas Shopee (afiliados)

Todo dia, automaticamente:

1. Busca produtos na **API oficial de Afiliados da Shopee** (as categorias que você escolher).
2. Descarta o que não presta (pouco desconto, nota baixa, poucas vendas, comissão baixa, palavras proibidas, produto já divulgado nos últimos dias).
3. Dá uma **nota de 0 a 100** para cada oferta (desconto + vendas + avaliação + comissão) e escolhe as melhores.
4. Gera o **seu link curto de afiliado** (`s.shopee.com.br/...`) com Sub ID para rastrear a origem.
5. Escreve a **legenda pronta** (versão WhatsApp/Telegram e versão Instagram).
6. Atualiza um **painel web** onde você copia legenda/link com um clique e marca o que já postou.

Não precisa instalar nenhuma biblioteca: só Node.js 18 ou mais novo.

---

## ⚠️ Antes de tudo: segurança da sua senha da API

A **Senha** que aparece em *Abrir API* no painel de afiliados dá acesso total à sua conta de afiliado pela API.
- Nunca coloque a senha dentro do código nem em prints/arquivos públicos.
- Se ela já apareceu em algum lugar, clique em **Redefinir** no painel da Shopee para gerar uma nova e use só a nova.
- Ela fica apenas no arquivo `.env` (no seu computador) ou nos *Secrets* do GitHub / variáveis do servidor.

---

## Opção A (recomendada, grátis): GitHub Actions + GitHub Pages

O GitHub roda a coleta todo dia às 07:00 (Brasília) e publica o painel num endereço `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

1. Crie uma conta em github.com e um repositório novo (ex.: `ofertas`).
   - Para o painel funcionar no plano gratuito o repositório precisa ser **público**. Isso expõe só as ofertas e os seus links de afiliado (que são feitos para serem públicos mesmo); a senha da API fica protegida nos *Secrets*.
2. Envie todos os arquivos desta pasta para o repositório (botão **Add file → Upload files**, arrastando a pasta inteira, inclusive a pasta `.github`).
3. Em **Settings → Secrets and variables → Actions → New repository secret**, crie:
   - `SHOPEE_APP_ID` = seu AppID
   - `SHOPEE_APP_SECRET` = sua Senha da API
4. Em **Settings → Pages**: *Source* = **Deploy from a branch**, *Branch* = `main` e pasta **/docs** → Save.
5. Em **Actions**, clique em **Ofertas diárias Shopee → Run workflow** para rodar a primeira vez agora.
6. Depois de 1–2 minutos, abra `https://SEU-USUARIO.github.io/ofertas/`.

Daí em diante roda sozinho todo dia. Para mudar o horário, edite a linha `cron` em `.github/workflows/ofertas-diarias.yml` (o horário é em UTC: Brasília + 3h).

## Opção B: servidor próprio (Render, Railway, VPS…)

Útil se quiser o painel protegido por senha.

```bash
npm start
```

Variáveis de ambiente: `SHOPEE_APP_ID`, `SHOPEE_APP_SECRET`, `PAINEL_SENHA` (protege o painel), `HORA_COLETA` (padrão `07:00`, Brasília), `PORT`.

- O servidor roda a coleta sozinho no horário definido e você pode forçar uma coleta com `POST /coletar`.
- Em planos gratuitos que "dormem" (ex.: Render free) o agendamento não dispara enquanto o serviço estiver dormindo; prefira a Opção A ou um plano pago.

## Testar no seu computador

```bash
cp .env.example .env        # e preencha AppID e Senha
npm run simular             # testa tudo com dados falsos, sem chamar a Shopee
npm run coletar             # coleta real
```
Depois abra `docs/index.html` no navegador. `npm test` roda os testes automáticos.

---

## Ajustando o que o robô procura (`config.js`)

| O quê | Onde | Exemplo |
|---|---|---|
| Quantas ofertas por dia | `quantidadePorDia` | `20` |
| Categorias / palavras-chave | `buscas` | `{ keyword: 'air fryer', sortType: 2, paginas: 1 }` |
| Ordem da busca | `sortType` | 1 relevância · 2 mais vendidos · 3 maior preço · 4 menor preço · 5 maior comissão |
| Máximo por categoria | `maxPorBusca` | `4` |
| Filtros mínimos | `filtros` | desconto 20%, nota 4,5, 100 vendas, comissão 3%, R$10–500 |
| O que pesa mais na nota | `pesos` | desconto 0,35 · vendas 0,25 · nota 0,15 · comissão 0,25 |
| Não repetir produto por | `naoRepetirDias` | `15` |
| Sub IDs do link | `subIds` | `['robo', 'instagram']` |
| Hashtags e chamada | `legenda` | |

Dica: nos relatórios da Shopee você filtra as vendas por Sub ID, então dá para ver quanto veio do robô e de cada rede.

## O que é gerado

- `docs/index.html` — o painel.
- `data/ofertas/AAAA-MM-DD.json` — as ofertas do dia com links e legendas (é daqui que a parte de publicação no Instagram vai ler).
- `data/ofertas/AAAA-MM-DD.csv` — a mesma lista para abrir no Excel.
- `data/ultimas.json` — sempre a coleta mais recente.
- `data/historico.json` — produtos já divulgados (para não repetir).

## Problemas comuns

| Mensagem | O que fazer |
|---|---|
| `Faltam as credenciais` | Configure `SHOPEE_APP_ID` e `SHOPEE_APP_SECRET` (no `.env` ou nos Secrets). |
| Erro mencionando *signature*/*credential* | Senha errada ou foi redefinida no painel; atualize o Secret. |
| `limite/instabilidade da API` | O robô espera e tenta de novo sozinho. Se for frequente, diminua `buscas` ou `paginas`. |
| Poucas ofertas no dia | Filtros muito rígidos: veja a linha "recusados" no log e afrouxe o filtro que mais recusa. |

## Próximo passo

Publicação automática no Instagram (imagem + legenda) lendo `data/ultimas.json`.
