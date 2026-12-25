# Atlas Finance

Sistema web de gestão financeira pessoal: contas, categorias, receitas, despesas,
transferências entre contas, saldos calculados e dashboard.

- **Backend:** Python, FastAPI, SQLAlchemy 2, Alembic, PostgreSQL 16, JWT, Argon2 (pwdlib).
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4.

![Painel com dados fictícios](docs/dashboard.png)

## Primeiro acesso no Windows

Instale o Docker Desktop com contêineres Linux e abra o programa. Extraia todo o ZIP, abra o PowerShell na pasta de `iniciar.ps1` e execute

```powershell
.\iniciar.ps1
```

O script cria o arquivo local `.env` com valores aleatórios se ele ainda não existir. Preserva configurações já existentes. Quando terminar, abra **http://localhost:3000** e escolha **Criar conta**. Use uma senha com 12 a 128 caracteres. Cadastre uma conta bancária com o saldo inicial, crie categorias e registre uma receita ou despesa. Para transferências são necessárias duas contas ativas.

## Alternativa com Docker Compose

Se a sua máquina não executar scripts PowerShell, ou se estiver no Linux/macOS, copie `.env.example` para `.env` na raiz. Defina uma senha do banco e uma chave JWT diferente e aleatória, com pelo menos 32 caracteres. Gere cada valor separadamente com `python -c "import secrets; print(secrets.token_urlsafe(48))"`.

```sh
docker compose -f docker-compose.yml -f compose.app.yml up -d --build --wait
```

Use exatamente `http://localhost:3000` para que a origem coincida com `APP_ORIGIN`. O backend aplica as migrações automaticamente. Para parar sem apagar os dados, execute

```sh
docker compose -f docker-compose.yml -f compose.app.yml down
```

O volume do PostgreSQL mantém os dados. Ao atualizar um projeto existente, faça backup do banco e mantenha o arquivo `.env`, as credenciais e o nome de projeto do Compose. Não envie o arquivo `.env` ao GitHub.

## Recursos da interface

- Cadastro, login e logout em português, com cookie HttpOnly.
- Histórico com filtros, edição, remoção e paginação de 20 itens. **Exportar página (CSV)** baixa apenas a página visível.
- Categorias podem ser reativadas. Para editar um lançamento vinculado a uma conta ou categoria inativa, reative-a primeiro.
- O painel compara receitas e despesas dos meses com dados. O período filtra o resultado e os gráficos. O saldo das contas ativas e os dez últimos lançamentos são globais.

[Ver a tela de acesso](docs/login.png)

## Desenvolvimento manual

Requer Python 3.12, Node.js 24 e PostgreSQL 16.

### 1. Banco de dados

```bash
cp .env.example .env
# Preencha o .env antes de iniciar o banco.
docker compose up -d
```

`POSTGRES_PORT`
precisa ser um número e `JWT_SECRET_KEY` precisa ter pelo menos 32 caracteres.

### 2. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

A documentação interativa fica em `http://127.0.0.1:8000/docs`.

### 3. Frontend

Crie `frontend/.env.local` a partir de `frontend/.env.example`:

- `API_BASE_URL`: URL base da API, terminando em `/api/v1`.
- `APP_ORIGIN`: origem do próprio frontend (usada na verificação de CSRF).

```bash
cd frontend
npm ci
npm run dev
```

## Testes

Os testes de backend rodam contra um PostgreSQL real, em um banco separado
(por padrão `atlas_test`; altere com `TEST_POSTGRES_DB`). Antes da primeira
execução, crie o banco com o mesmo usuário do `.env`. Os testes aplicam as
migrations do zero a cada sessão.

```bash
cd backend
pip install -r requirements-dev.txt
pytest -q
```

Os 47 testes da API cobrem contas, categorias, transações, transferências, histórico do Atlas,
saldos, dashboard, exigência de autenticação e isolamento entre usuários.
Há um teste de regressão para o erro de nome de conta duplicado, que antes
retornava 500 em vez de 409.

## Arquitetura

### Backend

Organizado em camadas: `models` (tabelas), `schemas` (validação de entrada e
saída), `repositories` (consultas), `services` (regras de negócio) e `api/routes`
(endpoints). Todos os endpoints financeiros exigem autenticação e só enxergam
dados do próprio usuário. Recursos de outros usuários respondem 404, sem revelar
se o ID existe.

### Frontend

O token JWT fica em cookie `HttpOnly` e nunca é acessível ao JavaScript do
navegador. O navegador chama `/api/backend/...`, um proxy no próprio Next.js que
anexa o token e só encaminha recursos conhecidos (`accounts`, `categories`,
`transactions`, `dashboard`, `atlas`). O `proxy.ts` redireciona para o login quando falta o cookie.
A API valida o JWT, o usuário ativo e as permissões de cada consulta. Se a API rejeita uma sessão, o navegador volta à página de entrada. Ali o proxy verifica o cookie antes de removê-lo.

### Desempenho do login

Ao focar o formulário, o navegador solicita uma preparação em segundo plano. A rota `POST /api/auth/prepare` chama `/health/db` sem credenciais. Solicitações simultâneas compartilham a mesma preparação na instância do frontend. Após sucesso, essa instância dispensa novas verificações por dois minutos. A autenticação pode prosseguir imediatamente, mesmo que a preparação demore ou falhe. Não há chamadas periódicas para manter o servidor ligado.

A API reserva a tentativa de login e consulta as credenciais em uma única operação no PostgreSQL. O limite de tentativas é aplicado antes da verificação da senha com Argon2. O painel consulta `/dashboard/summary` uma vez e recebe os indicadores de contas e categorias ativas junto com os totais. O navegador e o servidor não armazenam os dados financeiros em cache compartilhado.

Para avaliar o tempo de entrada, meça do envio do formulário até o saldo aparecer. Compare separadamente a primeira visita após inatividade e as seguintes. Nos planos que suspendem serviços, a inicialização da API e do PostgreSQL pode dominar o tempo da primeira visita. Para reduzir a latência entre serviços, prefira implantar a API e o banco em regiões próximas.

## Decisões de modelagem

- **Valores monetários** são `Numeric(14, 2)` no banco e `Decimal` no Python.
  Nunca usamos ponto flutuante. A API devolve valores como strings decimais.
- **Saldo atual** não é armazenado. Ele é calculado como
  `saldo inicial + movimentações`, em uma única consulta SQL. Assim o saldo
  não pode ficar inconsistente com o histórico.
- **Transferências** são uma única linha com conta de origem e de destino.
  Um `CHECK` garante que origem e destino são diferentes e que transferências
  não têm categoria. Transferências não entram em receitas nem despesas do
  dashboard, porque são movimentos internos.
- **Saldo total** soma apenas contas ativas. Contas desativadas mantêm seu
  histórico, mas não entram em novas transações.
- **Constraints no banco** (valor positivo, tipo válido, destino coerente com
  o tipo, unicidade de nome por usuário) protegem a integridade mesmo se a
  camada de aplicação falhar.

## Testes da interface

Use uma instância de desenvolvimento descartável, pois os testes criam usuários e transações. Os testes da API truncam tabelas e exigem um banco exclusivo terminado em `_test`. Para o Playwright, deixe o frontend e a API no ar, abra outro terminal em `frontend` e execute

```sh
npm ci
npx playwright install chromium
npm run lint
npm test
```

A automação em `.github/workflows/ci.yml` cria bancos separados para as duas suítes, compila a interface e executa os testes de integração em cada push ou pull request.

## Hospedagem e segurança

O GitHub Pages serve arquivos estáticos. Este projeto exige um servidor Node, a API e um banco persistente. O Compose está configurado para uso local. Para hospedagem pública, configure HTTPS, ajuste `APP_ORIGIN` para a origem pública sem barra final, mantenha banco e API em rede privada, use segredos próprios e estabeleça backups. O login admite cinco tentativas por e-mail em 60 segundos, com reinício após sucesso. Adote também limites por IP no proxy de entrada antes de expor a aplicação.

## Relatórios de gastos e Assistente Atlas

Em **Relatórios**, escolha o mês final e clique em **Aplicar** ou selecione 1, 3, 6 ou 12 meses. A aplicação gera o relatório sob demanda com os lançamentos das contas do usuário, inclusive o histórico de contas desativadas. Transferências internas ficam fora dos totais.

- Para um mês, o gráfico agrupa dias 1–7, 8–14 e assim por diante até o último dia do período. Para intervalos maiores, mostra cada mês, incluindo os sem movimentação. O mês em andamento termina na data atual do servidor.
- O painel principal mantém os filtros de datas livres. Os gráficos permitem alternar entre barras, linhas, tabela e rosca conforme a série. Clique em uma barra, um ponto, uma fatia ou uma categoria para abrir o histórico já filtrado.
- **CSV** exporta totais, evolução e categorias de todo o período. **Imprimir / PDF** abre a impressão do navegador. Selecione Salvar como PDF para guardar uma cópia. A simulação não entra no relatório.
- O assistente usa regras locais na API. Compara receitas e despesas, sinaliza gastos sem categoria, destaca a categoria de maior peso e simula uma redução de 5%. Quando há quatro meses encerrados com despesas, avalia aumentos em relação à média dos três anteriores. O simulador permite mudar a categoria e a porcentagem. As estimativas dependem dos registros disponíveis e não alteram saldos.
- A rota autenticada `GET /api/v1/dashboard/report?month=2026-06&months=6` aceita o mês final no formato AAAA-MM. A ausência de parâmetros seleciona o mês atual. Não há envio de dados a modelos externos, agendamento ou necessidade de chaves adicionais.

![Exemplo com dados fictícios](docs/relatorios.png)

## Atlas

A página **Atlas** em `/atlas` oferece uma conversa por usuário. Selecione um mês, digite uma pergunta ou use os atalhos. Experimente perguntar “Quanto gastei em junho de 2025?”, depois “E com alimentação?” e “E se eu reduzir 10%?”. Use os nomes das categorias cadastradas. Os links nas respostas abrem os lançamentos filtrados, as contas ou o relatório correspondente.

O assistente usa regras locais para interpretar perguntas sobre as finanças. O saldo é o atual das contas ativas. As perguntas sobre gastos e receitas usam o mês consultado. Uma nova pergunta pode retomar o assunto da resposta anterior. As respostas antigas mostram os valores da época da consulta, mesmo que os lançamentos mudem depois.

O PostgreSQL guarda as perguntas, respostas, datas e contexto. Evite enviar senhas e dados pessoais desnecessários. Ao entrar novamente, inclusive em outro dispositivo, a página carrega as últimas 25 trocas e permite buscar as anteriores. Para excluir o histórico da conta, use a lixeira e confirme em **Apagar conversa**. Essa ação preserva os dados financeiros. Atualize a página para ver alterações feitas em outra sessão.

O backend atende `GET`, `POST` e `DELETE` em `/api/v1/atlas/messages`, com autenticação. Execute `alembic upgrade head` na pasta `backend` antes de iniciar a nova versão da API. Se o comando de inicialização no Render já inclui essa etapa, a tabela `atlas_turns` será criada no próximo deploy. O chat usa as mesmas variáveis de ambiente do restante da aplicação.

![Página Atlas com dados fictícios](docs/atlas.png)
