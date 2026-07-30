# Gestao de Disponibilidade do Pavilhao

Sistema de agendamento de jogos usando Google Sheets + Google Calendar + Apps Script.

## Setup Inicial

### 1. Criar Google Sheet
1. Abrir Google Sheets e criar nova folha
2. Renomear para "Pavilhao - Gestao de Jogos"

### 2. Criar separadores (tabs)

Tab "Tipos de Jogo" - Colunas:
- A: Nome (ex: Futsal Iniciados)
- B: Duracao em minutos (ex: 120)
- C: Setup em minutos (ex: 45)
- D: Categoria (ex: Futsal)
- E: Cor - codigo 1-11 do Google Calendar (ex: 9)

Tab "Config" - Colunas:
- A: Chave
- B: Valor

Configuracoes necessarias na tab Config:
- ADMIN_EMAILS = emails separados por virgula
- CALENDAR_ID = ID do Google Calendar partilhado

### 3. Criar Google Calendar partilhado
1. Google Calendar > + > Criar novo calendario > Nome: Pavilhao
2. Definicoes do calendario > copiar ID
3. Partilhar com colegas (permissao: Ver todos os detalhes)
4. Colar ID na tab Config do Sheet

### 4. Proteger tab "Tipos de Jogo"
- Clique direito na tab > Proteger folha > apenas admins editam

### 5. Instalar Apps Script
1. No Sheet: Extensoes > Apps Script
2. Copiar ficheiros .gs para o editor
3. Criar ficheiros HTML (Ficheiro > Novo > HTML)
4. Guardar e autorizar permissoes

## Estrutura do Projeto
- Code.gs: Menu + onOpen + config helpers
- GameTypes.gs: CRUD de tipos de jogo
- Calendar.gs: Criacao de eventos + conflitos
- Sidebar.html: UI de agendamento
- AdminPanel.html: UI gestao de tipos (admin)
- Styles.html: CSS partilhado

## Cores Google Calendar
1=Lavanda 2=Salvia 3=Uva 4=Flamingo 5=Banana
6=Tangerina 7=Pavao 8=Grafite 9=Mirtilo 10=Manjericao 11=Tomate

## Dados de Exemplo (para tab Tipos de Jogo)
Futsal Iniciados | 120min | 45min setup | Futsal | cor 9
Futsal Juvenis | 120min | 45min setup | Futsal | cor 9
Futsal Seniores | 130min | 45min setup | Futsal | cor 7
Basquetebol Sub-14 | 90min | 30min setup | Basquetebol | cor 5
Basquetebol Sub-16 | 100min | 30min setup | Basquetebol | cor 6
Voleibol Misto | 90min | 20min setup | Voleibol | cor 10
Andebol Iniciados | 100min | 30min setup | Andebol | cor 11
Treino Livre | 60min | 15min setup | Treino | cor 2
Evento Especial | 180min | 60min setup | Evento | cor 4
