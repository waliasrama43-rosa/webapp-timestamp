/**
 * Template management using LocalStorage
 * Saves and loads watermark configuration templates
 */

var TEMPLATE_STORAGE_KEY = "tsw_templates";

/**
 * Get all templates from localStorage
 */
function _getTemplatesStore() {
    try {
        var data = localStorage.getItem(TEMPLATE_STORAGE_KEY);
        return data ? JSON.parse(data) : {};
    } catch (e) {
        return {};
    }
}

/**
 * Save templates object to localStorage
 */
function _setTemplatesStore(store) {
    localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(store));
}

/**
 * Save a template with the given name and settings
 * Settings object includes: position, dateFormat, fontSize, fontColor, fontFamily,
 * bgColor, bgOpacity, showDate, showTime, showLocation, showGPS, showTitle,
 * showSurveyor, showLogo, locationName, gpsCoords, jobTitle, surveyorName, filenamePattern
 */
function saveTemplate(name, settings) {
    if (!name || !settings) return false;
    var store = _getTemplatesStore();
    store[name] = {
        name: name,
        settings: settings,
        savedAt: new Date().toISOString()
    };
    _setTemplatesStore(store);
    return true;
}

/**
 * Load a template by name
 * Returns the settings object or null if not found
 */
function loadTemplate(name) {
    var store = _getTemplatesStore();
    if (store[name]) {
        return store[name].settings;
    }
    return null;
}

/**
 * Delete a template by name
 */
function deleteTemplate(name) {
    var store = _getTemplatesStore();
    if (store[name]) {
        delete store[name];
        _setTemplatesStore(store);
        return true;
    }
    return false;
}

/**
 * List all saved template names
 * Returns array of strings
 */
function listTemplates() {
    var store = _getTemplatesStore();
    return Object.keys(store);
}

/**
 * Export all templates as a JSON string
 */
function exportTemplates() {
    var store = _getTemplatesStore();
    return JSON.stringify(store, null, 2);
}

/**
 * Import templates from a JSON string
 * Merges with existing templates (overwrites duplicates)
 * Validates each entry has expected structure (object with settings property)
 */
function importTemplates(jsonString) {
    try {
        var imported = JSON.parse(jsonString);
        if (typeof imported !== "object" || imported === null || Array.isArray(imported)) {
            return false;
        }
        var store = _getTemplatesStore();
        for (var key in imported) {
            if (imported.hasOwnProperty(key)) {
                var entry = imported[key];
                // Validate: entry must be an object with a settings property that is also an object
                if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
                    continue;
                }
                if (typeof entry.settings !== "object" || entry.settings === null || Array.isArray(entry.settings)) {
                    continue;
                }
                store[key] = entry;
            }
        }
        _setTemplatesStore(store);
        return true;
    } catch (e) {
        return false;
    }
}

// Export for Node.js testing
if (typeof module !== "undefined" && module.exports) {
    module.exports = { saveTemplate: saveTemplate, loadTemplate: loadTemplate,
        deleteTemplate: deleteTemplate, listTemplates: listTemplates,
        exportTemplates: exportTemplates, importTemplates: importTemplates };
}
