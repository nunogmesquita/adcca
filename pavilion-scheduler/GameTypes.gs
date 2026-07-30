/**
 * GameTypes.gs
 * CRUD operations for game types stored in "Tipos de Jogo" sheet.
 *
 * Sheet columns:
 * A: Modalidade (ex: Futsal, Basquetebol, Andebol)
 * B: Escalao (ex: Iniciados, Juvenis, Seniores, Sub-14)
 * C: Duracao (min) - total occupation time
 * D: Setup (min) - preparation time before game
 * E: Cor (1-11) - Google Calendar color code
 */

var SHEET_TIPOS = 'Tipos de Jogo';

/**
 * Returns all game types from the sheet as array of objects.
 * Sorted by modalidade then escalao.
 * @return {Array<Object>} Array of game type objects
 */
function getGameTypes() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_TIPOS);
  if (!sheet) {
    throw new Error('Tab "Tipos de Jogo" nao encontrada. Crie o separador primeiro.');
  }

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return []; // No data (only header)
  }

  var data = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
  var types = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var modalidade = String(row[0]).trim();
    var escalao = String(row[1]).trim();
    var duracao = parseInt(row[2], 10);
    var setup = parseInt(row[3], 10);
    var cor = parseInt(row[4], 10);

    // Skip empty rows or invalid data
    if (!modalidade || isNaN(duracao) || duracao <= 0) {
      continue;
    }

    // Build display name from modalidade + escalao
    var nome = modalidade;
    if (escalao) {
      nome = modalidade + ' ' + escalao;
    }

    types.push({
      rowIndex: i + 2, // 1-based row in sheet (accounting for header)
      nome: nome,
      modalidade: modalidade,
      escalao: escalao || '',
      duracao: duracao,
      setup: isNaN(setup) ? 0 : setup,
      cor: (cor >= 1 && cor <= 11) ? cor : 1
    });
  }

  // Sort by modalidade then escalao
  types.sort(function(a, b) {
    var modCompare = a.modalidade.localeCompare(b.modalidade);
    if (modCompare !== 0) return modCompare;
    return a.escalao.localeCompare(b.escalao);
  });

  return types;
}

/**
 * Returns game types grouped by modalidade for the dropdown UI.
 * @return {Object} { modalidades: [...], typesByModalidade: { mod: [...] } }
 */
function getGameTypesGrouped() {
  var types = getGameTypes();
  var grouped = {};
  var modalidades = [];

  for (var i = 0; i < types.length; i++) {
    var mod = types[i].modalidade;
    if (!grouped[mod]) {
      grouped[mod] = [];
      modalidades.push(mod);
    }
    grouped[mod].push(types[i]);
  }

  return {
    modalidades: modalidades,
    typesByModalidade: grouped
  };
}

/**
 * Adds a new game type to the sheet.
 * @param {Object} gameType - { modalidade, escalao, duracao, setup, cor }
 * @return {Object} The created game type with rowIndex
 */
function addGameType(gameType) {
  validateGameType_(gameType);

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_TIPOS);
  if (!sheet) {
    throw new Error('Tab "Tipos de Jogo" nao encontrada.');
  }

  var newRow = [
    gameType.modalidade.trim(),
    (gameType.escalao || '').trim(),
    parseInt(gameType.duracao, 10),
    parseInt(gameType.setup, 10) || 0,
    parseInt(gameType.cor, 10) || 1
  ];

  sheet.appendRow(newRow);

  var modalidade = newRow[0];
  var escalao = newRow[1];

  return {
    rowIndex: sheet.getLastRow(),
    nome: escalao ? modalidade + ' ' + escalao : modalidade,
    modalidade: modalidade,
    escalao: escalao,
    duracao: newRow[2],
    setup: newRow[3],
    cor: newRow[4]
  };
}

/**
 * Updates an existing game type by row index.
 * @param {number} rowIndex - Row number in sheet (1-based)
 * @param {Object} gameType - { modalidade, escalao, duracao, setup, cor }
 * @return {Object} Updated game type
 */
function updateGameType(rowIndex, gameType) {
  validateGameType_(gameType);

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_TIPOS);
  if (!sheet) {
    throw new Error('Tab "Tipos de Jogo" nao encontrada.');
  }

  if (rowIndex < 2 || rowIndex > sheet.getLastRow()) {
    throw new Error('Linha invalida: ' + rowIndex);
  }

  var values = [
    gameType.modalidade.trim(),
    (gameType.escalao || '').trim(),
    parseInt(gameType.duracao, 10),
    parseInt(gameType.setup, 10) || 0,
    parseInt(gameType.cor, 10) || 1
  ];

  sheet.getRange(rowIndex, 1, 1, 5).setValues([values]);

  var modalidade = values[0];
  var escalao = values[1];

  return {
    rowIndex: rowIndex,
    nome: escalao ? modalidade + ' ' + escalao : modalidade,
    modalidade: modalidade,
    escalao: escalao,
    duracao: values[2],
    setup: values[3],
    cor: values[4]
  };
}

/**
 * Deletes a game type by row index.
 * @param {number} rowIndex - Row number in sheet (1-based)
 */
function deleteGameType(rowIndex) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_TIPOS);
  if (!sheet) {
    throw new Error('Tab "Tipos de Jogo" nao encontrada.');
  }

  if (rowIndex < 2 || rowIndex > sheet.getLastRow()) {
    throw new Error('Linha invalida: ' + rowIndex);
  }

  sheet.deleteRow(rowIndex);
}

/**
 * Validates game type object. Throws on invalid data.
 * @private
 */
function validateGameType_(gameType) {
  if (!gameType || !gameType.modalidade || String(gameType.modalidade).trim() === '') {
    throw new Error('Modalidade e obrigatoria.');
  }

  var duracao = parseInt(gameType.duracao, 10);
  if (isNaN(duracao) || duracao <= 0) {
    throw new Error('Duracao deve ser um numero positivo (em minutos).');
  }

  var setup = parseInt(gameType.setup, 10);
  if (isNaN(setup) || setup < 0) {
    throw new Error('Tempo de setup deve ser >= 0 minutos.');
  }

  var cor = parseInt(gameType.cor, 10);
  if (cor && (cor < 1 || cor > 11)) {
    throw new Error('Cor deve ser entre 1 e 11.');
  }
}
