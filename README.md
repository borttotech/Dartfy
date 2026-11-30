# Dartfy — Webapp

: Organize o Meet, chame a galera pelo WhatsApp, feche a lista, pague no Pix e todo mundo ganha cortesia no bar!

Trata-se de um Webapp, com instalação (criação de Ícone com Link), conectado a uma base Supabase, com recurso de envio de mensagem de texto por WhatsApp (talvez seja necessário uma API ou Plugin) e Checkout de pagamento pelo Marcado Pago (Tenho a conta e os Tokens de Acesso).



# Stack

: Next.js 16 (App Router) · React 19 · Tailwind 4 · Supabase SSR · Server Actions · TypeScript estrito.



## Rodar

``` bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck
npm run build
```



## Imagens

* Image Splash: "C:\\Users\\Victor\\OneDrive\\Bortto Tech Web Systems\\GAG Projects\\Dartfy\\Imagens\\Dartfy\\AppSplash.jpg"
* Image Background: "C:\\Users\\Victor\\OneDrive\\Bortto Tech Web Systems\\GAG Projects\\Dartfy\\Imagens\\Dartfy\\AppBackground.png"
* Image App Workflow: "C:\\Users\\Victor\\OneDrive\\Bortto Tech Web Systems\\GAG Projects\\Dartfy\\Imagens\\Dartfy\\AppWorkflow.jpeg"
* Image AppIcon: "C:\\Users\\Victor\\OneDrive\\Bortto Tech Web Systems\\GAG Projects\\Dartfy\\Imagens\\Dartfy\\AppIcon.png"
* Image AppType:"C:\\Users\\Victor\\OneDrive\\Bortto Tech Web Systems\\GAG Projects\\Dartfy\\Imagens\\Dartfy\\AppType.png"



## Diretrizes

1\) Sign Up: O Usuário será registrado apenas pelo número de WhatsApp com DDD (Campo com 11 Caracteres). Posteriormente, no Perfil poderá acrescentar outros dados para ficar ON BOARD (e-mail, CPF, Foto, Data de Nascimento, Cidade, UF e Preferências).

2\) Theme: O tema do App deve acompanhar a Paleta de Cores dos arquivos de Imagens.

3\) Installation: O aplicativo deve ter uma rotina para INSTALAÇÃO (como é um Webapp, trata-se de criar um caminho com Ícone no Celular ou Computador;

4\) Login: O Usuário deverá permanecer logado. Caso seja necessário refazer o Login, será enviado um SmartLink para o Número de WhatsApp.

5\) Sempre considerar o melhor desempenho ao criar a estrutura de tabelas e relacionamentos.



## Fluxo do Produto



1. Usuário acessa o SmartLink de várias formas:

1.1) Direto pelo domínio www do Webapp: www.dartfy.app.br (Já temos o Registro de Domínio. É preciso configurar o direcionamento) Por ora, para teste, vamos usar o link raw da aplicação...

&#x09;:Caso esteja logado, segue o fluxo do Aplicativo;
:Caso NÃO...

&#x09;	Nesse caso o usuário informa o número de WhatsApp;

&#x09;	O Aplicativo verifica a existência do usuário...
:Se Existe apenas pede a senha;

&#x09;		:Se Não, envia o número digitado por Whatsapp em um SmartLink com o Parâmetro "SignUp=" número do Whatsapp; Quando o Usuário reentrar através desse link, o Campo de Whatsapp aparecerá preenchido e uma Senha será solicitada para concluir o cadastro. Faz o Cadastro e Loga seguindo o Fluxo normal do Aplicativo;
1.2) Quando recebe um link de convite: Parâmetro "Invitation="...

&#x09;:Caso esteja logado, segue para confirmar o Convite;

&#x09;:Caso Não...

&#x09;	Solicita o número de Whatsapp + Senha e segue para confirmar o Convite;

&#x09;	Caso não seja cadastrado envia um SmartLink agora Parâmetro "SignUpInvitation=" que terá o Número do Whatsapp e o Código do Convite (19 caracteres sendo os 11 primeiros o Número de Whatsapp e os 8 finais o código do Convite). Quando o Usuário entrar com esse Link o Campo de Whatsapp carrega previamente com o número indicado e Solicita o cadastro de senha. Feito isso, segue para confirmação do Convite.



2\. Aceitar convite: Registrar o "Guest" no "Event". Pode ser feito de 2 duas formas: Ou como uma lista ou com tabela relacionada (Considerar o melhor desempenho).

O usuário poderá ver a lista de convidados confirmados, acessar o Cadastro do Estabelecimento para ver o endereço e as cortesias disponívei (Não escolhe a Cortesia, uma vez que dependerá da disponibilidade e/ou condição do Estabelecimento). Apenas um botão simples de "Aceitar"



3\. Criar convite: O Usuário define o Estabelecimento, Data e Horário e o App envia o Link de Convite para o Whatsapp desse Usuário (Host). Ele encaminhará por Whatsapp aos seus convidados, que entrarão no App através do Link.



4\. Pagamento do Evento: Uma vez que os convidados tenham confirmado (a critério do Host) ele fará o pagamento do Evento dentro do App (Check Out do Mercado Pago com Webhook para confirmação INSTANTÂnea). Uma vez PAGO o Evento, não será possível fazer o aceite ou alterar os dados do mesmo. Mudanças no Evento (Local, Data e Hora) só poderão acontecer ANTES do pagamento, que irá gerar um NOVO link



5\. Quando os usuários chegam ao local do Evento eles geram um QRcode e apresentam para o Agente do Estabelecimento (Garçom ou Caixa). O Agente tem acesso à area restrita do App e faz a leitura do QRCode e entrega a Cortesia. O QRCode deverá ser Desabilitado após a Leitura.



6\. O App terá uma àrea restrita para Estabelecimentos e para Embaixadores:

&#x09;: A àrea de estabelecimento terá uma Dashboard de acompanhamento dos Eventos marcados para ele além do Leitor de QRCode para validar o QRCode dos Convidados;

&#x09;: A àrea de Embaixadores permite que o Usuário com esse Status Cadastre Novos Estabelecimentos;



## Tabelas

As Tabelas relacionais serão construídas no Supabase, conforme o que já está Configurado..

* Users

&#x09;Nome, Text, Required

&#x09;Whatsapp, Text, Required
	Senha, Text, Required
	Sexo (Masculino, Feminino, Outro), Type

&#x09;Data Nascimento, Date

&#x09;Foto, Image

&#x09;Status (Normal, Embaixador, Estabelecimento), Type

* Estabelecimentos

&#x09;Nome, Text, Required

&#x09;CNPJ, Text, Required

&#x09;Nome\_Contato, Text, Required

&#x09;Whatsapp, Text, Required

&#x09;Endereço, Text, Required

&#x09;Bairro, Text, Required

&#x09;Cidade, Text, Required

&#x09;Redes\_Sociais, Text, List

&#x09;Tipo (Bar, Restaurante, Balada, Cafeteria) Type

* Eventos

&#x09;Host (Users)

&#x09;Guests (Users) List

&#x09;Local (Estabelecimentos)

&#x09;Data, Date

&#x09;Hora, Time

&#x09;Pago, Boolean

&#x09;Feito, Boolean

&#x09;Nota, Integer

* Cortesias

&#x09;Estabelecimento (Estabelecimentos)

&#x09;Descrição, Memo

&#x09;Condição, Text

&#x09;Foto, Image

## Decisões de MVP (Alinhadas)

* **API de WhatsApp:** WhatsApp Cloud API (Meta oficial, menor custo sem intermediário), com fallback seguro para testes enquanto o token/template não estiver ativo.
* **Hospedagem e Domínio (MVP):** Publicação no Netlify (`https://dartfy.netlify.app`, site ID `d6f952f9-cf93-49ba-a494-b88bef5b9d87`, repositório `borttotech/Dartfy`, Supabase `https://kgupwoprlfesqpdpamme.supabase.co`). Migração futura para Hostinger + `www.dartfy.app.br`.
* **Pagamento (Mercado Pago):** Pix Transparente dentro do App (QR Code + Copia e Cola + Webhook instantâneo). Regra de valor: **R$ 4,99** (até 5 pessoas) + **R$ 0,99** por pessoa adicional.
* **Cadastro via SmartLink:** WhatsApp pré-preenchido + campo **Nome** (label `"Como quer ser chamado?"`) + **Senha**.
* **SmartLinks no MVP:** Parâmetro único na URL (`?SignUp=`, `?Invitation=`, `?SignUpInvitation=`) sem múltiplos parâmetros (`&`) para evitar quebra de link no WhatsApp. Token assinado fica para a versão final.
* **Relacionamentos no Banco:** Tabela relacional `evento_convidados` (melhor desempenho e controle individual de QR Code de uso único), vínculo `estabelecimento_id` no usuário com status `Estabelecimento` e `embaixador_id` nos estabelecimentos cadastrados.
* **Imagens:** Usar a melhor resolução disponível (`Dartfy Splash Original.png` no lugar de `AppSplash.jpg`, mais `AppBackground.png`, `AppWorkflow.jpeg`, `AppIcon.png` e `AppType.png`), sempre otimizadas para carregamento rápido.

