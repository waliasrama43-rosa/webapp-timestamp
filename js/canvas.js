/**
 * Canvas watermark rendering module
 * Draws configurable watermarks on survey photos
 */

/**
 * Render preview: draw image scaled to fit canvas, then overlay watermark
 * @param {HTMLCanvasElement} canvas - The preview canvas element
 * @param {HTMLImageElement} image - The source image
 * @param {Object} settings - Watermark settings
 */
function renderPreview(canvas, image, settings) {
    var ctx = canvas.getContext("2d");
    var cw = canvas.width;
    var ch = canvas.height;

    // Clear canvas
    ctx.clearRect(0, 0, cw, ch);

    // Scale image to fit canvas maintaining aspect ratio
    var imgRatio = image.width / image.height;
    var canvasRatio = cw / ch;
    var drawW, drawH, drawX, drawY;

    if (imgRatio > canvasRatio) {
        drawW = cw;
        drawH = cw / imgRatio;
        drawX = 0;
        drawY = (ch - drawH) / 2;
    } else {
        drawH = ch;
        drawW = ch * imgRatio;
        drawX = (cw - drawW) / 2;
        drawY = 0;
    }

    ctx.drawImage(image, drawX, drawY, drawW, drawH);

    // Draw watermark
    drawWatermark(ctx, settings, cw, ch, drawX, drawY, drawW, drawH);
}

/**
 * Render at full resolution, returns data URL
 * @param {HTMLImageElement} image - The source image
 * @param {Object} settings - Watermark settings
 * @returns {string} Data URL of the watermarked image
 */
function renderFull(image, settings) {
    var canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    var ctx = canvas.getContext("2d");

    ctx.drawImage(image, 0, 0);
    drawWatermark(ctx, settings, image.width, image.height, 0, 0, image.width, image.height);

    return canvas.toDataURL("image/jpeg", 0.92);
}

/**
 * Draw watermark on canvas context
 * Position options: top-left, top-right, bottom-left, bottom-right, top-center, bottom-center
 */
function drawWatermark(ctx, settings, canvasWidth, canvasHeight, areaX, areaY, areaW, areaH) {
    if (!settings) return;

    // Default values
    var fontSize = settings.fontSize || 14;
    var fontColor = settings.fontColor || "#FFFFFF";
    var fontFamily = settings.fontFamily || "Arial";
    var bgColor = settings.bgColor || "#000000";
    var bgOpacity = settings.bgOpacity !== undefined ? settings.bgOpacity : 0.5;
    var position = settings.position || "bottom-left";

    // Scale font size relative to image (base: 14px for 800px wide)
    var scaleFactor = areaW / 800;
    var scaledFontSize = Math.max(10, Math.round(fontSize * scaleFactor));
    var lineHeight = scaledFontSize * 1.4;
    var padding = scaledFontSize * 0.8;

    // Build text lines
    var lines = [];
    if (settings.showDate && settings.dateText) {
        lines.push("\u{1F4C5} " + settings.dateText);
    }
    if (settings.showTime && settings.timeText) {
        lines.push("\u{1F552} " + settings.timeText);
    }
    if (settings.showLocation && settings.locationName) {
        lines.push("\u{1F4CD} " + settings.locationName);
    }
    if (settings.showGPS && settings.gpsText) {
        lines.push("\u{1F30D} " + settings.gpsText);
    }
    if (settings.showTitle && settings.jobTitle) {
        lines.push("\u{1F4CB} " + settings.jobTitle);
    }
    if (settings.showSurveyor && settings.surveyorName) {
        lines.push("\u{1F464} " + settings.surveyorName);
    }

    if (lines.length === 0) return;

    // Measure text
    ctx.font = scaledFontSize + "px " + fontFamily;
    var maxWidth = 0;
    for (var i = 0; i < lines.length; i++) {
        var w = ctx.measureText(lines[i]).width;
        if (w > maxWidth) maxWidth = w;
    }

    // Logo handling
    var logoHeight = 0;
    var logoWidth = 0;
    var hasLogo = settings.showLogo && settings.logoImage;
    if (hasLogo) {
        logoHeight = scaledFontSize * 2.5;
        logoWidth = (settings.logoImage.width / settings.logoImage.height) * logoHeight;
        if (logoWidth > maxWidth) maxWidth = logoWidth;
    }

    // Calculate box dimensions
    var boxWidth = maxWidth + padding * 2;
    var boxHeight = (lines.length * lineHeight) + padding * 2 + logoHeight;

    // Calculate position
    var boxX, boxY;
    var margin = padding;

    switch (position) {
        case "top-left":
            boxX = areaX + margin;
            boxY = areaY + margin;
            break;
        case "top-right":
            boxX = areaX + areaW - boxWidth - margin;
            boxY = areaY + margin;
            break;
        case "top-center":
            boxX = areaX + (areaW - boxWidth) / 2;
            boxY = areaY + margin;
            break;
        case "bottom-left":
            boxX = areaX + margin;
            boxY = areaY + areaH - boxHeight - margin;
            break;
        case "bottom-right":
            boxX = areaX + areaW - boxWidth - margin;
            boxY = areaY + areaH - boxHeight - margin;
            break;
        case "bottom-center":
            boxX = areaX + (areaW - boxWidth) / 2;
            boxY = areaY + areaH - boxHeight - margin;
            break;
        default:
            boxX = areaX + margin;
            boxY = areaY + areaH - boxHeight - margin;
    }

    // Draw background rectangle
    ctx.save();
    ctx.globalAlpha = bgOpacity;
    ctx.fillStyle = bgColor;
    ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
    ctx.restore();

    // Draw logo if present
    var textStartY = boxY + padding;
    if (hasLogo) {
        try {
            ctx.drawImage(settings.logoImage, boxX + padding, textStartY, logoWidth, logoHeight);
        } catch (e) {
            // Logo drawing failed, continue without it
        }
        textStartY += logoHeight + padding * 0.5;
    }

    // Draw text lines
    ctx.font = scaledFontSize + "px " + fontFamily;
    ctx.fillStyle = fontColor;
    ctx.textBaseline = "top";

    for (var j = 0; j < lines.length; j++) {
        ctx.fillText(lines[j], boxX + padding, textStartY + j * lineHeight);
    }
}

// Export for Node.js testing (canvas not available in Node, but syntax check passes)
if (typeof module !== "undefined" && module.exports) {
    module.exports = { renderPreview: renderPreview, renderFull: renderFull, drawWatermark: drawWatermark };
}
