/**
 * Main application logic for Timestamp Watermark App
 * Handles UI events, file management, preview, and batch export
 */

(function() {
"use strict";

// Application state
var appState = {
    files: [],           // Array of { file, dataURL, img, parsed }
    currentIndex: 0,     // Currently previewed file index
    logoImage: null,     // Loaded logo Image element
    settings: getDefaultSettings()
};

function getDefaultSettings() {
    return {
        position: "bottom-left",
        dateFormat: "DD/MM/YYYY",
        fontSize: 14,
        fontColor: "#FFFFFF",
        fontFamily: "Arial",
        bgColor: "#000000",
        bgOpacity: 0.5,
        showDate: true,
        showTime: true,
        showLocation: true,
        showGPS: true,
        showTitle: true,
        showSurveyor: true,
        showLogo: false,
        locationName: "",
        gpsCoords: "",
        jobTitle: "",
        surveyorName: "",
        filenamePattern: "{original}_watermarked"
    };
}

// DOM elements cache
var els = {};

function initElements() {
    els.dropZone = document.getElementById("drop-zone");
    els.fileInput = document.getElementById("file-input");
    els.fileList = document.getElementById("file-list");
    els.previewCanvas = document.getElementById("preview-canvas");
    els.fileCount = document.getElementById("file-count");

    // Settings
    els.position = document.getElementById("setting-position");
    els.dateFormat = document.getElementById("setting-date-format");
    els.fontSize = document.getElementById("setting-font-size");
    els.fontColor = document.getElementById("setting-font-color");
    els.fontFamily = document.getElementById("setting-font-family");
    els.bgColor = document.getElementById("setting-bg-color");
    els.bgOpacity = document.getElementById("setting-bg-opacity");
    els.opacityValue = document.getElementById("opacity-value");

    // Content toggles
    els.showDate = document.getElementById("show-date");
    els.showTime = document.getElementById("show-time");
    els.showLocation = document.getElementById("show-location");
    els.showGPS = document.getElementById("show-gps");
    els.showTitle = document.getElementById("show-title");
    els.showSurveyor = document.getElementById("show-surveyor");
    els.showLogo = document.getElementById("show-logo");

    // Text inputs
    els.locationName = document.getElementById("input-location");
    els.gpsCoords = document.getElementById("input-gps");
    els.jobTitle = document.getElementById("input-title");
    els.surveyorName = document.getElementById("input-surveyor");
    els.filenamePattern = document.getElementById("input-filename-pattern");

    // Buttons
    els.btnGPS = document.getElementById("btn-gps");
    els.btnExport = document.getElementById("btn-export");
    els.logoInput = document.getElementById("logo-input");

    // Template
    els.templateName = document.getElementById("template-name");
    els.templateSelect = document.getElementById("template-select");
    els.btnTemplateSave = document.getElementById("btn-template-save");
    els.btnTemplateLoad = document.getElementById("btn-template-load");
    els.btnTemplateDelete = document.getElementById("btn-template-delete");
    els.btnTemplateExport = document.getElementById("btn-template-export");
    els.btnTemplateImport = document.getElementById("btn-template-import");
    els.templateImportInput = document.getElementById("template-import-input");

    // Progress
    els.progressContainer = document.getElementById("progress-container");
    els.progressBar = document.getElementById("progress-bar");
    els.progressText = document.getElementById("progress-text");

    // Toast
    els.toast = document.getElementById("toast");
}

// ---- File Handling ----

function handleFiles(filesList) {
    var validFiles = [];
    for (var i = 0; i < filesList.length; i++) {
        var f = filesList[i];
        if (f.type && f.type.match(/^image\/(jpeg|jpg|png|webp)$/i)) {
            validFiles.push(f);
        }
    }

    if (validFiles.length === 0) {
        showToast("Tidak ada file gambar yang valid (JPEG/PNG/WebP)");
        return;
    }

    // Process each file
    var loadPromises = validFiles.map(function(file) {
        return new Promise(function(resolve) {
            var reader = new FileReader();
            reader.onload = function(e) {
                var dataURL = e.target.result;
                var img = new Image();
                img.onload = function() {
                    var parsed = parseFilenameDateTime(file.name);
                    resolve({ file: file, dataURL: dataURL, img: img, parsed: parsed });
                };
                img.onerror = function() {
                    resolve(null);
                };
                img.src = dataURL;
            };
            reader.readAsDataURL(file);
        });
    });

    Promise.all(loadPromises).then(function(results) {
        results.forEach(function(r) {
            if (r) appState.files.push(r);
        });
        updateFileList();
        if (appState.files.length > 0) {
            selectFile(appState.files.length - validFiles.length);
        }
    });
}

function updateFileList() {
    els.fileList.innerHTML = "";
    els.fileCount.textContent = appState.files.length + " file";

    appState.files.forEach(function(item, index) {
        var div = document.createElement("div");
        div.className = "file-item" + (index === appState.currentIndex ? " active" : "");
        div.innerHTML = '<img class="file-thumb" src="' + item.dataURL + '" alt="">' +
                        '<span class="file-name">' + escapeHtml(item.file.name) + '</span>' +
                        '<button class="file-remove" data-index="' + index + '">&times;</button>';
        div.addEventListener("click", function(e) {
            if (!e.target.classList.contains("file-remove")) {
                selectFile(index);
            }
        });
        els.fileList.appendChild(div);
    });

    // Remove button handlers
    var removeBtns = els.fileList.querySelectorAll(".file-remove");
    removeBtns.forEach(function(btn) {
        btn.addEventListener("click", function(e) {
            e.stopPropagation();
            var idx = parseInt(btn.getAttribute("data-index"));
            appState.files.splice(idx, 1);
            if (appState.currentIndex >= appState.files.length) {
                appState.currentIndex = Math.max(0, appState.files.length - 1);
            }
            updateFileList();
            updatePreview();
        });
    });
}

function selectFile(index) {
    if (index < 0 || index >= appState.files.length) return;
    appState.currentIndex = index;

    // Auto-fill fields from parsed filename
    var item = appState.files[index];
    if (item.parsed) {
        if (item.parsed.location && !els.locationName.value) {
            els.locationName.value = item.parsed.location;
            appState.settings.locationName = item.parsed.location;
        }
        if (item.parsed.title && !els.jobTitle.value) {
            els.jobTitle.value = item.parsed.title;
            appState.settings.jobTitle = item.parsed.title;
        }
    }

    updateFileList();
    updatePreview();
}

// ---- Preview ----

function updatePreview() {
    var canvas = els.previewCanvas;
    var ctx = canvas.getContext("2d");

    if (appState.files.length === 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#333";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#888";
        ctx.font = "16px Arial";
        ctx.textAlign = "center";
        ctx.fillText("Pratinjau akan muncul di sini", canvas.width / 2, canvas.height / 2);
        ctx.textAlign = "start";
        return;
    }

    var item = appState.files[appState.currentIndex];
    if (!item) return;

    // Build render settings
    var s = Object.assign({}, appState.settings);

    // Generate text content
    var dateObj = item.parsed && item.parsed.date ? item.parsed.date : null;
    if (dateObj) {
        s.dateText = formatDate(dateObj, s.dateFormat);
        s.timeText = formatTime(dateObj);
    } else {
        s.dateText = "Tanggal tidak diketahui";
        s.timeText = "";
    }
    s.logoImage = appState.logoImage;

    // Only include GPS text in watermark if coords parse successfully
    var gpsInput = s.gpsCoords;
    var parsedGPS = parseGPSCoords(gpsInput);
    s.gpsText = parsedGPS ? gpsInput : "";

    // Validate GPS field: highlight red if non-empty but invalid
    if (gpsInput && gpsInput.trim() && !parsedGPS) {
        els.gpsCoords.classList.add("input-error");
    } else {
        els.gpsCoords.classList.remove("input-error");
    }

    renderPreview(canvas, item.img, s);
}

function collectSettings() {
    var s = appState.settings;
    s.position = els.position.value;
    s.dateFormat = els.dateFormat.value;
    s.fontSize = parseInt(els.fontSize.value) || 14;
    s.fontColor = els.fontColor.value;
    s.fontFamily = els.fontFamily.value;
    s.bgColor = els.bgColor.value;
    s.bgOpacity = parseFloat(els.bgOpacity.value);
    s.showDate = els.showDate.checked;
    s.showTime = els.showTime.checked;
    s.showLocation = els.showLocation.checked;
    s.showGPS = els.showGPS.checked;
    s.showTitle = els.showTitle.checked;
    s.showSurveyor = els.showSurveyor.checked;
    s.showLogo = els.showLogo.checked;
    s.locationName = els.locationName.value;
    s.gpsCoords = els.gpsCoords.value;
    s.jobTitle = els.jobTitle.value;
    s.surveyorName = els.surveyorName.value;
    s.filenamePattern = els.filenamePattern.value || "{original}_watermarked";

    // Validate GPS input: highlight field if non-empty but invalid
    var gpsVal = s.gpsCoords;
    if (gpsVal && gpsVal.trim() && !parseGPSCoords(gpsVal)) {
        els.gpsCoords.classList.add("input-error");
    } else {
        els.gpsCoords.classList.remove("input-error");
    }

    return s;
}

// ---- Batch Export ----

function batchExport() {
    if (appState.files.length === 0) {
        showToast("Tidak ada file untuk diekspor");
        return;
    }

    els.progressContainer.style.display = "block";
    els.btnExport.disabled = true;
    var total = appState.files.length;
    var processed = 0;
    var warnedDateUnknown = false;

    function processNext(index) {
        if (index >= total) {
            els.progressContainer.style.display = "none";
            els.btnExport.disabled = false;
            showToast("Ekspor selesai! " + total + " file diproses.");
            return;
        }

        var item = appState.files[index];
        var s = Object.assign({}, appState.settings);
        var dateObj = item.parsed && item.parsed.date ? item.parsed.date : null;
        if (dateObj) {
            s.dateText = formatDate(dateObj, s.dateFormat);
            s.timeText = formatTime(dateObj);
        } else {
            s.dateText = "Tanggal tidak diketahui";
            s.timeText = "";
            if (!warnedDateUnknown) {
                warnedDateUnknown = true;
                showToast("Peringatan: beberapa file tidak memiliki tanggal yang dapat dikenali");
            }
        }
        // EXIF still needs a valid date object
        var exifDateObj = dateObj || new Date();
        // Only include GPS text in watermark if coords parse successfully
        var parsedGPS = parseGPSCoords(s.gpsCoords);
        s.gpsText = parsedGPS ? s.gpsCoords : "";
        s.logoImage = appState.logoImage;

        // Render watermark
        var watermarkedDataURL = renderFull(item.img, s);

        // Write EXIF
        var exifData = {
            dateTime: exifDateObj,
            latitude: parsedGPS ? parsedGPS.lat : null,
            longitude: parsedGPS ? parsedGPS.lng : null,
            title: s.jobTitle,
            location: s.locationName,
            surveyor: s.surveyorName
        };
        var finalDataURL = writeExif(watermarkedDataURL, exifData);

        // Null out intermediate data URL to allow GC
        watermarkedDataURL = null;

        // Generate filename
        var originalName = item.file.name.replace(/\.[^.]+$/, "");
        var vars = {
            date: s.dateText.replace(/[/]/g, "-"),
            time: s.timeText.replace(/:/g, "."),
            location: s.locationName,
            title: s.jobTitle,
            surveyor: s.surveyorName,
            original: originalName
        };
        var filename = generateFilename(s.filenamePattern, vars) + ".jpg";

        // Download
        downloadFile(finalDataURL, filename);

        // Null out final data URL to allow GC
        finalDataURL = null;

        // Update progress
        processed++;
        var percent = Math.round((processed / total) * 100);
        els.progressBar.style.width = percent + "%";
        els.progressText.textContent = processed + " / " + total + " (" + percent + "%)";

        // Process next with small delay to avoid blocking UI
        setTimeout(function() { processNext(index + 1); }, 100);
    }

    els.progressBar.style.width = "0%";
    els.progressText.textContent = "0 / " + total + " (0%)";
    processNext(0);
}

function parseGPSCoords(str) {
    if (!str) return null;
    // Expected format: "-7.1234, 112.5678" or "-7.1234,112.5678"
    var parts = str.split(",");
    if (parts.length !== 2) return null;
    var lat = parseFloat(parts[0].trim());
    var lng = parseFloat(parts[1].trim());
    if (isNaN(lat) || isNaN(lng)) return null;
    return { lat: lat, lng: lng };
}

function downloadFile(dataURL, filename) {
    var blob = dataURLtoBlob(dataURL);
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ---- GPS Auto-detect ----

function autoDetectGPS() {
    els.btnGPS.disabled = true;
    els.btnGPS.textContent = "Mendeteksi...";
    getCurrentPosition().then(function(pos) {
        var coords = pos.latitude.toFixed(6) + ", " + pos.longitude.toFixed(6);
        els.gpsCoords.value = coords;
        appState.settings.gpsCoords = coords;
        els.btnGPS.disabled = false;
        els.btnGPS.textContent = "Deteksi GPS";
        showToast("Lokasi GPS terdeteksi!");
        updatePreview();
    }).catch(function(err) {
        els.btnGPS.disabled = false;
        els.btnGPS.textContent = "Deteksi GPS";
        showToast("Gagal: " + err.message);
    });
}

// ---- Template Management ----

function refreshTemplateList() {
    var templates = listTemplates();
    els.templateSelect.innerHTML = '<option value="">-- Pilih Template --</option>';
    templates.forEach(function(name) {
        var opt = document.createElement("option");
        opt.value = name;
        opt.textContent = name;
        els.templateSelect.appendChild(opt);
    });
}

function handleTemplateSave() {
    var name = els.templateName.value.trim();
    if (!name) {
        showToast("Masukkan nama template");
        return;
    }
    collectSettings();
    saveTemplate(name, appState.settings);
    refreshTemplateList();
    showToast("Template \"" + name + "\" disimpan!");
}

function handleTemplateLoad() {
    var name = els.templateSelect.value;
    if (!name) {
        showToast("Pilih template terlebih dahulu");
        return;
    }
    var settings = loadTemplate(name);
    if (settings) {
        appState.settings = settings;
        applySettingsToUI(settings);
        updatePreview();
        showToast("Template \"" + name + "\" dimuat!");
    }
}

function handleTemplateDelete() {
    var name = els.templateSelect.value;
    if (!name) {
        showToast("Pilih template terlebih dahulu");
        return;
    }
    deleteTemplate(name);
    refreshTemplateList();
    showToast("Template \"" + name + "\" dihapus!");
}

function handleTemplateExport() {
    var json = exportTemplates();
    var blob = new Blob([json], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "templates_watermark.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Template diekspor!");
}

function handleTemplateImport() {
    els.templateImportInput.click();
}

function applySettingsToUI(s) {
    els.position.value = s.position || "bottom-left";
    els.dateFormat.value = s.dateFormat || "DD/MM/YYYY";
    els.fontSize.value = s.fontSize || 14;
    els.fontColor.value = s.fontColor || "#FFFFFF";
    els.fontFamily.value = s.fontFamily || "Arial";
    els.bgColor.value = s.bgColor || "#000000";
    els.bgOpacity.value = s.bgOpacity !== undefined ? s.bgOpacity : 0.5;
    els.opacityValue.textContent = Math.round((s.bgOpacity || 0.5) * 100) + "%";
    els.showDate.checked = s.showDate !== false;
    els.showTime.checked = s.showTime !== false;
    els.showLocation.checked = s.showLocation !== false;
    els.showGPS.checked = s.showGPS !== false;
    els.showTitle.checked = s.showTitle !== false;
    els.showSurveyor.checked = s.showSurveyor !== false;
    els.showLogo.checked = s.showLogo || false;
    els.locationName.value = s.locationName || "";
    els.gpsCoords.value = s.gpsCoords || "";
    els.jobTitle.value = s.jobTitle || "";
    els.surveyorName.value = s.surveyorName || "";
    els.filenamePattern.value = s.filenamePattern || "{original}_watermarked";
}

// ---- Utility ----

function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    setTimeout(function() {
        els.toast.classList.remove("show");
    }, 3000);
}

function escapeHtml(str) {
    var div = document.createElement("div");
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
}

// ---- Event Listeners ----

function initEventListeners() {
    // Drop zone
    els.dropZone.addEventListener("click", function() {
        els.fileInput.click();
    });

    els.dropZone.addEventListener("dragover", function(e) {
        e.preventDefault();
        els.dropZone.classList.add("dragover");
    });

    els.dropZone.addEventListener("dragleave", function() {
        els.dropZone.classList.remove("dragover");
    });

    els.dropZone.addEventListener("drop", function(e) {
        e.preventDefault();
        els.dropZone.classList.remove("dragover");
        handleFiles(e.dataTransfer.files);
    });

    els.fileInput.addEventListener("change", function(e) {
        handleFiles(e.target.files);
        e.target.value = "";
    });

    // Settings change handlers
    var settingInputs = [
        els.position, els.dateFormat, els.fontSize, els.fontColor,
        els.fontFamily, els.bgColor, els.bgOpacity,
        els.showDate, els.showTime, els.showLocation,
        els.showGPS, els.showTitle, els.showSurveyor, els.showLogo,
        els.locationName, els.gpsCoords, els.jobTitle, els.surveyorName
    ];

    settingInputs.forEach(function(el) {
        if (!el) return;
        var event = (el.type === "checkbox" || el.tagName === "SELECT") ? "change" : "input";
        el.addEventListener(event, function() {
            collectSettings();
            if (el === els.bgOpacity) {
                els.opacityValue.textContent = Math.round(parseFloat(els.bgOpacity.value) * 100) + "%";
            }
            updatePreview();
        });
    });

    // GPS button
    els.btnGPS.addEventListener("click", autoDetectGPS);

    // Logo upload
    els.logoInput.addEventListener("change", function(e) {
        var file = e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function(ev) {
            var img = new Image();
            img.onload = function() {
                appState.logoImage = img;
                updatePreview();
                showToast("Logo dimuat!");
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    });

    // Export
    els.btnExport.addEventListener("click", batchExport);

    // Template buttons
    els.btnTemplateSave.addEventListener("click", handleTemplateSave);
    els.btnTemplateLoad.addEventListener("click", handleTemplateLoad);
    els.btnTemplateDelete.addEventListener("click", handleTemplateDelete);
    els.btnTemplateExport.addEventListener("click", handleTemplateExport);
    els.btnTemplateImport.addEventListener("click", handleTemplateImport);

    els.templateImportInput.addEventListener("change", function(e) {
        var file = e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function(ev) {
            if (importTemplates(ev.target.result)) {
                refreshTemplateList();
                showToast("Template berhasil diimpor!");
            } else {
                showToast("Format file template tidak valid");
            }
        };
        reader.readAsText(file);
    });
}

// ---- Service Worker Registration ----

function registerServiceWorker() {
    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("./sw.js").then(function(reg) {
            console.log("Service Worker terdaftar:", reg.scope);
        }).catch(function(err) {
            console.warn("Service Worker gagal:", err);
        });
    }
}

// ---- Initialize ----

function init() {
    initElements();
    initEventListeners();
    refreshTemplateList();
    registerServiceWorker();
    updatePreview();
}

document.addEventListener("DOMContentLoaded", init);

})();
