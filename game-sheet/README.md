# ⚽ Análise de Jogo - Futsal (Live Game Sheet)

Folha de análise ao vivo para jogos de futsal, otimizada para tablet/iPad.

## Estrutura do Projeto

| Ficheiro          | Descrição                                                |
|-------------------|----------------------------------------------------------|
| `Code.gs`         | Setup, config, menu, getSquad                            |
| `Events.gs`       | Tipos de evento (Simples/Avançado), gravação, undo       |
| `History.gs`      | Gera folha de resumo por jogo                            |
| `Season.gs`       | Época (overview de jogos) + stats cumulativas do Plantel |
| `WebApp.html`     | Interface mobile/tablet (ecrã inteiro)                   |
| `appsscript.json` | Manifesto do projeto                                     |

## Setup

1. Criar uma nova Google Sheet
2. Menu: **Extensões → Apps Script**
3. Copiar cada ficheiro `.gs` e `.html` para o editor Apps Script
4. Em `Code.gs`, atualizar `SPREADSHEET_ID` com o ID da spreadsheet (do URL)
5. Guardar tudo (Ctrl+S)
6. Voltar à spreadsheet e recarregar a página
7. Menu: **⚽ Análise de Jogo → Setup Inicial (1ª vez)**
8. Preencher o separador **Plantel** (número, nome, posição)
9. Deploy: **Deploy → New deployment → Web app → Execute as Me → Anyone with link**

### Com clasp (CLI)

```bash
npm install -g @google/clasp
clasp login
clasp clone SCRIPT_ID
# editar ficheiros localmente
clasp push
clasp open
```

## Configuração (separador Config)

| Campo                 | Descrição                    |
|-----------------------|------------------------------|
| Data                  | Data do jogo (dd/mm/aaaa)    |
| Competição            | Nome da competição           |
| Tipo de Jogo          | Oficial / Não-oficial        |
| Série                 | Número da série (1, 2, 3...) |
| Jornada               | Número da jornada            |
| Casa / Fora           | Local do jogo                |
| Nossa Equipa          | Nome da equipa               |
| Adversário            | Nome do adversário           |
| Duração de cada Parte | 20 / 25 / 30 minutos         |
| Modo de Análise       | Simples / Avançado           |
| Registo por Jogador   | Sim / Não                    |

## Modos de Análise

### Simples
Eventos base: Golo, Remate (Enquadrado/Fora), Canto, Falta, Cartão Amarelo, Cartão Vermelho, Reposição GR, Timeout.

### Avançado
Tudo do Simples + :
- **Golo** com sub-tipos: Jogada, Bola Parada, Contra-ataque, Penálti, Autogolo, Transição
- **Remate** com mais detalhe: Enquadrado, Fora, Poste, Defesa GR, Bloqueado
- **Transição** com tipos: 1x0+GR, 2x0+GR, 3x0+GR, 2x1+GR, 3x1+GR, 3x2+GR

## Registo por Jogador

Quando ativo (`Sim`):

1. **Antes do jogo**: Selecionar convocados → Selecionar 5 titulares
2. **Durante o jogo**: Após registar Golo, Falta, Cartão Amarelo ou Vermelho para a nossa equipa, aparece um picker para selecionar o jogador
3. **Substituições**: Botão dedicado → Quem sai → Quem entra
4. **Expulsão automática**: Cartão vermelho ou 2º amarelo remove o jogador do jogo
5. **Estatísticas**: Minutos por jogador (por parte e total), golos, faltas, cartões

## Utilização

### Antes do Jogo
1. Preencher o separador **Config**
2. (Se usar jogadores) Verificar que o **Plantel** está preenchido

### Durante o Jogo (Web App)
1. Abrir o link da Web App no tablet/telemóvel
2. (iPad) Adicionar ao ecrã principal para modo full-screen
3. Se registo por jogador está ativo: selecionar convocados e titulares
4. Iniciar relógio
5. Fluxo: **Selecionar equipa** → **Tocar evento** → **Selecionar detalhe/jogador**
6. No intervalo: tocar **2ª Parte →** (mostra resumo da 1ª parte)
7. No final: **📊** → **Guardar Jogo**

### Após Guardar
Acontece automaticamente:
- Criada uma folha de resumo formatada (ex: `J01 - ADCCA vs AST`)
- Adicionada entrada na folha **Época 20XX/20XX** (overview da temporada)
- Atualizadas as stats cumulativas no **Plantel** (jogos, minutos, golos, amarelos, vermelhos)

### Novo Jogo
1. Menu: **⚽ Análise de Jogo → Reset Jogo** (pergunta se quer guardar antes)
2. Atualizar Config (adversário, jornada, etc.)

## Timeout

Cada equipa tem direito a **1 timeout por parte**. O sistema bloqueia uma segunda tentativa e mostra o minuto em que foi usado nas estatísticas.

## Folha de Época

Criada automaticamente no primeiro jogo guardado. Contém:
- Uma linha por jogo: Data, Adversário, Casa/Fora, Resultado, Competição, Série, Jornada
- Resultado colorido: verde (vitória), vermelho (derrota), laranja (empate)

## Plantel (Stats Cumulativas)

O separador Plantel inclui colunas que se atualizam automaticamente:

| Coluna    | Descrição                           |
|-----------|-------------------------------------|
| Número    | Número do jogador                   |
| Nome      | Nome do jogador                     |
| Posição   | GR / Fixo / Ala / Universal / Pivot |
| Jogos     | Nº de jogos em que participou       |
| Minutos   | Total de minutos jogados            |
| Golos     | Total de golos marcados             |
| Amarelos  | Total de cartões amarelos           |
| Vermelhos | Total de cartões vermelhos          |

## Folha de Resumo (Histórico por Jogo)

Cada jogo guardado gera uma folha formatada com:
- Header com resultado e info do jogo
- Estatísticas comparadas (nós vs adversário)
- Stats por parte (1ª e 2ª)
- Eficiência de remate
- Análise por intervalos de 5 minutos
- (Avançado) Breakdown de tipos de golo e transições
- (Com jogadores) Estatísticas por jogador com minutos P1/P2/Total

## Duplicação de Jornada

O sistema bloqueia guardar dois jogos com a mesma Série + Jornada para evitar duplicados.

## Notas Técnicas

- **5ª Falta**: Alerta visual quando a equipa acumula 5+ faltas numa parte
- **Relógio**: Corre no browser, pausa automática no fim da parte
- **Desfazer**: Remove o último evento registado
- **Tablet**: CSS otimizado para touch (targets mínimos 44px)
- **Deploy**: Ao atualizar código, usar Deploy → Manage deployments → Edit → New version
