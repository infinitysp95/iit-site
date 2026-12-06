// ==UserScript==
// @name         IIT Public
// @namespace    illy-general
// @version      1.1.18
// @description  IIT (ISP Illy Tools) Public Bundle for Illyriad: Illy menu, CitySend (save and send city trades), HubSend (Trade Hub trades), PrestigeSend (send resources in a chosen split), CityGrid, MapNotes (World Map circles and notes), CheckDistance, Dashboard (the floating Empire Dashboard) and UI (black and gold page theme). No city lists or account names are included: the scripts read the cities of whichever account is logged in. Install only this one.
// @match        https://elgea.illyriad.co.uk/*
// @exclude      https://elgea.illyriad.co.uk/Account/*
// @grant        none
// @updateURL    https://infinitysp.net/iit/IIT_Public.user.js
// @downloadURL  https://infinitysp.net/iit/IIT_Public.user.js
// @run-at       document-start
// ==/UserScript==
(function () {
  // The code is loaded from the site; the address changes every 5 minutes, so a change reaches the testers within 5 minutes and the page is not fetched again on every load.
  var s = document.createElement('script');
  s.src = 'https://infinitysp.net/iit/IIT_Public.js?ts=' + Math.floor(Date.now() / 300000);
  s.type = 'text/javascript';
  (document.head || document.documentElement).appendChild(s);
})();
