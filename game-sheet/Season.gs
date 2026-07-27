/**
 * Season.gs
 * Manages the season overview sheet and cumulative player stats on the Plantel sheet.
 * Auto-updated each time a game is saved to history.
 */

/**
 * Gets or creates the season sheet name based on the current date.
 * Format: "Época 2025/2026" (August-July cycle).
 * @return {string} Season sheet name
 */
function getSeasonSheetName_() {
  var now = new Date();
  var year = now.getFullYear();
  var month = now.getMonth(); // 0-based
  // Season runs Aug-Jul: if before August, season started previous year
  if (month < 7) { // Jan-Jul
    return 'Época ' + (year - 1) + '/' + year;
  } else { // Aug-Dec
    return 'Época ' + year + '/' + (year + 1);
  }
}

/**
 * Ensures the season overview sheet exists with proper headers.
 * @private
 * @return {Sheet} The season sheet
 */
function getOrCreateSeasonSheet_(ss) {
  var name = getSeasonSheetName_();
  var sheet = ss.getSheetByName(name);
  if (sheet) return sheet;

  sheet = ss.insertSheet(name);

  // Headers
  var headers = ['Data', 'Adversário', 'Casa/Fora', 'Resultado', 'Competição', 'Série', 'Jornada'];
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.getRange(1, 1, 1, headers.length)
    .setFontWeight('bold')
    .setBackground('#1a1a2e')
    .setFontColor('#ffffff')
    .setHorizontalAlignment('center')
    .setFontSize(11);

  // Column widths
  sheet.setColumnWidth(1, 100);  // Data
  sheet.setColumnWidth(2, 180);  // Adversário
  sheet.setColumnWidth(3, 90);   // Casa/Fora
  sheet.setColumnWidth(4, 80);   // Resultado
  sheet.setColumnWidth(5, 160);  // Competição
  sheet.setColumnWidth(6, 60);   // Série
  sheet.setColumnWidth(7, 70);   // Jornada

  sheet.setFrozenRows(1);

  // Remove extra columns
  if (sheet.getMaxColumns() > 7) {
    sheet.deleteColumns(8, sheet.getMaxColumns() - 7);
  }

  return sheet;
}

/**
 * Adds a game row to the season overview sheet.
 * Called after saving a game to history.
 * @param {Object} config - Game config
 * @param {Object} stats - Calculated stats
 */
function updateSeasonSheet_(config, stats) {
  var ss = getSpreadsheet_();
  var sheet = getOrCreateSeasonSheet_(ss);

  var dateStr = '';
  if (config.date) {
    try {
      dateStr = Utilities.formatDate(new Date(config.date), Session.getScriptTimeZone(), 'dd/MM/yyyy');
    } catch (e) {
      dateStr = String(config.date);
    }
  }

  var result = stats.goalsUs + ' - ' + stats.goalsThem;
  var serie = config.serie || '';
  var jornada = config.jornada || '';

  var row = [
    dateStr,
    config.opponent,
    config.homeAway,
    result,
    config.competition,
    serie,
    jornada
  ];

  sheet.appendRow(row);

  // Format the new row
  var lastRow = sheet.getLastRow();
  sheet.getRange(lastRow, 1, 1, 7).setHorizontalAlignment('center').setFontSize(10);
  sheet.getRange(lastRow, 2).setHorizontalAlignment('left');
  sheet.getRange(lastRow, 5).setHorizontalAlignment('left');

  // Color by result
  if (stats.goalsUs > stats.goalsThem) {
    sheet.getRange(lastRow, 4).setFontColor('#2e7d32').setFontWeight('bold'); // Win
  } else if (stats.goalsUs < stats.goalsThem) {
    sheet.getRange(lastRow, 4).setFontColor('#c62828').setFontWeight('bold'); // Loss
  } else {
    sheet.getRange(lastRow, 4).setFontColor('#ff8f00').setFontWeight('bold'); // Draw
  }

  // Alternating row background
  var bg = (lastRow % 2 === 0) ? '#f8f9fa' : '#ffffff';
  sheet.getRange(lastRow, 1, 1, 7).setBackground(bg);
}

/**
 * Updates the Plantel sheet with cumulative stats from this game.
 * Adds/updates columns: Jogos | Minutos | Golos | C. Amarelos | C. Vermelhos
 * These columns are appended after the base 3 columns (Número, Nome, Posição).
 * @param {Object} config - Game config
 * @param {Array} events - All game events
 */
function updatePlantelStats_(config, events) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName('Plantel');
  if (!sheet) return;

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return;

  // Ensure stats columns exist (columns D-H: Jogos, Minutos, Golos, Amarelos, Vermelhos)
  var statsHeaders = ['Jogos', 'Minutos', 'Golos', 'Amarelos', 'Vermelhos'];
  var headerRange = sheet.getRange(1, 4, 1, 5);
  var currentHeaders = headerRange.getValues()[0];

  if (String(currentHeaders[0]).trim() !== 'Jogos') {
    // First time: add headers
    headerRange.setValues([statsHeaders]);
    headerRange.setFontWeight('bold').setBackground('#1a1a2e')
      .setFontColor('#ffffff').setHorizontalAlignment('center').setFontSize(10);
    sheet.setColumnWidth(4, 60);   // Jogos
    sheet.setColumnWidth(5, 70);   // Minutos
    sheet.setColumnWidth(6, 60);   // Golos
    sheet.setColumnWidth(7, 75);   // Amarelos
    sheet.setColumnWidth(8, 80);   // Vermelhos
    // Initialize with zeros
    for (var r = 2; r <= lastRow; r++) {
      sheet.getRange(r, 4, 1, 5).setValues([[0, 0, 0, 0, 0]]);
      sheet.getRange(r, 4, 1, 5).setHorizontalAlignment('center');
    }
  }

  // Calculate player minutes for this game
  var playerMinutes = calculatePlayerMinutes_(events, config);

  // Gather per-player stats from this game
  var gameStats = {};
  for (var i = 0; i < events.length; i++) {
    var ev = events[i];
    if (!ev.player) continue;
    var isOur = (ev.team === 'Nós' || ev.team === config.ourTeam);
    if (!isOur) continue;
    if (!gameStats[ev.player]) gameStats[ev.player] = { goals: 0, yellows: 0, reds: 0 };
    if (ev.eventType === 'Golo') gameStats[ev.player].goals++;
    if (ev.eventType === 'Cartão Amarelo') gameStats[ev.player].yellows++;
    if (ev.eventType === 'Cartão Vermelho') gameStats[ev.player].reds++;
  }

  // Determine which players participated (had minutes > 0)
  var participatedPlayers = Object.keys(playerMinutes);

  // Read current Plantel data (columns A-H)
  var numCols = Math.min(sheet.getMaxColumns(), 8);
  var plantelData = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();

  // Update each player row
  for (var r = 0; r < plantelData.length; r++) {
    var num = plantelData[r][0];
    var name = String(plantelData[r][1]).trim();
    if (!name && !num) continue;

    // Build the player identifier as stored in events (number + space + name)
    var playerKey = (num ? num + ' ' : '') + name;

    // Check if this player participated
    var mins = playerMinutes[playerKey] ? playerMinutes[playerKey].total : 0;
    var played = mins > 0;

    if (played) {
      var currentGames = parseInt(plantelData[r][3], 10) || 0;
      var currentMinutes = parseInt(plantelData[r][4], 10) || 0;
      var currentGoals = parseInt(plantelData[r][5], 10) || 0;
      var currentYellows = parseInt(plantelData[r][6], 10) || 0;
      var currentReds = parseInt(plantelData[r][7], 10) || 0;

      var gs = gameStats[playerKey] || { goals: 0, yellows: 0, reds: 0 };

      var newValues = [
        currentGames + 1,
        currentMinutes + mins,
        currentGoals + gs.goals,
        currentYellows + gs.yellows,
        currentReds + gs.reds
      ];

      sheet.getRange(r + 2, 4, 1, 5).setValues([newValues]);
      sheet.getRange(r + 2, 4, 1, 5).setHorizontalAlignment('center');
    }
  }
}
