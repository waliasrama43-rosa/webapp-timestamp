/**
 * Utility functions for Timestamp Watermark App
 */

/**
 * Format a Date object according to given format string
 * Supports: DD/MM/YYYY, YYYY-MM-DD, DD-MM-YYYY, MM/DD/YYYY, DD MMM YYYY
 */
function formatDate(date, format) {
    if (!date) return "";
    var d = date.getDate();
    var m = date.getMonth() + 1;
    var y = date.getFullYear();
    var dd = d < 10 ? "0" + d : "" + d;
    var mm = m < 10 ? "0" + m : "" + m;
    var months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
                  "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

    switch (format) {
        case "DD/MM/YYYY":
            return dd + "/" + mm + "/" + y;
        case "YYYY-MM-DD":
            return y + "-" + mm + "-" + dd;
        case "DD-MM-YYYY":
            return dd + "-" + mm + "-" + y;
        case "MM/DD/YYYY":
            return mm + "/" + dd + "/" + y;
        case "DD MMM YYYY":
            return dd + " " + months[date.getMonth()] + " " + y;
        default:
            return dd + "/" + mm + "/" + y;
    }
}

/**
 * Format time as HH:MM:SS
 */
function formatTime(date) {
    if (!date) return "";
    var h = date.getHours();
    var m = date.getMinutes();
    var s = date.getSeconds();
    return (h < 10 ? "0" + h : h) + ":" +
           (m < 10 ? "0" + m : m) + ":" +
           (s < 10 ? "0" + s : s);
}

/**
 * Generate filename from pattern with variable substitution
 * Variables: {date}, {time}, {location}, {title}, {surveyor}, {original}
 */
function generateFilename(pattern, vars) {
    if (!pattern) pattern = "{original}_watermarked";
    var result = pattern;
    result = result.replace(/\{date\}/g, vars.date || "");
    result = result.replace(/\{time\}/g, vars.time || "");
    result = result.replace(/\{location\}/g, vars.location || "");
    result = result.replace(/\{title\}/g, vars.title || "");
    result = result.replace(/\{surveyor\}/g, vars.surveyor || "");
    result = result.replace(/\{original\}/g, vars.original || "");
    return sanitizeFilename(result);
}

/**
 * Parse date and time from filenames like:
 * "2026-05-01 05.49.37_Kedung Bako_(Judul-SRT 48 PASURUAN).jpg"
 * Returns { date: Date|null, location: string, title: string }
 */
function parseFilenameDateTime(filename) {
    var result = { date: null, location: "", title: "" };
    if (!filename) return result;

    // Remove extension
    var name = filename.replace(/\.[^.]+$/, "");

    // Try pattern: YYYY-MM-DD HH.MM.SS_Location_(Title)
    var match = name.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2})\.(\d{2})\.(\d{2})_([^_]+)_\(([^)]+)\)/);
    if (match) {
        var year = parseInt(match[1]);
        var month = parseInt(match[2]) - 1;
        var day = parseInt(match[3]);
        var hour = parseInt(match[4]);
        var min = parseInt(match[5]);
        var sec = parseInt(match[6]);
        result.date = new Date(year, month, day, hour, min, sec);
        result.location = match[7].trim();
        result.title = match[8].trim();
        return result;
    }

    // Try simpler pattern: YYYY-MM-DD HH.MM.SS
    var match2 = name.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2})\.(\d{2})\.(\d{2})/);
    if (match2) {
        result.date = new Date(
            parseInt(match2[1]), parseInt(match2[2]) - 1, parseInt(match2[3]),
            parseInt(match2[4]), parseInt(match2[5]), parseInt(match2[6])
        );
        // Try to extract location after the datetime
        var rest = name.slice(match2[0].length);
        if (rest.charAt(0) === "_") rest = rest.slice(1);
        var parts = rest.split("_");
        if (parts.length > 0) result.location = parts[0].trim();
        if (parts.length > 1) result.title = parts[1].replace(/[()]/g, "").trim();
        return result;
    }

    // Try pattern: DD-MM-YYYY or DD/MM/YYYY
    var match3 = name.match(/(\d{2})[-\/](\d{2})[-\/](\d{4})/);
    if (match3) {
        result.date = new Date(parseInt(match3[3]), parseInt(match3[2]) - 1, parseInt(match3[1]));
    }

    return result;
}

/**
 * Remove invalid filename characters
 */
function sanitizeFilename(name) {
    return name.replace(/[<>:"/\\|?*]/g, "_").replace(/\s+/g, " ").trim();
}

/**
 * Convert data URL to Blob
 */
function dataURLtoBlob(dataURL) {
    var parts = dataURL.split(",");
    var mime = parts[0].match(/:(.*?);/)[1];
    var binary = atob(parts[1]);
    var array = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) {
        array[i] = binary.charCodeAt(i);
    }
    return new Blob([array], { type: mime });
}

/**
 * Get current GPS position (wraps navigator.geolocation in a Promise)
 */
function getCurrentPosition() {
    return new Promise(function(resolve, reject) {
        if (!navigator.geolocation) {
            reject(new Error("Geolocation tidak didukung oleh browser ini"));
            return;
        }
        navigator.geolocation.getCurrentPosition(
            function(pos) {
                resolve({
                    latitude: pos.coords.latitude,
                    longitude: pos.coords.longitude,
                    altitude: pos.coords.altitude,
                    accuracy: pos.coords.accuracy
                });
            },
            function(err) {
                reject(new Error("Gagal mendapatkan lokasi: " + err.message));
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    });
}

/**
 * Convert decimal degrees to DMS (degrees, minutes, seconds) array for EXIF GPS
 * Returns [[degrees,1], [minutes,1], [seconds*100, 100]]
 */
function decimalToDMS(decimal) {
    var abs = Math.abs(decimal);
    var deg = Math.floor(abs);
    var minFloat = (abs - deg) * 60;
    var min = Math.floor(minFloat);
    var sec = Math.round((minFloat - min) * 6000);
    return [[deg, 1], [min, 1], [sec, 100]];
}

// Export for Node.js testing
if (typeof module !== "undefined" && module.exports) {
    module.exports = { formatDate: formatDate, formatTime: formatTime,
        generateFilename: generateFilename, parseFilenameDateTime: parseFilenameDateTime,
        sanitizeFilename: sanitizeFilename, decimalToDMS: decimalToDMS };
}
