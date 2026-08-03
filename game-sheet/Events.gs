/**
 * Events.gs
 * Handles recording, undoing, and querying game events.
 * Supports Simples and Avançado analysis modes.
 */

var SHEET_EVENTOS = 'Eventos';

/**
 * Standard event types (Simples mode).
 */
var EVENT_TYPES_SIMPLES = {
  'Golo': {
    outcomes: ['Jogada', 'Bola Parada', 'Contra-ataque', 'Penálti', 'Autogolo', 'Transição'],
    icon: '⚽'
  },
  'Remate': {
    outcomes: ['Enquadrado', 'Fora'],
    icon: '🥅'
  },
  'Canto': {
    outcomes: ['Direito', 'Esquerdo'],
    icon: '📐'
  },
  'Falta': {
    outcomes: [],
    icon: '🚫'
  },
  'Cartão Amarelo': {
    outcomes: [],
    icon: '🟡'
  },
  'Cartão Vermelho': {
    outcomes: [],
    icon: '🔴'
  },
  'Reposição GR': {
    outcomes: [],
    icon: '🧤'
  },
  'Timeout': {
    outcomes: [],
    icon: '⏸️'
  }
};

/**
 * Advanced event types (Avançado mode).
 * Includes everything from Simples + extended outcomes and new event types.
 * Note: No "Fora de Jogo" - futsal has no offside rule.
 */
var EVENT_TYPES_AVANCADO = {
  'Golo': {
    outcomes: ['Jogada', 'Bola Parada', 'Contra-ataque', 'Penálti', 'Autogolo', 'Transição'],
    icon: '⚽'
  },
  'Remate': {
    outcomes: ['Enquadrado', 'Fora', 'Poste', 'Defesa GR', 'Bloqueado'],
    icon: '🥅'
  },
  'Canto': {
    outcomes: ['Direito', 'Esquerdo'],
    icon: '📐'
  },
  'Falta': {
    outcomes: [],
    icon: '🚫'
  },
  'Cartão Amarelo': {
    outcomes: [],
    icon: '🟡'
  },
  'Cartão Vermelho': {
    outcomes: [],
    icon: '🔴'
  },
  'Transição': {
    outcomes: ['1x0+GR', '2x0+GR', '3x0+GR', '2x1+GR', '3x1+GR', '3x2+GR'],
    icon: '⚡'
  },
  'Reposição GR': {
    outcomes: [],
    icon: '🧤'
  },
  'Timeout': {
    outcomes: [],
    icon: '⏸️'
  }
};

/**
 * Returns the event types configuration based on the analysis mode.
 * @return {Object} Event types with outcomes and icons
 */
function getEventTypes() {
  var config = getGameConfig();
  if (config.analysisMode === 'Avançado') {
    return EVENT_TYPES_AVANCADO;
  }
  return EVENT_TYPES_SIMPLES;
}

/**
 * Records a game event to the Events sheet.
 * @param {number} half - 1 or 2
 * @param {number} minute - Minute of the game (within the half)
 * @param {string} team - Team identifier
 * @param {string} eventType - Type of event
 * @param {string} outcome - Outcome/detail (optional)
 * @param {string} player - Player identifier (optional, for withPlayers mode)
 * @return {Object} The recorded event with row index
 */
function recordEvent(half, minute, team, eventType, outcome, player) {
  var sheet = getSpreadsheet_().getSheetByName(SHEET_EVENTOS);
  if (!sheet) {
    throw new Error('Separador "Eventos" não encontrado. Execute setupSheets() primeiro.');
  }

  if (half !== 1 && half !== 2) {
    throw new Error('Parte deve ser 1 ou 2.');
  }
  if (minute < 0 || minute > 60) {
    throw new Error('Minuto inválido: ' + minute);
  }
  if (!team || String(team).trim() === '') {
    throw new Error('Equipa é obrigatória.');
  }

  // Validate event type (Substituição and Titulares are always valid)
  var validTypes = getEventTypes();
  if (!validTypes[eventType] && eventType !== 'Substituição' && eventType !== 'Titulares') {
    throw new Error('Tipo de evento inválido: ' + eventType);
  }

  var config = getGameConfig();

  // Timeout validation: only 1 per team per half
  if (eventType === 'Timeout') {
    var existingEvents = getAllEvents();
    for (var i = 0; i < existingEvents.length; i++) {
      if (existingEvents[i].eventType === 'Timeout' && existingEvents[i].half === half && existingEvents[i].team === team) {
        throw new Error('Timeout já utilizado por esta equipa nesta parte!');
      }
    }
  }

  var timestamp = new Date();
  var row = [
    timestamp, half, minute, team, eventType, outcome || '', player || '', ''
  ];

  sheet.appendRow(row);

  var lastRow = sheet.getLastRow();
  sheet.getRange(lastRow, 1).setNumberFormat('HH:mm:ss');
  sheet.getRange(lastRow, 2).setHorizontalAlignment('center');
  sheet.getRange(lastRow, 3).setHorizontalAlignment('center');

  var isOurTeam = (team === 'Nós' || team === config.ourTeam);
  if (isOurTeam) {
    sheet.getRange(lastRow, 1, 1, 8).setBackground('#e8f5e9');
  } else {
    sheet.getRange(lastRow, 1, 1, 8).setBackground('#fce4ec');
  }

  return {
    rowIndex: lastRow, timestamp: timestamp, half: half, minute: minute,
    team: team, eventType: eventType, outcome: outcome || '', player: player || ''
  };
}

/**
 * Undoes (deletes) the last recorded event.
 * @return {Object} Info about the deleted event, or null if no events
 */
function undoLastEvent() {
  var sheet = getSpreadsheet_().getSheetByName(SHEET_EVENTOS);
  if (!sheet) throw new Error('Separador "Eventos" não encontrado.');

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  var data = sheet.getRange(lastRow, 1, 1, 8).getValues()[0];
  var deletedEvent = {
    half: data[1], minute: data[2], team: data[3],
    eventType: data[4], outcome: data[5], player: data[6]
  };
  sheet.deleteRow(lastRow);
  return deletedEvent;
}

/**
 * Gets all events from the Events sheet as an array of objects.
 * @return {Array<Object>} Array of event objects
 */
function getAllEvents() {
  var sheet = getSpreadsheet_().getSheetByName(SHEET_EVENTOS);
  if (!sheet) return [];

  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  var data = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
  var events = [];
  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    events.push({
      timestamp: row[0], half: row[1], minute: row[2], team: row[3],
      eventType: row[4], outcome: row[5], player: row[6], notes: row[7]
    });
  }
  return events;
}

/**
 * Gets the accumulated foul count for a specific team in a half.
 * @param {number} half - 1 or 2
 * @param {string} team - Team identifier
 * @return {number} Foul count
 */
function getFoulCount(half, team) {
  var events = getAllEvents();
  var count = 0;
  for (var i = 0; i < events.length; i++) {
    var ev = events[i];
    if (ev.half !== half) continue;
    if (ev.eventType !== 'Falta') continue;
    if (ev.team === team) count++;
  }
  return count;
}
