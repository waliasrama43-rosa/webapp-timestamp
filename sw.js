/**
 * Service Worker for Timestamp Watermark App
 * Cache-first strategy with network fallback
 */

var CACHE_NAME = "tsw-cache-v1";

var CACHE_FILES = [
    "./",
    "./index.html",
    "./css/style.css",
    "./js/app.js",
    "./js/canvas.js",
    "./js/exif.js",
    "./js/template.js",
    "./js/utils.js",
    "./lib/piexifjs.js",
    "./manifest.json",
    "./icons/icon-192.png",
    "./icons/icon-512.png"
];

// Install event: cache all app files
self.addEventListener("install", function(event) {
    event.waitUntil(
        caches.open(CACHE_NAME).then(function(cache) {
            return cache.addAll(CACHE_FILES);
        }).then(function() {
            return self.skipWaiting();
        })
    );
});

// Activate event: clean old caches
self.addEventListener("activate", function(event) {
    event.waitUntil(
        caches.keys().then(function(keyList) {
            return Promise.all(
                keyList.map(function(key) {
                    if (key !== CACHE_NAME) {
                        return caches.delete(key);
                    }
                })
            );
        }).then(function() {
            return self.clients.claim();
        })
    );
});

// Fetch event: cache-first, fallback to network
self.addEventListener("fetch", function(event) {
    event.respondWith(
        caches.match(event.request).then(function(response) {
            if (response) {
                return response;
            }
            return fetch(event.request).then(function(networkResponse) {
                // Cache successful GET requests for same-origin only
                if (networkResponse && networkResponse.status === 200 &&
                    event.request.method === "GET" &&
                    new URL(event.request.url).origin === self.location.origin) {
                    var responseClone = networkResponse.clone();
                    caches.open(CACHE_NAME).then(function(cache) {
                        cache.put(event.request, responseClone);
                    });
                }
                return networkResponse;
            }).catch(function() {
                // Offline fallback for navigation
                if (event.request.mode === "navigate") {
                    return caches.match("./index.html");
                }
                return new Response("Offline", { status: 503 });
            });
        })
    );
});
