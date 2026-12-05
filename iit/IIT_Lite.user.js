// ==UserScript==
// @name         IIT Lite
// @namespace    illy-general-phone
// @version      1.0.18
// @description  IIT Lite (ISP Illy Tools), the phone bundle for Illyriad (menu at the lower left, floating chat): Illy menu, CitySend (save and send city trades), HubSend (Trade Hub trades), PrestigeSend (send resources in a chosen split), CityGrid, MapNotes, CheckDistance and UI (black and gray page theme). No city lists or account names are included: the scripts read the cities of whichever account is logged in. Install only this one.
// @match        https://elgea.illyriad.co.uk/*
// @exclude      https://elgea.illyriad.co.uk/Account/*
// @grant        none
// @updateURL    https://infinitysp.net/iit/IIT_Lite.user.js
// @downloadURL  https://infinitysp.net/iit/IIT_Lite.user.js
// @run-at       document-start
// ==/UserScript==
(function () {
  // The code is loaded from the site; the address changes every 5 minutes, so a change reaches the testers within 5 minutes and the page is not fetched again on every load.
  var s = document.createElement('script');
  s.src = 'https://infinitysp.net/iit/IIT_Lite.js?ts=' + Math.floor(Date.now() / 300000);
  s.type = 'text/javascript';
  (document.head || document.documentElement).appendChild(s);
})();
