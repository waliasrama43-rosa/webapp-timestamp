/**
 * EXIF manipulation module using piexifjs
 * Reads and writes EXIF metadata for survey photos
 */

/**
 * Read existing EXIF data from an image data URL
 * Returns the parsed EXIF object from piexifjs
 */
function readExif(imageDataURL) {
    try {
        return piexif.load(imageDataURL);
    } catch (e) {
        console.warn("Gagal membaca EXIF:", e.message);
        return { "0th": {}, "Exif": {}, "GPS": {}, "1st": {}, "thumbnail": null };
    }
}

/**
 * Convert decimal GPS coordinate to EXIF rational format
 * Returns [[deg,1], [min,1], [sec*100, 100]]
 */
function gpsDecimalToExifRational(decimal) {
    var abs = Math.abs(decimal);
    var deg = Math.floor(abs);
    var minFloat = (abs - deg) * 60;
    var min = Math.floor(minFloat);
    var sec = Math.round((minFloat - min) * 6000);
    return [[deg, 1], [min, 1], [sec, 100]];
}

/**
 * Write EXIF data to an image data URL
 * watermarkData: { dateTime, latitude, longitude, title, location, surveyor }
 * Returns new data URL with EXIF embedded
 */
function writeExif(imageDataURL, watermarkData) {
    try {
        var exifObj = { "0th": {}, "Exif": {}, "GPS": {} };

        // DateTimeOriginal
        if (watermarkData.dateTime) {
            var dt = watermarkData.dateTime;
            var dateStr;
            if (dt instanceof Date) {
                var y = dt.getFullYear();
                var mo = dt.getMonth() + 1;
                var d = dt.getDate();
                var h = dt.getHours();
                var mi = dt.getMinutes();
                var s = dt.getSeconds();
                dateStr = y + ":" + (mo < 10 ? "0" + mo : mo) + ":" + (d < 10 ? "0" + d : d) + " " +
                          (h < 10 ? "0" + h : h) + ":" + (mi < 10 ? "0" + mi : mi) + ":" + (s < 10 ? "0" + s : s);
            } else {
                dateStr = String(dt);
            }
            exifObj["Exif"][piexif.ExifIFD.DateTimeOriginal] = dateStr;
            exifObj["Exif"][piexif.ExifIFD.DateTimeDigitized] = dateStr;
            exifObj["0th"][piexif.ImageIFD.DateTime] = dateStr;
        }

        // GPS coordinates
        if (watermarkData.latitude !== undefined && watermarkData.longitude !== undefined &&
            watermarkData.latitude !== null && watermarkData.longitude !== null) {
            var lat = parseFloat(watermarkData.latitude);
            var lng = parseFloat(watermarkData.longitude);

            if (!isNaN(lat) && !isNaN(lng)) {
                exifObj["GPS"][piexif.GPSIFD.GPSVersionID] = [2, 3, 0, 0];
                exifObj["GPS"][piexif.GPSIFD.GPSLatitudeRef] = lat >= 0 ? "N" : "S";
                exifObj["GPS"][piexif.GPSIFD.GPSLatitude] = gpsDecimalToExifRational(lat);
                exifObj["GPS"][piexif.GPSIFD.GPSLongitudeRef] = lng >= 0 ? "E" : "W";
                exifObj["GPS"][piexif.GPSIFD.GPSLongitude] = gpsDecimalToExifRational(lng);
                exifObj["GPS"][piexif.GPSIFD.GPSMapDatum] = "WGS-84";
            }
        }

        // ImageDescription (title + location)
        var description = "";
        if (watermarkData.title) description += watermarkData.title;
        if (watermarkData.location) {
            if (description) description += " - ";
            description += watermarkData.location;
        }
        if (description) {
            exifObj["0th"][piexif.ImageIFD.ImageDescription] = description;
        }

        // Artist (surveyor name)
        if (watermarkData.surveyor) {
            exifObj["0th"][piexif.ImageIFD.Artist] = watermarkData.surveyor;
        }

        // Software tag
        exifObj["0th"][piexif.ImageIFD.Software] = "Timestamp Watermark App";

        var exifBinary = piexif.dump(exifObj);
        return piexif.insert(exifBinary, imageDataURL);
    } catch (e) {
        console.warn("Gagal menulis EXIF:", e.message);
        return imageDataURL;
    }
}

// Export for Node.js testing
if (typeof module !== "undefined" && module.exports) {
    module.exports = { readExif: readExif, writeExif: writeExif, gpsDecimalToExifRational: gpsDecimalToExifRational };
}
