/**
 * piexifjs - EXIF manipulation library for JavaScript
 * Based on piexifjs v1.0.6 (MIT License)
 * Handles reading/writing EXIF data in JPEG files via data URLs
 */
(function() {
"use strict";

var ImageIFD = {
    ImageDescription: 270,
    Make: 271,
    Model: 272,
    Orientation: 274,
    XResolution: 282,
    YResolution: 283,
    ResolutionUnit: 296,
    Software: 305,
    DateTime: 306,
    Artist: 315,
    Copyright: 33432
};

var ExifIFD = {
    ExposureTime: 33434,
    FNumber: 33437,
    ExposureProgram: 34850,
    ISOSpeedRatings: 34855,
    ExifVersion: 36864,
    DateTimeOriginal: 36867,
    DateTimeDigitized: 36868,
    ComponentsConfiguration: 37121,
    ShutterSpeedValue: 37377,
    ApertureValue: 37378,
    BrightnessValue: 37379,
    ExposureBiasValue: 37380,
    MeteringMode: 37383,
    Flash: 37385,
    FocalLength: 37386,
    SubSecTime: 37520,
    SubSecTimeOriginal: 37521,
    SubSecTimeDigitized: 37522,
    ColorSpace: 40961,
    PixelXDimension: 40962,
    PixelYDimension: 40963,
    FocalPlaneXResolution: 41486,
    FocalPlaneYResolution: 41487,
    FocalPlaneResolutionUnit: 41488,
    CustomRendered: 41985,
    ExposureMode: 41986,
    WhiteBalance: 41987,
    SceneCaptureType: 41990,
    LensModel: 42036
};

var GPSIFD = {
    GPSVersionID: 0,
    GPSLatitudeRef: 1,
    GPSLatitude: 2,
    GPSLongitudeRef: 3,
    GPSLongitude: 4,
    GPSAltitudeRef: 5,
    GPSAltitude: 6,
    GPSTimeStamp: 7,
    GPSMapDatum: 18,
    GPSDateStamp: 29
};

// Tag type definitions
var TYPES = {
    Byte: 1,
    Ascii: 2,
    Short: 3,
    Long: 4,
    Rational: 5,
    Undefined: 7,
    SLong: 9,
    SRational: 10
};

// Tag type info: {ifd_tag: [name, type, count]}
var TAGS = {
    "0th": {},
    "Exif": {},
    "GPS": {},
    "1st": {}
};

// 0th IFD tags
TAGS["0th"][270] = ["ImageDescription", TYPES.Ascii];
TAGS["0th"][271] = ["Make", TYPES.Ascii];
TAGS["0th"][272] = ["Model", TYPES.Ascii];
TAGS["0th"][274] = ["Orientation", TYPES.Short];
TAGS["0th"][282] = ["XResolution", TYPES.Rational];
TAGS["0th"][283] = ["YResolution", TYPES.Rational];
TAGS["0th"][296] = ["ResolutionUnit", TYPES.Short];
TAGS["0th"][305] = ["Software", TYPES.Ascii];
TAGS["0th"][306] = ["DateTime", TYPES.Ascii];
TAGS["0th"][315] = ["Artist", TYPES.Ascii];
TAGS["0th"][33432] = ["Copyright", TYPES.Ascii];
TAGS["0th"][34665] = ["ExifIFDPointer", TYPES.Long];
TAGS["0th"][34853] = ["GPSInfoIFDPointer", TYPES.Long];

// Exif IFD tags
TAGS["Exif"][33434] = ["ExposureTime", TYPES.Rational];
TAGS["Exif"][33437] = ["FNumber", TYPES.Rational];
TAGS["Exif"][34850] = ["ExposureProgram", TYPES.Short];
TAGS["Exif"][34855] = ["ISOSpeedRatings", TYPES.Short];
TAGS["Exif"][36864] = ["ExifVersion", TYPES.Undefined];
TAGS["Exif"][36867] = ["DateTimeOriginal", TYPES.Ascii];
TAGS["Exif"][36868] = ["DateTimeDigitized", TYPES.Ascii];
TAGS["Exif"][37121] = ["ComponentsConfiguration", TYPES.Undefined];
TAGS["Exif"][37377] = ["ShutterSpeedValue", TYPES.SRational];
TAGS["Exif"][37378] = ["ApertureValue", TYPES.Rational];
TAGS["Exif"][37379] = ["BrightnessValue", TYPES.SRational];
TAGS["Exif"][37380] = ["ExposureBiasValue", TYPES.SRational];
TAGS["Exif"][37383] = ["MeteringMode", TYPES.Short];
TAGS["Exif"][37385] = ["Flash", TYPES.Short];
TAGS["Exif"][37386] = ["FocalLength", TYPES.Rational];
TAGS["Exif"][40961] = ["ColorSpace", TYPES.Short];
TAGS["Exif"][40962] = ["PixelXDimension", TYPES.Long];
TAGS["Exif"][40963] = ["PixelYDimension", TYPES.Long];

// GPS IFD tags
TAGS["GPS"][0] = ["GPSVersionID", TYPES.Byte];
TAGS["GPS"][1] = ["GPSLatitudeRef", TYPES.Ascii];
TAGS["GPS"][2] = ["GPSLatitude", TYPES.Rational];
TAGS["GPS"][3] = ["GPSLongitudeRef", TYPES.Ascii];
TAGS["GPS"][4] = ["GPSLongitude", TYPES.Rational];
TAGS["GPS"][5] = ["GPSAltitudeRef", TYPES.Byte];
TAGS["GPS"][6] = ["GPSAltitude", TYPES.Rational];
TAGS["GPS"][7] = ["GPSTimeStamp", TYPES.Rational];
TAGS["GPS"][18] = ["GPSMapDatum", TYPES.Ascii];
TAGS["GPS"][29] = ["GPSDateStamp", TYPES.Ascii];

// Helper functions for binary data manipulation
function pack(mark, array) {
    var result = "";
    if (mark === ">H") {
        result = String.fromCharCode((array >> 8) & 0xff, array & 0xff);
    } else if (mark === ">I") {
        result = String.fromCharCode(
            (array >> 24) & 0xff,
            (array >> 16) & 0xff,
            (array >> 8) & 0xff,
            array & 0xff
        );
    } else if (mark === ">HH") {
        for (var i = 0; i < array.length; i++) {
            result += String.fromCharCode((array[i] >> 8) & 0xff, array[i] & 0xff);
        }
    }
    return result;
}

function unpack(mark, str) {
    if (mark === ">H") {
        return (str.charCodeAt(0) << 8) + str.charCodeAt(1);
    } else if (mark === ">I") {
        return (str.charCodeAt(0) << 24) + (str.charCodeAt(1) << 16) +
               (str.charCodeAt(2) << 8) + str.charCodeAt(3);
    }
    return 0;
}

function splitIntoSegments(data) {
    if (data.slice(0, 2) !== "\xff\xd8") {
        throw new Error("Not a valid JPEG");
    }
    var segments = ["\xff\xd8"];
    var pos = 2;
    while (pos < data.length) {
        if (data.charCodeAt(pos) === 0xff) {
            var marker = data.charCodeAt(pos + 1);
            if (marker === 0xda) {
                // Start of scan - rest is image data
                segments.push(data.slice(pos));
                break;
            }
            var length = (data.charCodeAt(pos + 2) << 8) + data.charCodeAt(pos + 3);
            segments.push(data.slice(pos, pos + length + 2));
            pos += length + 2;
        } else {
            break;
        }
    }
    return segments;
}

function getExifSegment(segments) {
    for (var i = 0; i < segments.length; i++) {
        if (segments[i].slice(0, 2) === "\xff\xe1" &&
            segments[i].slice(4, 10) === "Exif\x00\x00") {
            return segments[i];
        }
    }
    return null;
}

function dataURLtobin(dataURL) {
    var base64 = dataURL.split(",")[1];
    var binary = atob(base64);
    return binary;
}

function binToDataURL(bin, format) {
    var base64 = btoa(bin);
    return "data:image/" + (format || "jpeg") + ";base64," + base64;
}

function readShort(data, offset, bigEndian) {
    if (bigEndian) {
        return (data.charCodeAt(offset) << 8) + data.charCodeAt(offset + 1);
    }
    return data.charCodeAt(offset) + (data.charCodeAt(offset + 1) << 8);
}

function readLong(data, offset, bigEndian) {
    if (bigEndian) {
        return (data.charCodeAt(offset) << 24) + (data.charCodeAt(offset + 1) << 16) +
               (data.charCodeAt(offset + 2) << 8) + data.charCodeAt(offset + 3);
    }
    return data.charCodeAt(offset) + (data.charCodeAt(offset + 1) << 8) +
           (data.charCodeAt(offset + 2) << 16) + (data.charCodeAt(offset + 3) << 24);
}

function readRational(data, offset, bigEndian) {
    var num = readLong(data, offset, bigEndian);
    var den = readLong(data, offset + 4, bigEndian);
    return [num, den];
}

function parseIFD(data, offset, bigEndian, ifdName) {
    var result = {};
    var count = readShort(data, offset, bigEndian);
    offset += 2;

    for (var i = 0; i < count; i++) {
        var entryOffset = offset + i * 12;
        var tag = readShort(data, entryOffset, bigEndian);
        var type = readShort(data, entryOffset + 2, bigEndian);
        var numValues = readLong(data, entryOffset + 4, bigEndian);
        var valueOffset = entryOffset + 8;

        var totalSize = 0;
        switch (type) {
            case TYPES.Byte: case TYPES.Undefined: totalSize = numValues; break;
            case TYPES.Ascii: totalSize = numValues; break;
            case TYPES.Short: totalSize = numValues * 2; break;
            case TYPES.Long: case TYPES.SLong: totalSize = numValues * 4; break;
            case TYPES.Rational: case TYPES.SRational: totalSize = numValues * 8; break;
        }

        if (totalSize > 4) {
            valueOffset = readLong(data, entryOffset + 8, bigEndian);
        }

        var value;
        switch (type) {
            case TYPES.Byte:
                if (numValues === 1) {
                    value = data.charCodeAt(valueOffset);
                } else {
                    value = [];
                    for (var b = 0; b < numValues; b++) {
                        value.push(data.charCodeAt(valueOffset + b));
                    }
                }
                break;
            case TYPES.Ascii:
                value = data.slice(valueOffset, valueOffset + numValues - 1);
                break;
            case TYPES.Short:
                if (numValues === 1) {
                    value = readShort(data, valueOffset, bigEndian);
                } else {
                    value = [];
                    for (var s = 0; s < numValues; s++) {
                        value.push(readShort(data, valueOffset + s * 2, bigEndian));
                    }
                }
                break;
            case TYPES.Long:
                if (numValues === 1) {
                    value = readLong(data, valueOffset, bigEndian);
                } else {
                    value = [];
                    for (var l = 0; l < numValues; l++) {
                        value.push(readLong(data, valueOffset + l * 4, bigEndian));
                    }
                }
                break;
            case TYPES.Rational:
                if (numValues === 1) {
                    value = readRational(data, valueOffset, bigEndian);
                } else {
                    value = [];
                    for (var r = 0; r < numValues; r++) {
                        value.push(readRational(data, valueOffset + r * 8, bigEndian));
                    }
                }
                break;
            case TYPES.SRational:
                if (numValues === 1) {
                    value = readRational(data, valueOffset, bigEndian);
                } else {
                    value = [];
                    for (var sr = 0; sr < numValues; sr++) {
                        value.push(readRational(data, valueOffset + sr * 8, bigEndian));
                    }
                }
                break;
            case TYPES.Undefined:
                value = data.slice(valueOffset, valueOffset + numValues);
                break;
            default:
                value = data.slice(valueOffset, valueOffset + totalSize);
        }
        result[tag] = value;
    }

    // Next IFD offset
    var nextOffset = readLong(data, offset + count * 12, bigEndian);
    return { data: result, next: nextOffset };
}

function load(dataURL) {
    var bin;
    if (dataURL.slice(0, 2) === "\xff\xd8") {
        bin = dataURL;
    } else {
        bin = dataURLtobin(dataURL);
    }

    var result = {"0th": {}, "Exif": {}, "GPS": {}, "1st": {}, "thumbnail": null};

    var segments = splitIntoSegments(bin);
    var exifSegment = getExifSegment(segments);

    if (!exifSegment) {
        return result;
    }

    // Skip APP1 marker (2 bytes) + length (2 bytes) + "Exif\0\0" (6 bytes) = 10 bytes
    var tiffData = exifSegment.slice(10);
    var endian = tiffData.slice(0, 2);
    var bigEndian = (endian === "MM");

    // Read offset to 0th IFD
    var ifdOffset = readLong(tiffData, 4, bigEndian);

    // Parse 0th IFD
    var ifd0 = parseIFD(tiffData, ifdOffset, bigEndian, "0th");
    result["0th"] = ifd0.data;

    // Parse Exif IFD if pointer exists
    if (result["0th"][34665]) {
        var exifOffset = result["0th"][34665];
        var exifIfd = parseIFD(tiffData, exifOffset, bigEndian, "Exif");
        result["Exif"] = exifIfd.data;
    }

    // Parse GPS IFD if pointer exists
    if (result["0th"][34853]) {
        var gpsOffset = result["0th"][34853];
        var gpsIfd = parseIFD(tiffData, gpsOffset, bigEndian, "GPS");
        result["GPS"] = gpsIfd.data;
    }

    // Parse 1st IFD if exists
    if (ifd0.next > 0) {
        var ifd1 = parseIFD(tiffData, ifd0.next, bigEndian, "1st");
        result["1st"] = ifd1.data;
    }

    return result;
}

function writeShortBE(value) {
    return String.fromCharCode((value >> 8) & 0xff, value & 0xff);
}

function writeLongBE(value) {
    return String.fromCharCode(
        (value >> 24) & 0xff,
        (value >> 16) & 0xff,
        (value >> 8) & 0xff,
        value & 0xff
    );
}

function dumpIFD(ifdObj, tagDefs, ifdName) {
    var entries = [];
    var values = "";
    var tags = Object.keys(ifdObj);
    var entryCount = tags.length;

    // Reserve space for header (2 bytes count) + entries (12 bytes each) + next pointer (4 bytes)
    var headerSize = 2 + entryCount * 12 + 4;
    var valueOffset = headerSize;

    for (var i = 0; i < tags.length; i++) {
        var tag = parseInt(tags[i]);
        var value = ifdObj[tag];
        var tagInfo = tagDefs[tag];
        if (!tagInfo) continue;

        var type = tagInfo[1];
        var entry = writeShortBE(tag) + writeShortBE(type);

        switch (type) {
            case TYPES.Ascii:
                var strVal = value + "\x00";
                var count = strVal.length;
                entry += writeLongBE(count);
                if (count <= 4) {
                    entry += strVal;
                    while (entry.length < 12) entry += "\x00";
                } else {
                    entry += writeLongBE(valueOffset + values.length);
                    values += strVal;
                    if (strVal.length % 2 !== 0) values += "\x00";
                }
                break;
            case TYPES.Short:
                entry += writeLongBE(1);
                entry += writeShortBE(value) + "\x00\x00";
                break;
            case TYPES.Long:
                entry += writeLongBE(1);
                entry += writeLongBE(value);
                break;
            case TYPES.Rational:
                if (Array.isArray(value) && Array.isArray(value[0])) {
                    // Array of rationals
                    var numRat = value.length;
                    entry += writeLongBE(numRat);
                    entry += writeLongBE(valueOffset + values.length);
                    for (var ri = 0; ri < numRat; ri++) {
                        values += writeLongBE(value[ri][0]) + writeLongBE(value[ri][1]);
                    }
                } else if (Array.isArray(value)) {
                    // Single rational [num, den]
                    entry += writeLongBE(1);
                    entry += writeLongBE(valueOffset + values.length);
                    values += writeLongBE(value[0]) + writeLongBE(value[1]);
                }
                break;
            case TYPES.Byte:
                if (Array.isArray(value)) {
                    entry += writeLongBE(value.length);
                    if (value.length <= 4) {
                        for (var bi = 0; bi < value.length; bi++) {
                            entry += String.fromCharCode(value[bi]);
                        }
                        while (entry.length < 12) entry += "\x00";
                    } else {
                        entry += writeLongBE(valueOffset + values.length);
                        for (var bi2 = 0; bi2 < value.length; bi2++) {
                            values += String.fromCharCode(value[bi2]);
                        }
                    }
                } else {
                    entry += writeLongBE(1);
                    entry += String.fromCharCode(value) + "\x00\x00\x00";
                }
                break;
            case TYPES.Undefined:
                var undef = value;
                entry += writeLongBE(undef.length);
                if (undef.length <= 4) {
                    entry += undef;
                    while (entry.length < 12) entry += "\x00";
                } else {
                    entry += writeLongBE(valueOffset + values.length);
                    values += undef;
                    if (undef.length % 2 !== 0) values += "\x00";
                }
                break;
            default:
                entry += writeLongBE(1);
                entry += writeLongBE(value);
        }
        entries.push(entry);
    }

    var ifdBin = writeShortBE(entries.length);
    for (var e = 0; e < entries.length; e++) {
        ifdBin += entries[e];
    }
    ifdBin += writeLongBE(0); // next IFD pointer
    ifdBin += values;

    return ifdBin;
}

function dump(exifObj) {
    // Build TIFF structure
    var header = "MM" + writeShortBE(42); // Big endian + TIFF magic

    var zerothIFD = exifObj["0th"] || {};
    var exifIFDdata = exifObj["Exif"] || {};
    var gpsIFDdata = exifObj["GPS"] || {};

    // Check if we need Exif or GPS sub-IFDs
    var hasExif = Object.keys(exifIFDdata).length > 0;
    var hasGPS = Object.keys(gpsIFDdata).length > 0;

    // First, build sub-IFDs to know their sizes
    var exifIFDBin = hasExif ? dumpIFD(exifIFDdata, TAGS["Exif"], "Exif") : "";
    var gpsIFDBin = hasGPS ? dumpIFD(gpsIFDdata, TAGS["GPS"], "GPS") : "";

    // Add pointers to 0th IFD
    var zerothCopy = {};
    for (var k in zerothIFD) {
        if (zerothIFD.hasOwnProperty(k)) {
            zerothCopy[k] = zerothIFD[k];
        }
    }

    // Build 0th IFD first to get its size, then adjust offsets
    // Offset layout: header(8) + 0th IFD offset(4) = 8, 0th IFD starts at offset 8
    var ifdOffset = 8;

    // Temporarily build 0th IFD to know its size
    if (hasExif) zerothCopy[34665] = 0; // placeholder
    if (hasGPS) zerothCopy[34853] = 0; // placeholder

    var zerothBin = dumpIFD(zerothCopy, TAGS["0th"], "0th");
    var zerothSize = zerothBin.length;

    // Calculate actual offsets for sub-IFDs
    var exifIFDOffset = ifdOffset + zerothSize;
    var gpsIFDOffset = exifIFDOffset + exifIFDBin.length;

    // Rebuild with correct offsets
    if (hasExif) zerothCopy[34665] = exifIFDOffset;
    if (hasGPS) zerothCopy[34853] = gpsIFDOffset;

    zerothBin = dumpIFD(zerothCopy, TAGS["0th"], "0th");

    // Reassemble - make sure 0th IFD size is consistent
    if (zerothBin.length !== zerothSize) {
        zerothSize = zerothBin.length;
        exifIFDOffset = ifdOffset + zerothSize;
        gpsIFDOffset = exifIFDOffset + exifIFDBin.length;
        if (hasExif) zerothCopy[34665] = exifIFDOffset;
        if (hasGPS) zerothCopy[34853] = gpsIFDOffset;
        zerothBin = dumpIFD(zerothCopy, TAGS["0th"], "0th");
    }

    var tiffData = header + writeLongBE(ifdOffset) + zerothBin + exifIFDBin + gpsIFDBin;

    // Wrap in APP1 segment
    var exifStr = "Exif\x00\x00" + tiffData;
    var app1Length = exifStr.length + 2;
    var app1 = "\xff\xe1" + writeShortBE(app1Length) + exifStr;

    return app1;
}

function insert(exifBinary, dataURL) {
    var bin;
    var isDataURL = (typeof dataURL === "string" && dataURL.indexOf("data:") === 0);

    if (isDataURL) {
        bin = dataURLtobin(dataURL);
    } else {
        bin = dataURL;
    }

    // Remove existing EXIF
    var segments = splitIntoSegments(bin);
    var newSegments = [segments[0]]; // SOI marker

    // Add new EXIF
    newSegments.push(exifBinary);

    // Add remaining segments (skip old APP1/EXIF)
    for (var i = 1; i < segments.length; i++) {
        if (segments[i].slice(0, 2) === "\xff\xe1" &&
            segments[i].slice(4, 10) === "Exif\x00\x00") {
            continue;
        }
        newSegments.push(segments[i]);
    }

    var newBin = newSegments.join("");

    if (isDataURL) {
        return binToDataURL(newBin, "jpeg");
    }
    return newBin;
}

function remove(dataURL) {
    var bin;
    var isDataURL = (typeof dataURL === "string" && dataURL.indexOf("data:") === 0);

    if (isDataURL) {
        bin = dataURLtobin(dataURL);
    } else {
        bin = dataURL;
    }

    var segments = splitIntoSegments(bin);
    var newSegments = [];

    for (var i = 0; i < segments.length; i++) {
        if (segments[i].slice(0, 2) === "\xff\xe1" &&
            segments[i].slice(4, 10) === "Exif\x00\x00") {
            continue;
        }
        newSegments.push(segments[i]);
    }

    var newBin = newSegments.join("");

    if (isDataURL) {
        return binToDataURL(newBin, "jpeg");
    }
    return newBin;
}

// Export
var piexif = {
    load: load,
    dump: dump,
    insert: insert,
    remove: remove,
    ImageIFD: ImageIFD,
    ExifIFD: ExifIFD,
    GPSIFD: GPSIFD,
    TAGS: TAGS,
    TYPES: TYPES
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = piexif;
} else if (typeof window !== "undefined") {
    window.piexif = piexif;
}
if (typeof globalThis !== "undefined") {
    globalThis.piexif = piexif;
}

})();
