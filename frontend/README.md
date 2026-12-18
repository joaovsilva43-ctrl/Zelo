# Zelo

**Cuidado de confiança para sua casa.**

Zelo é um aplicativo que conecta famílias (contratantes) a prestadores de cuidado, como babás, com foco em segurança e confiança. O contratante encontra um prestador, contrata o serviço, acompanha o pedido e avalia depois. O prestador se cadastra, define seus serviços e preços e recebe pedidos.

> Projeto acadêmico em desenvolvimento.

---

## Tecnologias

| Parte | Tecnologia |
| --- | --- |
| App (frontend) | React Native com Expo e Expo Router (TypeScript) |
| Versão web | Exportada com `expo export --platform web` |
| Backend | FastAPI (Python), arquivo `backend/server.py` |
| Busca de CEP | API pública ViaCEP |
| Hospedagem do site | Vercel |
| Hospedagem atual do backend | Prévia do Emergent (provisório) |
| Código | GitHub: `joaovsilva43-ctrl/Zelo` |

---

## Estrutura do repositório

```
Zelo/
├── backend/            # API em FastAPI (server.py)
└── frontend/           # App Expo
    ├── app/            # Telas (Expo Router)
    │   ├── (tabs)/     # Abas principais (início, etc.)
    │   ├── book/       # Tela de contratar: [providerId].tsx
    │   ├── booking/    # Acompanhar pedido: [id].tsx
    │   ├── category/   # Lista por categoria: [slug].tsx
    │   ├── provider/   # Perfil do prestador: [id].tsx
    │   ├── urgent/     # Chamado urgente: [bookingId].tsx
    │   └── register.tsx # Cadastro em etapas
    ├── src/            # Componentes, tema (theme.ts, Logo.tsx) e utilitários
    ├── package.json
    └── vercel.json     # Configuração do deploy web
```

---

## Funcionalidades

### Perfis de usuário

- **Contratante:** busca prestadores, contrata, acompanha pedidos e avalia.
- **Prestador:** cadastro com categoria, serviços, faixas de idade atendidas, experiência e apresentação; define preços e turnos; recebe pedidos.
- **Administrador:** não pode ser criado pelo cadastro público (por segurança). Existe como conta própria, com acesso separado.

### Cadastro (`register.tsx`)

- Cadastro em etapas (o prestador passa por 6 passos).
- Dados pessoais: nome, e-mail e senha, com indicador de força da senha.
- Endereço: **CEP, Rua, Número, Bairro e Cidade**.
  - CEP obrigatório, com 8 números.
  - Rua, bairro e cidade são preenchidos automaticamente ao digitar o CEP.
  - Rua e número são obrigatórios (aceita `S/N`).
- Rascunho do cadastro guardado no aparelho, para não perder o que foi digitado.

### Contratar um prestador (`book/[providerId].tsx`)

- Tipo de cobrança e quantidade de horas.
- **Endereço do serviço obrigatório**, com CEP, rua, número, bairro e cidade.
  - Busca automática pelo ViaCEP.
  - O botão "Continuar para pagamento" só avança com CEP válido, rua e número.
  - A mesma regra vale para o **chamado urgente**.
- Campo de recados opcional (por exemplo: idades das crianças).
- O endereço é enviado ao backend como um texto único: `Rua, número - Bairro, Cidade - CEP 00000-000`.

### Endereço salvo (em andamento)

- Ao se cadastrar, o endereço é guardado no aparelho e preenchido sozinho na tela de contratar.
- Limitação: o endereço fica no aparelho ou navegador onde a pessoa se cadastrou. Para valer em qualquer aparelho, o backend precisa de campos novos para CEP, rua e número.

### Outras telas

- Lista de prestadores por categoria.
- Perfil do prestador com avaliações.
- Acompanhamento do pedido (status, a caminho, chegou).
- Chamado urgente.
- Pagamento.

### Visual

- Tema azul, com logo e identidade do Zelo (`theme.ts` e `Logo.tsx`).
- O layout anterior foi preservado na branch `layout-antigo`.

---

## Como rodar localmente

Requisitos: Node.js, Yarn e Git.

```bash
git clone https://github.com/joaovsilva43-ctrl/Zelo.git
cd Zelo/frontend
yarn install --ignore-scripts
```

Crie o arquivo `frontend/.env` (ele **não** vai para o GitHub) com o endereço do backend:

```
EXPO_PUBLIC_BACKEND_URL=https://endereco-do-backend
```

Para abrir o app:

```bash
yarn start
```

Para gerar a versão web:

```bash
yarn build
```

A saída fica na pasta `dist`.

> Use `--ignore-scripts` na instalação: o script `preinstall` (`./scripts/cmd-guard.js`) vindo do Emergent falha fora de lá.

---

## Deploy do site na Vercel

O site está publicado em `zelo-frontend-beta.vercel.app`.

Configuração do projeto na Vercel:

- **Root Directory:** `frontend`
- **Framework Preset:** Other
- **Install Command, Build Command e Output Directory:** vêm do `frontend/vercel.json`

```json
{
  "installCommand": "yarn install --ignore-scripts",
  "buildCommand": "yarn build",
  "outputDirectory": "dist",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

Variável de ambiente (Settings > Environment Variables):

| Nome | Tipo | Observação |
| --- | --- | --- |
| `EXPO_PUBLIC_BACKEND_URL` | **Config** (não Secret) | Endereço do backend, sem `/` no final |

Pontos de atenção:

- A Vercel **não aceita** variáveis `EXPO_PUBLIC_` como Secret.
- No Expo, a variável é gravada no site durante o build. Depois de criar ou mudar, é obrigatório fazer **Redeploy** (sem cache).
- Ao importar o repositório, a Vercel sugere `backend` (FastAPI). Troque para `frontend`.
- O site e o backend só funcionam juntos se o backend estiver acordado. Na prévia do Emergent, a página "Ready to start your preview" aparece quando ele dorme: clique em **Wake up servers** e espere de 3 a 5 minutos.

---

## Histórico do que foi feito

**Deploy do site**

- Criado o `vercel.json` e ajustado o `package.json` para a versão web.
- Corrigido o erro de instalação (`preinstall` / `cmd-guard.js`) com `yarn install --ignore-scripts`.
- Corrigida a variável `EXPO_PUBLIC_BACKEND_URL`, que estava como Secret.
- Site publicado na Vercel.

**Endereço e CEP**

- Tela de contratar com CEP, rua, número, bairro e cidade, todos obrigatórios.
- Cadastro com CEP, rua e número, na mesma ordem.
- Busca automática do endereço pelo ViaCEP.
- Endereço salvo no aparelho para preencher a tela de contratar.

**Segurança**

- Cadastro público só oferece Contratante e Prestador.
- Administrador criado à parte, nunca pelo cadastro.

---

## Pendências e próximos passos

- [ ] Remover o botão de SOS da tela de acompanhar pedido.
- [ ] Corrigir o botão "Retomar serviço": hoje ele volta para o início do app, e deveria voltar para a tela da babá que o contratante estava contratando.
- [ ] Decidir a entrega: site, APK ou os dois.
- [ ] Tirar o backend e o banco do Emergent, para o login funcionar sempre.
- [ ] Salvar CEP, rua e número na conta (exige campos novos no backend).
- [ ] Remover ou esconder o botão de teste do admin antes de divulgar o link.
- [ ] Conferir se o backend libera o endereço da Vercel (CORS).
- [ ] Estados vazios e de carregamento em todas as listas.


---

## Equipe

Para colaborar, peça ao dono do repositório para adicionar seu usuário em **Settings > Collaborators**. Antes de mexer, rode `git pull`, e prefira trabalhar em uma branch própria:

```bash
git checkout -b nome-da-tarefa
```

O arquivo `frontend/.env` deve ser enviado por fora do GitHub.