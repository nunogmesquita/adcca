/**
 * Code.gs
 * Main entry point: menu, onOpen trigger, config helpers, sidebar launchers.
 */

/**
 * Runs when the spreadsheet is opened. Creates custom menu.
 */
function onOpen() {
  var ui = SpreadsheetApp.getUi();
  var menu = ui.createMenu('Pavilhao');
  menu.addItem('Agendar Jogo', 'showSchedulerSidebar');
  menu.addItem('Ver Calendario', 'showCalendarView');

  if (isCurrentUserAdmin()) {
    menu.addSeparator();
    menu.addItem('Gerir Tipos de Jogo', 'showAdminPanel');
  }

  menu.addToUi();
}

/**
 * Shows the calendar view modal dialog with FullCalendar.
 */
function showCalendarView() {
  var html = HtmlService.createHtmlOutputFromFile('CalendarView')
    .setWidth(900)
    .setHeight(600)
    .setTitle('Calendario do Pavilhao');
  SpreadsheetApp.getUi().showModalDialog(html, 'Calendario do Pavilhao');
}

/**
 * Shows the scheduling sidebar.
 */
function showSchedulerSidebar() {
  var html = HtmlService.createTemplateFromFile('Sidebar')
    .evaluate()
    .setTitle('Agendar Jogo')
    .setWidth(320);
  SpreadsheetApp.getUi().showSidebar(html);
}

/**
 * Shows the admin panel sidebar for managing game types.
 */
function showAdminPanel() {
  if (!isCurrentUserAdmin()) {
    SpreadsheetApp.getUi().alert('Sem permissao. Apenas administradores podem gerir tipos de jogo.');
    return;
  }

  var html = HtmlService.createTemplateFromFile('AdminPanel')
    .evaluate()
    .setTitle('Gerir Tipos de Jogo')
    .setWidth(320);
  SpreadsheetApp.getUi().showSidebar(html);
}

/**
 * Checks if the current user is an admin.
 * Reads ADMIN_EMAILS from Config tab.
 * @return {boolean} true if current user is admin
 */
function isCurrentUserAdmin() {
  var currentEmail = Session.getActiveUser().getEmail().toLowerCase();
  if (!currentEmail) {
    // If email not available (permissions), assume not admin
    return false;
  }

  var adminEmails = getConfigValue_('ADMIN_EMAILS');
  if (!adminEmails) {
    // No admin config = first user is effectively admin (fallback)
    return true;
  }

  var emails = adminEmails.split(',');
  for (var i = 0; i < emails.length; i++) {
    if (emails[i].trim().toLowerCase() === currentEmail) {
      return true;
    }
  }

  return false;
}

/**
 * Gets a configuration value from the Config tab.
 * @param {string} key - Configuration key name
 * @return {string|null} Value or null if not found
 * @private
 */
function getConfigValue_(key) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Config');
  if (!sheet) return null;

  var lastRow = sheet.getLastRow();
  if (lastRow < 1) return null;

  var data = sheet.getRange(1, 1, lastRow, 2).getValues();
  for (var i = 0; i < data.length; i++) {
    if (String(data[i][0]).trim().toUpperCase() === key.toUpperCase()) {
      return String(data[i][1]).trim() || null;
    }
  }

  return null;
}

/**
 * Include HTML file content (used for templating CSS/JS includes).
 * @param {string} filename - Name of HTML file to include
 * @return {string} Raw HTML content
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}
