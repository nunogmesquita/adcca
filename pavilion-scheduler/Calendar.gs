/**
 * Calendar.gs
 * Calendar event creation and conflict detection for pavilion scheduling.
 */

/**
 * Gets the shared calendar ID from the Config tab.
 * @return {string} Calendar ID
 * @private
 */
function getCalendarId_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Config');
  if (!sheet) {
    throw new Error('Tab "Config" nao encontrada. Crie o separador e adicione CALENDAR_ID.');
  }

  var lastRow = sheet.getLastRow();
  if (lastRow < 1) {
    throw new Error('Tab "Config" esta vazia. Adicione CALENDAR_ID.');
  }

  var data = sheet.getRange(1, 1, lastRow, 2).getValues();
  for (var i = 0; i < data.length; i++) {
    if (String(data[i][0]).trim().toUpperCase() === 'CALENDAR_ID') {
      var calId = String(data[i][1]).trim();
      if (!calId) {
        throw new Error('CALENDAR_ID esta vazio na tab Config.');
      }
      return calId;
    }
  }

  throw new Error('CALENDAR_ID nao encontrado na tab Config.');
}

/**
 * Gets the shared calendar object.
 * @return {Calendar} Google Calendar object
 * @private
 */
function getCalendar_() {
  var calendarId = getCalendarId_();
  var calendar = CalendarApp.getCalendarById(calendarId);
  if (!calendar) {
    throw new Error(
      'Calendario nao encontrado. Verifique se o ID esta correto e se tem acesso: ' + calendarId
    );
  }
  return calendar;
}

/**
 * Formats a Date object to Portuguese-friendly string.
 * @param {Date} date
 * @return {string} Formatted date (e.g., "15/03/2025 14:30")
 * @private
 */
function formatDateTime_(date) {
  var d = date.getDate().toString().padStart(2, '0');
  var m = (date.getMonth() + 1).toString().padStart(2, '0');
  var y = date.getFullYear();
  var h = date.getHours().toString().padStart(2, '0');
  var min = date.getMinutes().toString().padStart(2, '0');
  return d + '/' + m + '/' + y + ' ' + h + ':' + min;
}

/**
 * Full scheduling flow: calculate window, check conflicts, create event.
 * This is the MAIN function called from the sidebar.
 *
 * @param {Object} params - {
 *   gameTypeName: string,
 *   gameStartISO: string,
 *   durationMin: number,
 *   setupMin: number,
 *   categoria: string,
 *   cor: number,
 *   notas: string,
 *   forceCreate: boolean (if true, skip conflict check)
 * }
 * @return {Object} Result with conflicts info or success
 */
function scheduleGame(params) {
  // Handle case where Apps Script passes undefined or object is empty
  if (!params || typeof params !== 'object') {
    throw new Error('Parametros nao recebidos. Tipo: ' + typeof params + '. Valor: ' + JSON.stringify(params));
  }

  // Log received keys for debugging
  var keys = [];
  for (var k in params) {
    if (params.hasOwnProperty(k)) {
      keys.push(k + '=' + String(params[k]).substring(0, 30));
    }
  }

  if (!params.gameStartISO) {
    throw new Error('Data/hora nao definida. Params recebidos: ' + keys.join('; '));
  }

  var durationMin = parseInt(params.durationMin, 10) || 60;
  var setupMin = parseInt(params.setupMin, 10) || 0;

  // Parse game start time
  var gameStart = new Date(params.gameStartISO);
  if (isNaN(gameStart.getTime())) {
    // Fallback: try manual ISO parse
    var m = String(params.gameStartISO).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (m) {
      gameStart = new Date(parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3]), parseInt(m[4]), parseInt(m[5]), 0);
    }
    if (isNaN(gameStart.getTime())) {
      throw new Error('Data invalida: ' + params.gameStartISO);
    }
  }

  // Calculate occupation window
  var occupationStart = new Date(gameStart.getTime() - (setupMin * 60 * 1000));
  var occupationEnd = new Date(occupationStart.getTime() + (durationMin * 60 * 1000));

  // Check conflicts unless forced
  if (!params.forceCreate) {
    var calendar = getCalendar_();
    var events = calendar.getEvents(occupationStart, occupationEnd);

    if (events.length > 0) {
      var conflicts = [];
      for (var i = 0; i < events.length; i++) {
        var ev = events[i];
        conflicts.push({
          title: ev.getTitle(),
          startFormatted: formatDateTime_(ev.getStartTime()),
          endFormatted: formatDateTime_(ev.getEndTime())
        });
      }
      return {
        success: false,
        hasConflicts: true,
        conflicts: conflicts,
        occupationStart: formatDateTime_(occupationStart),
        occupationEnd: formatDateTime_(occupationEnd),
        message: 'Existem ' + conflicts.length + ' evento(s) em conflito. Deseja agendar na mesma?'
      };
    }
  }

  // Create event
  var calendar = getCalendar_();
  var title = '[' + params.categoria + '] ' + params.gameTypeName;

  var description = 'Tipo de Jogo: ' + params.gameTypeName + '\n' +
    'Categoria: ' + params.categoria + '\n' +
    'Inicio do jogo: ' + formatDateTime_(gameStart) + '\n' +
    'Pavilhao ocupado: ' + formatDateTime_(occupationStart) + ' - ' + formatDateTime_(occupationEnd) + '\n' +
    'Setup: ' + setupMin + ' min\n' +
    'Duracao total: ' + durationMin + ' min\n' +
    'Criado por: ' + Session.getActiveUser().getEmail() + '\n' +
    'Data de criacao: ' + formatDateTime_(new Date());

  if (params.notas && String(params.notas).trim()) {
    description += '\n\nNotas: ' + String(params.notas).trim();
  }

  var event = calendar.createEvent(title, occupationStart, occupationEnd, {
    description: description
  });

  // Set color
  var cor = parseInt(params.cor, 10);
  if (cor >= 1 && cor <= 11) {
    event.setColor(String(cor));
  }

  return {
    success: true,
    eventId: event.getId(),
    message: 'Jogo agendado com sucesso!\nPavilhao ocupado das ' +
      formatDateTime_(occupationStart) + ' ate ' + formatDateTime_(occupationEnd)
  };
}

/**
 * Gets calendar events for a date range (used by CalendarView dialog).
 * @param {string} startISO - ISO date string for range start
 * @param {string} endISO - ISO date string for range end
 * @return {Array<Object>} Events formatted for FullCalendar
 */
function getCalendarEvents(startISO, endISO) {
  var calendar = getCalendar_();

  var start = new Date(startISO);
  var end = new Date(endISO);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    // Fallback: parse manually
    var ms = String(startISO).match(/^(\d{4})-(\d{2})-(\d{2})/);
    var me = String(endISO).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ms) start = new Date(parseInt(ms[1]), parseInt(ms[2]) - 1, parseInt(ms[3]));
    if (me) end = new Date(parseInt(me[1]), parseInt(me[2]) - 1, parseInt(me[3]));
  }

  var events = calendar.getEvents(start, end);
  var result = [];

  var colorMap = {
    '1': '#7986cb', '2': '#33b679', '3': '#8e24aa', '4': '#e67c73',
    '5': '#f6bf26', '6': '#f4511e', '7': '#039be5', '8': '#616161',
    '9': '#3f51b5', '10': '#0b8043', '11': '#d50000'
  };

  for (var i = 0; i < events.length; i++) {
    var ev = events[i];
    var color = colorMap[ev.getColor()] || '#1a73e8';
    result.push({
      id: ev.getId(),
      title: ev.getTitle(),
      start: ev.getStartTime().toISOString(),
      end: ev.getEndTime().toISOString(),
      backgroundColor: color,
      borderColor: color,
      extendedProps: {
        description: ev.getDescription() || ''
      }
    });
  }

  return result;
}
