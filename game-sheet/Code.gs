/**
 * Code.gs
 * Main entry point for the Futsal Game Analysis sheet.
 * Creates custom menu and initializes sheet structure.
 */

var SPREADSHEET_ID = '1LfpnvJRqemaNtR1iBGNsoScHunHs6MsNfPA8Ov4qZMI';

function getSpreadsheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  if (!SPREADSHEET_ID) throw new Error('SPREADSHEET_ID não está configurado.');
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('⚽ Análise de Jogo')
    .addItem('💾 Guardar Jogo no Histórico', 'saveGameFromMenu')
    .addSeparator()
    .addItem('🔄 Reset Jogo (Limpar Dados)', 'resetGame')
    .addSeparator()
    .addItem('⚙️ Setup Inicial (1ª vez)', 'setupSheets')
    .addToUi();
}

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('WebApp')
    .setTitle('⚽ Análise ao Vivo - Futsal')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function setupSheets() {
  var ss = getSpreadsheet_();
  setupConfigSheet_(ss);
  setupEventsSheet_(ss);
  setupPlantelSheet_(ss);
  var configSheet = ss.getSheetByName('Config');
  if (configSheet) ss.setActiveSheet(configSheet);
  SpreadsheetApp.getUi().alert('Folha configurada! Preencha Config e Plantel antes de iniciar.');
}

/**
 * Config sheet layout (C4:C14):
 *   C4  = Data (date)
 *   C5  = Competição (text)
 *   C6  = Tipo de Jogo (Oficial / Não-oficial)
 *   C7  = Série (number)
 *   C8  = Jornada (number)
 *   C9  = Casa / Fora
 *   C10 = Nossa Equipa (text)
 *   C11 = Adversário (text)
 *   C12 = Duração de cada Parte (20/25/30)
 *   C13 = Modo de Análise (Simples / Avançado)
 *   C14 = Registo por Jogador (Sim / Não)
 */
function setupConfigSheet_(ss) {
  var sheet = ss.getSheetByName('Config');
  if (!sheet) {
    sheet = ss.insertSheet('Config');
  } else {
    sheet.clear();
    sheet.clearFormats();
  }

  if (sheet.getMaxColumns() > 3) {
    sheet.deleteColumns(4, sheet.getMaxColumns() - 3);
  }

  var configData = [
    ['', '', ''],
    ['', '⚽ CONFIGURAÇÃO DO JOGO', ''],
    ['', '', ''],
    ['', 'Data', ''],
    ['', 'Competição', ''],
    ['', 'Tipo de Jogo', ''],
    ['', 'Série', ''],
    ['', 'Jornada', ''],
    ['', 'Casa / Fora', ''],
    ['', 'Nossa Equipa', ''],
    ['', 'Adversário', ''],
    ['', 'Duração de cada Parte (min)', ''],
    ['', 'Modo de Análise', ''],
    ['', 'Registo por Jogador', ''],
    ['', '', ''],
    ['', '📖 COMO USAR', ''],
    ['', '1.', 'Preencha os campos acima'],
    ['', '2.', 'Preencha o separador Plantel (se usar jogadores)'],
    ['', '3.', 'Abra a Web App no tablet (link do deploy)'],
    ['', '4.', 'Inicie o relógio e registe eventos'],
    ['', '5.', 'No final: 📊 → Guardar Jogo'],
    ['', '6.', 'Novo jogo: Menu → Reset Jogo']
  ];

  sheet.getRange(1, 1, configData.length, 3).setValues(configData);

  // Set defaults
  sheet.getRange('C6').setValue('Oficial');
  sheet.getRange('C7').setValue(1);
  sheet.getRange('C9').setValue('Casa');
  sheet.getRange('C12').setValue(25);
  sheet.getRange('C13').setValue('Simples');
  sheet.getRange('C14').setValue('Não');

  // Column widths
  sheet.setColumnWidth(1, 30);
  sheet.setColumnWidth(2, 250);
  sheet.setColumnWidth(3, 280);

  // Title
  sheet.getRange('B2').setFontSize(18).setFontWeight('bold').setFontColor('#1a1a2e');

  // Field labels
  sheet.getRange('B4:B14').setFontWeight('bold').setFontSize(12).setFontColor('#333');

  // Field values styling
  sheet.getRange('C4:C14').setFontSize(12)
    .setBackground('#f8f9fa')
    .setBorder(true, true, true, true, null, null, '#ddd', SpreadsheetApp.BorderStyle.SOLID);

  // Data (date) - C4
  var dateCell = sheet.getRange('C4');
  dateCell.setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).setHelpText('Data do jogo (dd/mm/aaaa)').build());
  dateCell.setNumberFormat('dd/MM/yyyy');

  // Tipo de Jogo dropdown - C6
  sheet.getRange('C6').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Oficial', 'Não-oficial'], true).setAllowInvalid(false).build());

  // Série (number) - C7
  sheet.getRange('C7').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireNumberBetween(1, 10).setAllowInvalid(false).setHelpText('Número da série (1, 2, 3...)').build());
  sheet.getRange('C7').setNumberFormat('0');

  // Jornada (number) - C8
  sheet.getRange('C8').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireNumberBetween(1, 50).setAllowInvalid(false).setHelpText('Número da jornada').build());
  sheet.getRange('C8').setNumberFormat('0');

  // Casa/Fora dropdown - C9
  sheet.getRange('C9').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Casa', 'Fora'], true).setAllowInvalid(false).build());

  // Duração dropdown - C12
  sheet.getRange('C12').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['20', '25', '30'], true).setAllowInvalid(false).setHelpText('Duração de cada parte em minutos').build());

  // Modo de Análise dropdown - C13
  sheet.getRange('C13').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Simples', 'Avançado'], true).setAllowInvalid(false).setHelpText('Simples ou Avançado').build());

  // Registo por Jogador dropdown - C14
  sheet.getRange('C14').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Sim', 'Não'], true).setAllowInvalid(false).setHelpText('Registo por jogador').build());

  // Guide styling
  sheet.getRange('B16').setFontSize(14).setFontWeight('bold').setFontColor('#1a1a2e');
  sheet.getRange('B18:B23').setFontWeight('bold').setFontColor('#4a86c8').setHorizontalAlignment('right');
  sheet.getRange('C18:C23').setFontColor('#555').setFontSize(11);

  // Row heights
  sheet.getRange(1, 1, configData.length, 3).setVerticalAlignment('middle');
  sheet.setRowHeight(2, 40);
  sheet.setRowHeight(3, 10);
  sheet.setRowHeights(4, 11, 36);
  sheet.setRowHeight(15, 20);
  sheet.setRowHeight(16, 36);
  sheet.setRowHeight(17, 10);

  // Trim sheet to 22 rows (remove anything below)
  if (sheet.getMaxRows() > 22) {
    sheet.deleteRows(23, sheet.getMaxRows() - 22);
  }
}

function setupPlantelSheet_(ss) {
  var sheet = ss.getSheetByName('Plantel');
  if (!sheet) {
    sheet = ss.insertSheet('Plantel');
  } else {
    if (sheet.getLastRow() > 1) return; // Don't overwrite existing data
    sheet.clear();
    sheet.clearFormats();
  }

  if (sheet.getMaxColumns() > 8) sheet.deleteColumns(9, sheet.getMaxColumns() - 8);

  // Headers: base + stats
  var headers = ['Número', 'Nome', 'Posição', 'Jogos', 'Minutos', 'Golos', 'Amarelos', 'Vermelhos'];
  sheet.getRange(1, 1, 1, 8).setValues([headers]);
  sheet.getRange(1, 1, 1, 8).setFontWeight('bold').setBackground('#1a1a2e')
    .setFontColor('#ffffff').setHorizontalAlignment('center').setFontSize(10);

  sheet.setColumnWidth(1, 70);   // Número
  sheet.setColumnWidth(2, 200);  // Nome
  sheet.setColumnWidth(3, 90);   // Posição
  sheet.setColumnWidth(4, 60);   // Jogos
  sheet.setColumnWidth(5, 70);   // Minutos
  sheet.setColumnWidth(6, 60);   // Golos
  sheet.setColumnWidth(7, 75);   // Amarelos
  sheet.setColumnWidth(8, 80);   // Vermelhos

  for (var i = 2; i <= 21; i++) {
    sheet.getRange(i, 1, 1, 8).setBackground(i % 2 === 0 ? '#f8f9fa' : '#ffffff')
      .setBorder(null, null, true, null, null, null, '#eee', SpreadsheetApp.BorderStyle.SOLID);
  }
  sheet.getRange(2, 1, 20, 1).setHorizontalAlignment('center').setFontSize(12).setFontWeight('bold');
  sheet.getRange(2, 2, 20, 1).setFontSize(11);
  sheet.getRange(2, 3, 20, 1).setHorizontalAlignment('center').setFontSize(10);
  sheet.getRange(2, 4, 20, 5).setHorizontalAlignment('center').setFontSize(10);

  // Initialize stats to 0
  for (var i = 2; i <= 21; i++) {
    sheet.getRange(i, 4, 1, 5).setValues([[0, 0, 0, 0, 0]]);
  }

  var posRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['GR', 'Fixo', 'Ala', 'Universal', 'Pivot'], true).setAllowInvalid(true).build();
  sheet.getRange(2, 3, 20, 1).setDataValidation(posRule);

  sheet.setFrozenRows(1);
  sheet.setRowHeights(1, 21, 30);

  // Trim to exactly 21 rows (header + 20 players)
  if (sheet.getMaxRows() > 21) {
    sheet.deleteRows(22, sheet.getMaxRows() - 21);
  }
}

function setupEventsSheet_(ss) {
  var sheet = ss.getSheetByName('Eventos');
  if (!sheet) { sheet = ss.insertSheet('Eventos'); } else { sheet.clear(); }

  var headers = ['Timestamp', 'Parte', 'Minuto', 'Equipa', 'Evento', 'Detalhe', 'Jogador', 'Notas'];
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#4a86c8')
    .setFontColor('#ffffff').setHorizontalAlignment('center');
  sheet.setColumnWidth(1, 140);
  sheet.setColumnWidth(2, 60);
  sheet.setColumnWidth(3, 70);
  sheet.setColumnWidth(4, 80);
  sheet.setColumnWidth(5, 120);
  sheet.setColumnWidth(6, 160);
  sheet.setColumnWidth(7, 120);
  sheet.setColumnWidth(8, 150);
  sheet.setFrozenRows(1);
}

/**
 * Reads game configuration from the Config sheet.
 * Layout: C4=Data, C5=Competição, C6=Tipo, C7=Série, C8=Jornada,
 *         C9=Casa/Fora, C10=Equipa, C11=Adversário, C12=Duração,
 *         C13=ModoAnálise, C14=RegistoJogador
 * @return {Object} Config object
 */
function getGameConfig() {
  try {
    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName('Config');
    var defaults = {
      date: '', competition: '', gameType: 'Oficial', serie: 1, jornada: '',
      homeAway: 'Casa', ourTeam: 'Nós', opponent: 'Adversário',
      halfDuration: 25, analysisMode: 'Simples', withPlayers: false
    };
    if (!sheet) return defaults;

    var data = sheet.getRange('C4:C14').getValues();
    if (!data || data.length < 11) return defaults;

    var ourTeam = String(data[6][0]).trim();
    var opponent = String(data[7][0]).trim();
    var halfDur = parseInt(data[8][0], 10);
    var gameType = String(data[2][0]).trim() || 'Oficial';
    var serie = parseInt(data[3][0], 10);
    var jornada = parseInt(data[4][0], 10);
    var homeAway = String(data[5][0]).trim() || 'Casa';
    var analysisMode = String(data[9][0]).trim() || 'Simples';
    var withPlayersStr = String(data[10][0]).trim();

    Logger.log('getGameConfig - withPlayers raw value: [' + data[10][0] + '] trimmed: [' + withPlayersStr + ']');

    var dateVal = '';
    if (data[0][0]) {
      try {
        dateVal = Utilities.formatDate(new Date(data[0][0]), Session.getScriptTimeZone(), 'yyyy-MM-dd');
      } catch (e) {
        dateVal = String(data[0][0]);
      }
    }

    return {
      date: dateVal,
      competition: String(data[1][0]).trim() || '',
      gameType: (gameType && gameType !== 'undefined') ? gameType : 'Oficial',
      serie: (serie > 0) ? serie : 1,
      jornada: (jornada > 0) ? jornada : '',
      homeAway: (homeAway && homeAway !== 'undefined') ? homeAway : 'Casa',
      ourTeam: (ourTeam && ourTeam !== 'undefined' && ourTeam !== '') ? ourTeam : 'Nós',
      opponent: (opponent && opponent !== 'undefined' && opponent !== '') ? opponent : 'Adversário',
      halfDuration: (halfDur > 0) ? halfDur : 25,
      analysisMode: (analysisMode === 'Avançado') ? 'Avançado' : 'Simples',
      withPlayers: (withPlayersStr === 'Sim' || withPlayersStr === 'Yes' || withPlayersStr === 'TRUE' || withPlayersStr === 'true')
    };
  } catch (e) {
    Logger.log('getGameConfig error: ' + e.message);
    return {
      date: '', competition: '', gameType: 'Oficial', serie: 1, jornada: '',
      homeAway: 'Casa', ourTeam: 'Nós', opponent: 'Adversário',
      halfDuration: 25, analysisMode: 'Simples', withPlayers: false, error: e.message
    };
  }
}

/**
 * Reads the squad (Plantel) from the Plantel sheet.
 * @return {Array<Object>} Array of { number, name, position }
 */
function getSquad() {
  try {
    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName('Plantel');
    if (!sheet) return [];
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return [];

    var data = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
    var squad = [];
    for (var i = 0; i < data.length; i++) {
      var num = data[i][0];
      var name = String(data[i][1]).trim();
      if (name === '' && !num) continue;
      squad.push({
        number: num || '',
        name: name || 'Jogador ' + (i + 1),
        position: String(data[i][2]).trim() || ''
      });
    }
    return squad;
  } catch (e) {
    Logger.log('getSquad error: ' + e.message);
    return [];
  }
}

function saveGameFromMenu() {
  var result = saveGameToHistory();
  var ui = SpreadsheetApp.getUi();
  if (result.success) { ui.alert('✅ ' + result.message); }
  else { ui.alert('⚠️ ' + result.message); }
}

function resetGame() {
  var ui = SpreadsheetApp.getUi();
  var events = getAllEvents();
  if (events.length > 0) {
    var saveResponse = ui.alert('Guardar Jogo', 'Quer guardar este jogo no Histórico antes de limpar?', ui.ButtonSet.YES_NO_CANCEL);
    if (saveResponse === ui.Button.CANCEL) return;
    if (saveResponse === ui.Button.YES) {
      var result = saveGameToHistory();
      if (result.success) { ui.alert('✅ ' + result.message); }
      else { ui.alert('⚠️ Erro ao guardar: ' + result.message); return; }
    }
  }
  var ss = getSpreadsheet_();
  var eventsSheet = ss.getSheetByName('Eventos');
  if (eventsSheet && eventsSheet.getLastRow() > 1) {
    eventsSheet.deleteRows(2, eventsSheet.getLastRow() - 1);
  }
  ui.alert('Jogo resetado. Pronto para novo jogo!');
}
