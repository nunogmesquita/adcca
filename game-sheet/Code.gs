/**
 * Code.gs
 * Main entry point for the Futsal Game Analysis sheet.
 * Creates custom menu and initializes sheet structure.
 */

var SPREADSHEET_ID = '1wCwQS-TlT7Q-tmyy0xT-50PP6ntPngeI8tCQ0zN3hgo';

function getSpreadsheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  if (!SPREADSHEET_ID) throw new Error('SPREADSHEET_ID não está configurado.');
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function getSpreadsheetUrl() {
  try {
    var ss = getSpreadsheet_();
    return ss.getUrl();
  } catch (e) {
    Logger.log('getSpreadsheetUrl error: ' + e.message);
    return null;
  }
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
 * Config sheet layout (C3:C13):
 *   C3  = Data (date)
 *   C4  = Competição (text)
 *   C5  = Tipo de Jogo (Oficial / Não-oficial)
 *   C6  = Série (number)
 *   C7  = Jornada (number)
 *   C8  = Casa / Fora
 *   C9  = Nossa Equipa (text)
 *   C10 = Adversário (text)
 *   C11 = Duração de cada Parte (20/25/30)
 *   C12 = Modo de Análise (Simples / Avançado)
 *   C13 = Registo por Jogador (Sim / Não)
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
  sheet.getRange('C5').setValue('Oficial');
  sheet.getRange('C6').setValue(1);
  sheet.getRange('C8').setValue('Casa');
  sheet.getRange('C9').setValue('ADCCA');
  sheet.getRange('C11').setValue(25);
  sheet.getRange('C12').setValue('Simples');
  sheet.getRange('C13').setValue('Não');

  // Column widths
  sheet.setColumnWidth(1, 30);
  sheet.setColumnWidth(2, 250);
  sheet.setColumnWidth(3, 280);

  // Title
  sheet.getRange('B2').setFontSize(18).setFontWeight('bold').setFontColor('#1a1a2e');

  // Field labels
  sheet.getRange('B3:B13').setFontWeight('bold').setFontSize(12).setFontColor('#333');

  // Field values styling
  sheet.getRange('C3:C13').setFontSize(12)
    .setBackground('#f8f9fa')
    .setBorder(true, true, true, true, null, null, '#ddd', SpreadsheetApp.BorderStyle.SOLID);

  // Data (date) - C3
  var dateCell = sheet.getRange('C3');
  dateCell.setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).setHelpText('Data do jogo (dd/mm/aaaa)').build());
  dateCell.setNumberFormat('dd/MM/yyyy');

  // Tipo de Jogo dropdown - C5
  sheet.getRange('C5').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Oficial', 'Não-oficial'], true).setAllowInvalid(false).build());

  // Série (number) - C6
  sheet.getRange('C6').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireNumberBetween(1, 10).setAllowInvalid(false).setHelpText('Número da série (1, 2, 3...)').build());
  sheet.getRange('C6').setNumberFormat('0');

  // Jornada (number) - C7
  sheet.getRange('C7').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireNumberBetween(1, 50).setAllowInvalid(false).setHelpText('Número da jornada').build());
  sheet.getRange('C7').setNumberFormat('0');

  // Casa/Fora dropdown - C8
  sheet.getRange('C8').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Casa', 'Fora'], true).setAllowInvalid(false).build());

  // Duração dropdown - C11
  sheet.getRange('C11').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['20', '25', '30'], true).setAllowInvalid(false).setHelpText('Duração de cada parte em minutos').build());

  // Modo de Análise dropdown - C12
  sheet.getRange('C12').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Simples', 'Avançado'], true).setAllowInvalid(false).setHelpText('Simples ou Avançado').build());

  // Registo por Jogador dropdown - C13
  sheet.getRange('C13').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Sim', 'Não'], true).setAllowInvalid(false).setHelpText('Registo por jogador').build());

  // Guide styling
  sheet.getRange('B15').setFontSize(14).setFontWeight('bold').setFontColor('#1a1a2e');
  sheet.getRange('B16:B21').setFontWeight('bold').setFontColor('#4a86c8').setHorizontalAlignment('right');
  sheet.getRange('C16:C21').setFontColor('#555').setFontSize(11);

  // Row heights
  sheet.getRange(1, 1, configData.length, 3).setVerticalAlignment('middle');
  sheet.setRowHeight(2, 40);
  sheet.setRowHeights(3, 11, 36);
  sheet.setRowHeight(14, 20);
  sheet.setRowHeight(15, 36);

  // Trim sheet to 21 rows (remove anything below)
  if (sheet.getMaxRows() > 21) {
    sheet.deleteRows(22, sheet.getMaxRows() - 21);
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
      homeAway: 'Casa', ourTeam: 'ADCCA', opponent: 'Adversário',
      halfDuration: 25, analysisMode: 'Simples', withPlayers: false
    };
    if (!sheet) return defaults;

    var data = sheet.getRange('C3:C13').getValues();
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
      ourTeam: (ourTeam && ourTeam !== 'undefined' && ourTeam !== '') ? ourTeam : 'ADCCA',
      opponent: (opponent && opponent !== 'undefined' && opponent !== '') ? opponent : 'Adversário',
      halfDuration: (halfDur > 0) ? halfDur : 25,
      analysisMode: (analysisMode === 'Avançado') ? 'Avançado' : 'Simples',
      withPlayers: (withPlayersStr === 'Sim' || withPlayersStr === 'Yes' || withPlayersStr === 'TRUE' || withPlayersStr === 'true')
    };
  } catch (e) {
    Logger.log('getGameConfig error: ' + e.message);
    return {
      date: '', competition: '', gameType: 'Oficial', serie: 1, jornada: '',
      homeAway: 'Casa', ourTeam: 'ADCCA', opponent: 'Adversário',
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

  // Increment Jornada and clear Adversário for next game
  var configSheet = ss.getSheetByName('Config');
  if (configSheet) {
    var jornadaCell = configSheet.getRange('C7');
    var jornada = parseInt(jornadaCell.getValue(), 10);
    if (jornada > 0) {
      jornadaCell.setValue(jornada + 1);
    }
    configSheet.getRange('C10').setValue('');
  }

  ui.alert('Jogo resetado. Pronto para novo jogo!');
}
