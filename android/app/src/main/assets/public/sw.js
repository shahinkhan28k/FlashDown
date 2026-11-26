/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "023607a2f88ca19292178028725fad6f"
  }, {
    "url": "pwa-512x512.png",
    "revision": "8fb2750d49b9066593f405b98a0631c9"
  }, {
    "url": "pwa-192x192.png",
    "revision": "d21c68a670aeed09cda22540a82100f3"
  }, {
    "url": "index.html",
    "revision": "15e41479c3350292b972cf5917ebf2ba"
  }, {
    "url": "icon.svg",
    "revision": "e5bd9c1d15fe9e4aaa933e36d87b9339"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "9465139e5bd5445f4bea47125ec3c0dd"
  }, {
    "url": "src/assets/images/sample_media_city_1795711099141.jpg",
    "revision": "6ac956ab29ded7850122e2e7e07ceae2"
  }, {
    "url": "src/assets/images/sample_audio_cover_1795711098671.jpg",
    "revision": "325b35454978b741ea7fed694fd322ea"
  }, {
    "url": "src/assets/images/flashdown_app_icon_1795711096484.jpg",
    "revision": "4c5a3759c03fe8dc4731989a1c4392eb"
  }, {
    "url": "assets/vendor-CnqGLjxa.js",
    "revision": null
  }, {
    "url": "assets/rotate-ccw-BUwWOqoz.js",
    "revision": null
  }, {
    "url": "assets/rolldown-runtime-Dl_DZoUm.js",
    "revision": null
  }, {
    "url": "assets/index-D5t2sZow.css",
    "revision": null
  }, {
    "url": "assets/index-CX7ndOUz.js",
    "revision": null
  }, {
    "url": "assets/firebase-wW9S7adx.js",
    "revision": null
  }, {
    "url": "assets/createLucideIcon-1vV06o92.js",
    "revision": null
  }, {
    "url": "assets/ShareTargetPage-Bp7oqVbp.js",
    "revision": null
  }, {
    "url": "assets/SettingsPage-DZvmZqVW.js",
    "revision": null
  }, {
    "url": "assets/PlayPage-fDXP9C6a.js",
    "revision": null
  }, {
    "url": "assets/AdminPage-0Pshi3Rr.js",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-11-26-23-35-22-16_40deb401b9ffe8e1df2f1cc5ba480b12_4bef7f87.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-11-26-22-26-14-42_13ea93d63bbf22dfbe99e58b6ec2629b_9b5d4a9c.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-11-26-22-26-09-11_13ea93d63bbf22dfbe99e58b6ec2629b_59514ca7.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-11-26-22-25-56-51_13ea93d63bbf22dfbe99e58b6ec2629b_499480bf.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-11-26-22-25-41-40_13ea93d63bbf22dfbe99e58b6ec2629b_d27e7cd5.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/Screenshot_2026-11-26-22-25-36-66_13ea93d63bbf22dfbe99e58b6ec2629b_a606c094.jpg",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "9465139e5bd5445f4bea47125ec3c0dd"
  }, {
    "url": "icon.svg",
    "revision": "e5bd9c1d15fe9e4aaa933e36d87b9339"
  }, {
    "url": "pwa-192x192.png",
    "revision": "d21c68a670aeed09cda22540a82100f3"
  }, {
    "url": "pwa-512x512.png",
    "revision": "8fb2750d49b9066593f405b98a0631c9"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "023607a2f88ca19292178028725fad6f"
  }, {
    "url": "manifest.webmanifest",
    "revision": "13ac9a8c74ef71a241eef5fe31d0885a"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
