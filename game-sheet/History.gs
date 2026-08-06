/**
 * History.gs
 * Creates a professionally formatted game summary sheet per game.
 * Each saved game gets its own tab in the spreadsheet (season archive).
 */

/**
 * Saves the current game as a formatted summary sheet.
 * Sheet name: "JXX - Opponent" (auto-numbered)
 * @return {Object} Result with success status and message
 */
function saveGameToHistory() {
  var config = getGameConfig();
  var events = getAllEvents();

  if (events.length === 0) {
    return { success: false, message: 'Sem eventos para guardar.' };
  }

  var ss = getSpreadsheet_();
  var stats = calculateGameStats_(events, config);

  // Generate sheet name based on game type
  var sheetName;
  if (config.gameType === 'Oficial' && config.jornada) {
    var jornada = String(config.jornada);
    var seriePrefix = config.serie > 1 ? 'S' + config.serie + ' ' : '';
    var prefix = seriePrefix + 'J' + String(jornada).padStart(2, '0');

    // Check for duplicate jornada in this série
    var existingSheets = ss.getSheets();
    for (var i = 0; i < existingSheets.length; i++) {
      var existingName = existingSheets[i].getName();
      if (existingName.indexOf(prefix + ' -') === 0) {
        return { success: false, message: 'Já existe um jogo guardado para ' + prefix + ' (Série ' + config.serie + ', Jornada ' + config.jornada + '). Altere a jornada ou elimine o separador existente.' };
      }
    }

    if (config.homeAway === 'Casa') {
      sheetName = prefix + ' - ' + config.ourTeam + ' vs ' + config.opponent;
    } else {
      sheetName = prefix + ' - ' + config.opponent + ' vs ' + config.ourTeam;
    }
  } else if (config.gameType === 'Oficial') {
    var gameNumber = countGameSheets_(ss, 'J') + 1;
    var prefix = 'J' + String(gameNumber).padStart(2, '0');
    if (config.homeAway === 'Casa') {
      sheetName = prefix + ' - ' + config.ourTeam + ' vs ' + config.opponent;
    } else {
      sheetName = prefix + ' - ' + config.opponent + ' vs ' + config.ourTeam;
    }
  } else {
    var noNumber = countGameSheets_(ss, 'NO') + 1;
    if (config.homeAway === 'Fora') {
      sheetName = 'NO' + noNumber + ' - ' + config.opponent + ' vs ' + config.ourTeam;
    } else {
      sheetName = 'NO' + noNumber + ' - ' + config.ourTeam + ' vs ' + config.opponent;
    }
  }

  if (sheetName.length > 50) sheetName = sheetName.substring(0, 50);

  var baseName = sheetName;
  var suffix = 1;
  while (ss.getSheetByName(sheetName)) {
    sheetName = baseName + ' (' + suffix + ')';
    suffix++;
  }

  var sheet = ss.insertSheet(sheetName);
  buildGameSheet_(sheet, config, stats, events);

  // Update season overview sheet
  updateSeasonSheet_(config, stats);

  // Update Plantel cumulative stats (if player tracking is on)
  if (config.withPlayers) {
    updatePlantelStats_(config, events);
  }

  return {
    success: true,
    message: 'Jogo guardado: ' + sheetName + ' (' + config.ourTeam + ' ' + stats.goalsUs + '-' + stats.goalsThem + ' ' + config.opponent + ')'
  };
}

function countGameSheets_(ss, prefix) {
  var sheets = ss.getSheets();
  var count = 0;
  var pattern = prefix === 'NO' ? /^NO\d/ : /^J\d{2}\s*-/;
  for (var i = 0; i < sheets.length; i++) {
    if (pattern.test(sheets[i].getName())) count++;
  }
  return count;
}

/**
 * Builds the formatted game summary sheet.
 * @private
 */
function buildGameSheet_(sheet, config, stats, events) {
  sheet.setColumnWidth(1, 140);
  sheet.setColumnWidth(2, 80);
  sheet.setColumnWidth(3, 204);
  sheet.setColumnWidth(4, 80);
  sheet.setColumnWidth(5, 140);
  sheet.setColumnWidth(6, 30);

  var row = 1;
  var headerCols = 14; // columns A through N (1 to 14)

  // === HEADER SECTION ===
  sheet.getRange(row, 1, 2, 14).setBackground('#1a1a2e');
  sheet.getRange(row, 1, 1, headerCols).merge();
  sheet.getRange(row, 1).setValue('FOLHA DE ESTATÍSTICAS DE JOGO')
    .setFontSize(14).setFontWeight('bold').setFontColor('#ffffff')
    .setHorizontalAlignment('center').setVerticalAlignment('middle');
  sheet.setRowHeight(row, 35);
  row++;

  sheet.getRange(row, 1, 1, headerCols).merge();
  var dateStr = config.date ? Utilities.formatDate(new Date(config.date), Session.getScriptTimeZone(), 'dd/MM/yyyy') : '-';
  var typeInfo = config.gameType === 'Oficial' ? (config.jornada ? 'S' + config.serie + ' J' + config.jornada : 'Oficial') : 'Não-oficial';
  var locationInfo = config.homeAway === 'Casa' ? '🏠 Casa' : '✈️ Fora';
  var modeInfo = config.analysisMode === 'Avançado' ? ' | Avançado' : '';
  sheet.getRange(row, 1).setValue(config.competition + '  |  ' + typeInfo + '  |  ' + locationInfo + '  |  ' + dateStr + '  |  2x' + config.halfDuration + 'min' + modeInfo)
    .setFontSize(10).setFontColor('#8892b0').setHorizontalAlignment('center');
  sheet.setRowHeight(row, 25);
  row++;

  // Spacer
  sheet.setRowHeight(row, 10);
  row++;

  // Score header: team A4:D4, score E4, opposition F4:N4
  sheet.getRange(row, 1, 3, 14).setBackground('#16213e');

  // Our team: A-D (cols 1-4, 4 columns)
  sheet.getRange(row, 1, 1, 4).merge();
  sheet.getRange(row, 1).setValue(config.ourTeam)
    .setFontSize(16).setFontWeight('bold').setFontColor('#4caf50')
    .setHorizontalAlignment('center').setVerticalAlignment('middle');

  // Score: E5 only
  sheet.getRange(row, 5).setValue(stats.goalsUs + ' - ' + stats.goalsThem)
    .setFontSize(28).setFontWeight('bold').setFontColor('#ffffff')
    .setHorizontalAlignment('center').setVerticalAlignment('middle');

  // Opponent: F-N (cols 6-14, 9 columns)
  sheet.getRange(row, 6, 1, 9).merge();
  sheet.getRange(row, 6).setValue(config.opponent)
    .setFontSize(16).setFontWeight('bold').setFontColor('#f44336')
    .setHorizontalAlignment('center').setVerticalAlignment('middle');

  sheet.setRowHeight(row, 50);
  row++;

  // Half scores
  sheet.getRange(row, 1, 1, headerCols).merge();
  sheet.getRange(row, 1).setValue('1ª Parte: ' + stats.h1GoalsUs + '-' + stats.h1GoalsThem + '    |    2ª Parte: ' + stats.h2GoalsUs + '-' + stats.h2GoalsThem)
    .setFontSize(10).setFontColor('#8892b0').setHorizontalAlignment('center');
  sheet.setRowHeight(row, 22);
  row++;

  sheet.setRowHeight(row, 8);
  row++;

  // === STATS SECTIONS ===
  var statsStartRow = row;
  row = writeStatsSection_(sheet, row, 'ESTATÍSTICAS DO JOGO', config, stats, null);
  row = writeStatsSection_(sheet, row, '1ª PARTE', config, stats, 1);
  row = writeStatsSection_(sheet, row, '2ª PARTE', config, stats, 2);

  // === EFFICIENCY SECTION ===
  row++;
  sheet.getRange(row, 1, 1, 5).merge();
  sheet.getRange(row, 1).setValue('EFICIÊNCIA DE REMATE')
    .setFontSize(11).setFontWeight('bold').setFontColor('#1a1a2e')
    .setHorizontalAlignment('center');
  sheet.setRowHeight(row, 28);
  row++;

  var effRows = [
    [stats.onTargetPctUs, '% Remates Enquadrados', stats.onTargetPctThem],
    [stats.conversionPctUs, '% Conversão (Golo/Enquadrado)', stats.conversionPctThem],
    [stats.shotsUs > 0 ? Math.round((stats.goalsUs / stats.shotsUs) * 100) + '%' : '-', '% Eficiência (Golo/Remate)', stats.shotsThem > 0 ? Math.round((stats.goalsThem / stats.shotsThem) * 100) + '%' : '-']
  ];

  for (var i = 0; i < effRows.length; i++) {
    sheet.getRange(row, 2).setValue(effRows[i][0]).setHorizontalAlignment('center').setFontWeight('bold').setFontColor('#2e7d32');
    sheet.getRange(row, 3).setValue(effRows[i][1]).setHorizontalAlignment('center').setFontSize(10);
    sheet.getRange(row, 4).setValue(effRows[i][2]).setHorizontalAlignment('center').setFontWeight('bold').setFontColor('#c62828');
    sheet.setRowHeight(row, 24);
    row++;
  }

  // === PLAYER STATS (if withPlayers) ===
  if (config.withPlayers) {
    row = writePlayerStatsSection_(sheet, row, config, events);
  }

  // === ADVANCED BREAKDOWN (if Avançado mode) ===
  if (config.analysisMode === 'Avançado') {
    row = writeAdvancedBreakdown_(sheet, row, config, events);
  }

  // === 5-MIN INTERVAL ANALYSIS (right side) ===
  writeIntervalSection_(sheet, statsStartRow, config, events);

  // === FOOTER ===
  row++;
  sheet.getRange(row, 1, 1, headerCols).merge();
  sheet.getRange(row, 1).setValue('Gerado automaticamente | ADCCA Game Analysis')
    .setFontSize(8).setFontColor('#999999').setHorizontalAlignment('center');

  // Remove columns beyond N (col 15+)
  if (sheet.getMaxColumns() > 14) {
    sheet.deleteColumns(15, sheet.getMaxColumns() - 14);
  }

  sheet.protect().setDescription('Resumo de jogo - não editar');
}

/**
 * Writes a stats comparison section (full game or per-half).
 * @private
 */
function writeStatsSection_(sheet, startRow, title, config, stats, half) {
  var row = startRow;
  row++;
  sheet.getRange(row, 1, 1, 5).merge();
  sheet.getRange(row, 1).setValue(title)
    .setFontSize(11).setFontWeight('bold').setFontColor('#1a1a2e')
    .setHorizontalAlignment('center');
  sheet.setRowHeight(row, 28);
  row++;

  sheet.getRange(row, 2).setValue(config.ourTeam).setFontWeight('bold').setHorizontalAlignment('center').setFontSize(9).setFontColor('#2e7d32');
  sheet.getRange(row, 3).setValue('').setHorizontalAlignment('center');
  sheet.getRange(row, 4).setValue(config.opponent).setFontWeight('bold').setHorizontalAlignment('center').setFontSize(9).setFontColor('#c62828');
  sheet.getRange(row, 1, 1, 5).setBackground('#f5f5f5');
  sheet.setRowHeight(row, 22);
  row++;

  var statRows;
  if (half === null) {
    statRows = [
      [stats.goalsUs, '⚽  Golos', stats.goalsThem],
      [stats.shotsUs, '🥅  Remates (total)', stats.shotsThem],
      [stats.onTargetUs, '      ↳ Enquadrados', stats.onTargetThem],
      [stats.cornersUs, '📐  Cantos', stats.cornersThem],
      [stats.foulsUs, '🚫  Faltas', stats.foulsThem],
      [stats.yellowsUs, '🟡  Cartões Amarelos', stats.yellowsThem],
      [stats.redsUs, '🔴  Cartões Vermelhos', stats.redsThem],
      [stats.timeoutUsStr, '⏸️  Timeout', stats.timeoutThemStr]
    ];
    // Add advanced stats if in Avançado mode
    if (config.analysisMode === 'Avançado') {
      statRows.push([stats.transicoesUs || 0, '⚡  Transições', stats.transicoesThem || 0]);
    }
  } else {
    var prefix = half === 1 ? 'h1' : 'h2';
    statRows = [
      [stats[prefix + 'GoalsUs'], '⚽  Golos', stats[prefix + 'GoalsThem']],
      [stats[prefix + 'ShotsUs'], '🥅  Remates', stats[prefix + 'ShotsThem']],
      [stats[prefix + 'CornersUs'], '📐  Cantos', stats[prefix + 'CornersThem']],
      [stats[prefix + 'FoulsUs'], '🚫  Faltas', stats[prefix + 'FoulsThem']]
    ];
  }

  for (var i = 0; i < statRows.length; i++) {
    var bg = (i % 2 === 0) ? '#ffffff' : '#fafafa';
    sheet.getRange(row, 1, 1, 5).setBackground(bg);
    sheet.getRange(row, 2).setValue(statRows[i][0])
      .setHorizontalAlignment('center').setFontWeight('bold').setFontSize(12).setFontColor('#2e7d32');
    sheet.getRange(row, 3).setValue(statRows[i][1])
      .setHorizontalAlignment('center').setFontSize(10).setFontColor('#333');
    sheet.getRange(row, 4).setValue(statRows[i][2])
      .setHorizontalAlignment('center').setFontWeight('bold').setFontSize(12).setFontColor('#c62828');
    sheet.setRowHeight(row, 26);
    if (statRows[i][0] > statRows[i][2]) {
      sheet.getRange(row, 2).setBackground('#e8f5e9');
    } else if (statRows[i][2] > statRows[i][0]) {
      sheet.getRange(row, 4).setBackground('#fce4ec');
    }
    row++;
  }

  sheet.getRange(row - 1, 1, 1, 5).setBorder(null, null, true, null, null, null, '#ddd', SpreadsheetApp.BorderStyle.SOLID);
  return row;
}

/**
 * Writes player statistics section.
 * Shows goals, fouls, cards per player.
 * @private
 */
function writePlayerStatsSection_(sheet, startRow, config, events) {
  var row = startRow;
  row++;
  sheet.getRange(row, 1, 1, 7).merge();
  sheet.getRange(row, 1).setValue('ESTATÍSTICAS POR JOGADOR')
    .setFontSize(11).setFontWeight('bold').setFontColor('#1a1a2e')
    .setHorizontalAlignment('center');
  sheet.setRowHeight(row, 28);
  row++;

  // Calculate minutes per player
  var playerMinutes = calculatePlayerMinutes_(events, config);

  // Headers
  sheet.getRange(row, 1).setValue('Jogador').setFontWeight('bold').setFontSize(9);
  sheet.getRange(row, 2).setValue('Min P1').setFontWeight('bold').setHorizontalAlignment('center').setFontSize(8);
  sheet.getRange(row, 3).setValue('Min P2').setFontWeight('bold').setHorizontalAlignment('center').setFontSize(8);
  sheet.getRange(row, 4).setValue('Min Total').setFontWeight('bold').setHorizontalAlignment('center').setFontSize(8);
  sheet.getRange(row, 5).setValue('⚽').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange(row, 6).setValue('🚫').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange(row, 7).setValue('🟡').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange(row, 8).setValue('🔴').setFontWeight('bold').setHorizontalAlignment('center');
  sheet.getRange(row, 1, 1, 8).setBackground('#f5f5f5');
  sheet.setRowHeight(row, 22);
  row++;

  // Gather player stats (goals, fouls, cards)
  var playerStats = {};
  for (var i = 0; i < events.length; i++) {
    var ev = events[i];
    if (!ev.player) continue;
    var isOur = (ev.team === 'Nós' || ev.team === config.ourTeam);
    if (!isOur) continue;
    if (!playerStats[ev.player]) playerStats[ev.player] = { goals: 0, fouls: 0, yellows: 0, reds: 0 };
    if (ev.eventType === 'Golo') playerStats[ev.player].goals++;
    if (ev.eventType === 'Falta') playerStats[ev.player].fouls++;
    if (ev.eventType === 'Cartão Amarelo') playerStats[ev.player].yellows++;
    if (ev.eventType === 'Cartão Vermelho') playerStats[ev.player].reds++;
  }

  // Merge all known players (from minutes and from stats)
  var allPlayers = {};
  var pmNames = Object.keys(playerMinutes);
  for (var i = 0; i < pmNames.length; i++) allPlayers[pmNames[i]] = true;
  var psNames = Object.keys(playerStats);
  for (var i = 0; i < psNames.length; i++) allPlayers[psNames[i]] = true;

  var names = Object.keys(allPlayers);
  if (names.length === 0) return row;

  // Sort by total minutes descending
  names.sort(function(a, b) {
    var ma = playerMinutes[a] ? playerMinutes[a].total : 0;
    var mb = playerMinutes[b] ? playerMinutes[b].total : 0;
    return mb - ma;
  });

  for (var i = 0; i < names.length; i++) {
    var name = names[i];
    var s = playerStats[name] || { goals: 0, fouls: 0, yellows: 0, reds: 0 };
    var m = playerMinutes[name] || { h1: 0, h2: 0, total: 0 };
    var bg = (i % 2 === 0) ? '#ffffff' : '#fafafa';
    sheet.getRange(row, 1, 1, 8).setBackground(bg);
    sheet.getRange(row, 1).setValue(name).setFontSize(10);
    sheet.getRange(row, 2).setValue(m.h1 || '').setHorizontalAlignment('center').setFontSize(10);
    sheet.getRange(row, 3).setValue(m.h2 || '').setHorizontalAlignment('center').setFontSize(10);
    sheet.getRange(row, 4).setValue(m.total || '').setHorizontalAlignment('center').setFontWeight('bold').setFontSize(10);
    sheet.getRange(row, 5).setValue(s.goals || '').setHorizontalAlignment('center').setFontWeight('bold').setFontColor('#2e7d32');
    sheet.getRange(row, 6).setValue(s.fouls || '').setHorizontalAlignment('center');
    sheet.getRange(row, 7).setValue(s.yellows || '').setHorizontalAlignment('center').setFontColor('#f9a825');
    sheet.getRange(row, 8).setValue(s.reds || '').setHorizontalAlignment('center').setFontColor('#c62828');
    sheet.setRowHeight(row, 24);
    row++;
  }

  return row;
}

/**
 * Calculates minutes played per player per half.
 * Uses "Titulares" event for starting lineup and "Substituição" events for changes.
 * @private
 * @return {Object} { playerName: { h1: number, h2: number, total: number } }
 */
function calculatePlayerMinutes_(events, config) {
  var halfDur = config.halfDuration;
  var minutes = {};

  // Find starters from "Titulares" event
  var starters = [];
  for (var i = 0; i < events.length; i++) {
    if (events[i].eventType === 'Titulares') {
      starters = String(events[i].outcome).split(', ').map(function(s) { return s.trim(); }).filter(function(s) { return s; });
      break;
    }
  }

  // Parse substitution events per half
  // Format of outcome: "playerOut → playerIn" (with ' → ' separator)
  var subs = { 1: [], 2: [] };
  for (var i = 0; i < events.length; i++) {
    var ev = events[i];
    if (ev.eventType !== 'Substituição') continue;
    var outcome = String(ev.outcome);
    // Try multiple arrow separators for robustness
    var parts = null;
    if (outcome.indexOf(' → ') >= 0) {
      parts = outcome.split(' → ');
    } else if (outcome.indexOf(' -> ') >= 0) {
      parts = outcome.split(' -> ');
    } else if (outcome.indexOf('→') >= 0) {
      parts = outcome.split('→');
    }
    if (parts && parts.length === 2) {
      var half = Number(ev.half);
      if (subs[half]) {
        subs[half].push({ minute: Number(ev.minute), out: parts[0].trim(), in_: parts[1].trim() });
      }
    }
  }

  // Calculate per-half minutes
  for (var half = 1; half <= 2; half++) {
    // Determine who starts this half
    var onCourt;
    if (half === 1) {
      onCourt = starters.slice();
    } else {
      // At start of 2nd half, the on-court players are whoever was on court at end of 1st half
      // Start with starters, apply all 1st half subs
      onCourt = starters.slice();
      for (var s = 0; s < subs[1].length; s++) {
        var sub = subs[1][s];
        var idx = findPlayerIndex_(onCourt, sub.out);
        if (idx >= 0) onCourt.splice(idx, 1);
        onCourt.push(sub.in_);
      }
    }

    // Track entry time for each player in this half
    var entryTime = {};
    for (var p = 0; p < onCourt.length; p++) {
      entryTime[onCourt[p]] = 0;
    }

    // Apply subs for this half
    var halfSubs = subs[half] || [];
    for (var s = 0; s < halfSubs.length; s++) {
      var sub = halfSubs[s];
      // Player going out: find matching name and record their minutes
      var outKey = findPlayerKey_(entryTime, sub.out);
      if (outKey !== null) {
        var played = sub.minute - entryTime[outKey];
        if (!minutes[outKey]) minutes[outKey] = { h1: 0, h2: 0, total: 0 };
        if (half === 1) minutes[outKey].h1 += played;
        else minutes[outKey].h2 += played;
        delete entryTime[outKey];
      }
      // Player coming in: set entry time
      entryTime[sub.in_] = sub.minute;
    }

    // Players still on court at end of half get full remaining time
    var remaining = Object.keys(entryTime);
    for (var p = 0; p < remaining.length; p++) {
      var player = remaining[p];
      var played = halfDur - entryTime[player];
      if (!minutes[player]) minutes[player] = { h1: 0, h2: 0, total: 0 };
      if (half === 1) minutes[player].h1 += played;
      else minutes[player].h2 += played;
    }
  }

  // Calculate totals
  var allPlayers = Object.keys(minutes);
  for (var i = 0; i < allPlayers.length; i++) {
    minutes[allPlayers[i]].total = minutes[allPlayers[i]].h1 + minutes[allPlayers[i]].h2;
  }

  return minutes;
}

/**
 * Finds a player in an array by normalized name comparison.
 * Handles emoji prefixes, extra spaces, and minor formatting differences.
 * @private
 */
function findPlayerIndex_(arr, name) {
  var normalized = normalizeName_(name);
  for (var i = 0; i < arr.length; i++) {
    if (normalizeName_(arr[i]) === normalized) return i;
  }
  return -1;
}

/**
 * Finds a matching key in an object by normalized name comparison.
 * @private
 */
function findPlayerKey_(obj, name) {
  var normalized = normalizeName_(name);
  var keys = Object.keys(obj);
  for (var i = 0; i < keys.length; i++) {
    if (normalizeName_(keys[i]) === normalized) return keys[i];
  }
  return null;
}

/**
 * Normalizes a player name for comparison: trims, removes emoji characters, collapses whitespace.
 * Keeps letters (including accented), digits, spaces, and hyphens.
 * @private
 */
function normalizeName_(name) {
  var str = String(name);
  // Remove characters outside basic printable range + accented Latin (keeps letters, digits, spaces, hyphens)
  var result = '';
  for (var i = 0; i < str.length; i++) {
    var code = str.charCodeAt(i);
    // Keep: space(32), digits(48-57), hyphen(45), letters(65-90, 97-122), accented Latin(192-255)
    if (code === 32 || code === 45 || (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || (code >= 192 && code <= 255)) {
      result += str[i];
    }
  }
  return result.replace(/\s+/g, ' ').trim();
}

/**
 * Writes advanced breakdown: goal types and transition types.
 * @private
 */
function writeAdvancedBreakdown_(sheet, startRow, config, events) {
  var row = startRow;

  // Goal types breakdown
  row++;
  sheet.getRange(row, 1, 1, 5).merge();
  sheet.getRange(row, 1).setValue('TIPOS DE GOLO')
    .setFontSize(11).setFontWeight('bold').setFontColor('#1a1a2e').setHorizontalAlignment('center');
  sheet.setRowHeight(row, 28);
  row++;

  var goalTypes = ['Jogada', 'Bola Parada', 'Contra-ataque', 'Penálti', 'Autogolo', 'Transição'];
  sheet.getRange(row, 2).setValue(config.ourTeam).setFontWeight('bold').setHorizontalAlignment('center').setFontSize(9).setFontColor('#2e7d32');
  sheet.getRange(row, 4).setValue(config.opponent).setFontWeight('bold').setHorizontalAlignment('center').setFontSize(9).setFontColor('#c62828');
  sheet.getRange(row, 1, 1, 5).setBackground('#f5f5f5');
  row++;

  for (var i = 0; i < goalTypes.length; i++) {
    var type = goalTypes[i];
    var usCount = countByOutcome_(events, config, 'Golo', type, 'us');
    var themCount = countByOutcome_(events, config, 'Golo', type, 'them');
    if (usCount === 0 && themCount === 0) continue;
    var bg = (row % 2 === 0) ? '#ffffff' : '#fafafa';
    sheet.getRange(row, 1, 1, 5).setBackground(bg);
    sheet.getRange(row, 2).setValue(usCount || '').setHorizontalAlignment('center').setFontWeight('bold').setFontColor('#2e7d32');
    sheet.getRange(row, 3).setValue(type).setHorizontalAlignment('center').setFontSize(10);
    sheet.getRange(row, 4).setValue(themCount || '').setHorizontalAlignment('center').setFontWeight('bold').setFontColor('#c62828');
    sheet.setRowHeight(row, 24);
    row++;
  }

  // Transition types breakdown
  row++;
  sheet.getRange(row, 1, 1, 5).merge();
  sheet.getRange(row, 1).setValue('TRANSIÇÕES (DETALHE)')
    .setFontSize(11).setFontWeight('bold').setFontColor('#1a1a2e').setHorizontalAlignment('center');
  sheet.setRowHeight(row, 28);
  row++;

  var transTypes = ['1x0+GR', '2x0+GR', '3x0+GR', '2x1+GR', '3x1+GR', '3x2+GR'];
  sheet.getRange(row, 2).setValue(config.ourTeam).setFontWeight('bold').setHorizontalAlignment('center').setFontSize(9).setFontColor('#2e7d32');
  sheet.getRange(row, 4).setValue(config.opponent).setFontWeight('bold').setHorizontalAlignment('center').setFontSize(9).setFontColor('#c62828');
  sheet.getRange(row, 1, 1, 5).setBackground('#f5f5f5');
  row++;

  for (var i = 0; i < transTypes.length; i++) {
    var type = transTypes[i];
    var usCount = countByOutcome_(events, config, 'Transição', type, 'us');
    var themCount = countByOutcome_(events, config, 'Transição', type, 'them');
    if (usCount === 0 && themCount === 0) continue;
    var bg = (row % 2 === 0) ? '#ffffff' : '#fafafa';
    sheet.getRange(row, 1, 1, 5).setBackground(bg);
    sheet.getRange(row, 2).setValue(usCount || '').setHorizontalAlignment('center').setFontWeight('bold').setFontColor('#2e7d32');
    sheet.getRange(row, 3).setValue(type).setHorizontalAlignment('center').setFontSize(10);
    sheet.getRange(row, 4).setValue(themCount || '').setHorizontalAlignment('center').setFontWeight('bold').setFontColor('#c62828');
    sheet.setRowHeight(row, 24);
    row++;
  }

  return row;
}

/**
 * Counts events by specific outcome (for advanced breakdown).
 * @private
 */
function countByOutcome_(events, config, eventType, outcome, teamKey) {
  var c = 0;
  for (var i = 0; i < events.length; i++) {
    var ev = events[i];
    if (ev.eventType !== eventType) continue;
    if (ev.outcome !== outcome) continue;
    var isOur = (ev.team === 'Nós' || ev.team === config.ourTeam);
    if (teamKey === 'us' && !isOur) continue;
    if (teamKey === 'them' && isOur) continue;
    c++;
  }
  return c;
}

/**
 * Writes the 5-minute interval analysis section on the RIGHT side of the sheet.
 * @private
 */
function writeIntervalSection_(sheet, startRow, config, events) {
  var row = startRow;
  var halfDur = config.halfDuration;
  var startCol = 7;

  var intervals = [];
  for (var m = 0; m < halfDur; m += 5) {
    var end = Math.min(m + 5, halfDur);
    intervals.push({ start: m, end: end, label: m + '-' + end + '\'' });
  }

  var numCols = 1 + intervals.length;
  sheet.setColumnWidth(startCol, 20);
  sheet.setColumnWidth(startCol + 1, 80);
  for (var c = 0; c < intervals.length; c++) {
    sheet.setColumnWidth(startCol + 2 + c, 50);
  }

  var titleCol = startCol + 1;
  row++;
  sheet.getRange(row, titleCol, 1, numCols).merge();
  sheet.getRange(row, titleCol).setValue('ANÁLISE POR INTERVALOS (5 min)')
    .setFontSize(11).setFontWeight('bold').setFontColor('#1a1a2e')
    .setHorizontalAlignment('center');
  sheet.setRowHeight(row, 28);
  row++;

  for (var h = 1; h <= 2; h++) {
    sheet.getRange(row, titleCol, 1, numCols).merge();
    sheet.getRange(row, titleCol).setValue('Parte ' + h)
      .setFontSize(10).setFontWeight('bold').setFontColor('#555')
      .setHorizontalAlignment('center');
    sheet.getRange(row, titleCol, 1, numCols).setBackground('#f0f0f0');
    row++;

    var headerValues = [''];
    for (var iv = 0; iv < intervals.length; iv++) {
      headerValues.push(intervals[iv].label);
    }
    sheet.getRange(row, titleCol, 1, numCols).setValues([headerValues]);
    sheet.getRange(row, titleCol, 1, numCols)
      .setFontSize(9).setFontWeight('bold').setHorizontalAlignment('center')
      .setBackground('#e8e8e8').setFontColor('#555');
    row++;

    var keyEvents = ['Golo', 'Remate', 'Falta'];
    if (config.analysisMode === 'Avançado') {
      keyEvents.push('Transição');
    }
    var teams = [
      { key: 'us', label: config.ourTeam, color: '#2e7d32', bg: '#e8f5e9' },
      { key: 'them', label: config.opponent, color: '#c62828', bg: '#fce4ec' }
    ];

    for (var t = 0; t < teams.length; t++) {
      sheet.getRange(row, titleCol, 1, numCols).setBackground(teams[t].bg);
      sheet.getRange(row, titleCol).setValue(teams[t].label)
        .setFontSize(9).setFontWeight('bold').setFontStyle('italic').setFontColor(teams[t].color);
      row++;

      for (var e = 0; e < keyEvents.length; e++) {
        var rowValues = [keyEvents[e]];
        for (var iv = 0; iv < intervals.length; iv++) {
          var cnt = countEventsInInterval_(events, config, keyEvents[e], teams[t].key, h, intervals[iv].start, intervals[iv].end);
          rowValues.push(cnt > 0 ? cnt : '');
        }
        sheet.getRange(row, titleCol, 1, numCols).setValues([rowValues]);
        sheet.getRange(row, titleCol).setFontSize(9).setFontColor('#666');
        sheet.getRange(row, titleCol + 1, 1, intervals.length).setHorizontalAlignment('center').setFontSize(10);
        for (var iv = 0; iv < intervals.length; iv++) {
          if (rowValues[iv + 1] && rowValues[iv + 1] > 0) {
            sheet.getRange(row, titleCol + 1 + iv).setFontWeight('bold').setFontColor(teams[t].color);
          }
        }
        row++;
      }
    }
    row++;
  }

  return row;
}

/**
 * Counts events in a specific time interval.
 * @private
 */
function countEventsInInterval_(events, config, eventType, teamKey, half, minuteStart, minuteEnd) {
  var count = 0;
  for (var i = 0; i < events.length; i++) {
    var ev = events[i];
    if (ev.eventType !== eventType) continue;
    if (ev.half !== half) continue;
    if (ev.minute < minuteStart || ev.minute >= minuteEnd) continue;
    var isOur = (ev.team === 'Nós' || ev.team === config.ourTeam);
    if (teamKey === 'us' && !isOur) continue;
    if (teamKey === 'them' && isOur) continue;
    count++;
  }
  return count;
}

/**
 * Calculates all game statistics from events.
 * @private
 */
function calculateGameStats_(events, config) {
  var s = {};

  function count(eventType, teamKey, half) {
    var c = 0;
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (ev.eventType !== eventType) continue;
      if (half && ev.half !== half) continue;
      var isOur = (ev.team === 'Nós' || ev.team === config.ourTeam);
      if (teamKey === 'us' && !isOur) continue;
      if (teamKey === 'them' && isOur) continue;
      c++;
    }
    return c;
  }

  function countOnTarget(teamKey, half) {
    var c = 0;
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (half && ev.half !== half) continue;
      var isOur = (ev.team === 'Nós' || ev.team === config.ourTeam);
      if (teamKey === 'us' && !isOur) continue;
      if (teamKey === 'them' && isOur) continue;
      if (ev.eventType === 'Remate' && ev.outcome === 'Enquadrado') c++;
      if (ev.eventType === 'Golo') c++;
    }
    return c;
  }

  // Totals
  s.goalsUs = count('Golo', 'us', null);
  s.goalsThem = count('Golo', 'them', null);
  s.shotsUs = count('Remate', 'us', null) + s.goalsUs;
  s.shotsThem = count('Remate', 'them', null) + s.goalsThem;
  s.onTargetUs = countOnTarget('us', null);
  s.onTargetThem = countOnTarget('them', null);
  s.cornersUs = count('Canto', 'us', null);
  s.cornersThem = count('Canto', 'them', null);
  s.foulsUs = count('Falta', 'us', null);
  s.foulsThem = count('Falta', 'them', null);
  s.yellowsUs = count('Cartão Amarelo', 'us', null);
  s.yellowsThem = count('Cartão Amarelo', 'them', null);
  s.redsUs = count('Cartão Vermelho', 'us', null);
  s.redsThem = count('Cartão Vermelho', 'them', null);
  s.timeoutsUs = count('Timeout', 'us', null);
  s.timeoutsThem = count('Timeout', 'them', null);

  // Timeout minutes (show when used: "P1: 12'" or "—")
  function getTimeoutStr(teamKey) {
    var parts = [];
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (ev.eventType !== 'Timeout') continue;
      var isOur = (ev.team === 'Nós' || ev.team === config.ourTeam);
      if (teamKey === 'us' && !isOur) continue;
      if (teamKey === 'them' && isOur) continue;
      parts.push('P' + ev.half + ': ' + ev.minute + '\'');
    }
    return parts.length > 0 ? parts.join(', ') : '—';
  }
  s.timeoutUsStr = getTimeoutStr('us');
  s.timeoutThemStr = getTimeoutStr('them');

  // Advanced stats
  s.transicoesUs = count('Transição', 'us', null);
  s.transicoesThem = count('Transição', 'them', null);

  // 1st Half
  s.h1GoalsUs = count('Golo', 'us', 1);
  s.h1GoalsThem = count('Golo', 'them', 1);
  s.h1ShotsUs = count('Remate', 'us', 1) + s.h1GoalsUs;
  s.h1ShotsThem = count('Remate', 'them', 1) + s.h1GoalsThem;
  s.h1FoulsUs = count('Falta', 'us', 1);
  s.h1FoulsThem = count('Falta', 'them', 1);
  s.h1CornersUs = count('Canto', 'us', 1);
  s.h1CornersThem = count('Canto', 'them', 1);

  // 2nd Half
  s.h2GoalsUs = count('Golo', 'us', 2);
  s.h2GoalsThem = count('Golo', 'them', 2);
  s.h2ShotsUs = count('Remate', 'us', 2) + s.h2GoalsUs;
  s.h2ShotsThem = count('Remate', 'them', 2) + s.h2GoalsThem;
  s.h2FoulsUs = count('Falta', 'us', 2);
  s.h2FoulsThem = count('Falta', 'them', 2);
  s.h2CornersUs = count('Canto', 'us', 2);
  s.h2CornersThem = count('Canto', 'them', 2);

  // Efficiency
  s.onTargetPctUs = s.shotsUs > 0 ? Math.round((s.onTargetUs / s.shotsUs) * 100) + '%' : '-';
  s.onTargetPctThem = s.shotsThem > 0 ? Math.round((s.onTargetThem / s.shotsThem) * 100) + '%' : '-';
  s.conversionPctUs = s.onTargetUs > 0 ? Math.round((s.goalsUs / s.onTargetUs) * 100) + '%' : '-';
  s.conversionPctThem = s.onTargetThem > 0 ? Math.round((s.goalsThem / s.onTargetThem) * 100) + '%' : '-';

  return s;
}
