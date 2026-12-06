// ==UserScript==
// @name         IIT Lite
// @namespace    illy-general-phone
// @version      1.0.22
// @description  IIT Lite (ISP Illy Tools): the fast, lightweight toolkit for Illyriad on your phone. A dark-themed UI with eight themes, Trade Send from your cities and the Trade Hubs, Prestige Send, City Grid, Map Tools (radius boundaries, square notes and distance checks), Pin Spells and the Marauder Calculator, all behind one clean menu. Credit to Bazoon for the original Pin Spells and Town Dropdown ideas (standalone versions at https://bazoon.town/r/userscripts/). It works with whichever account you log in to. Install only this one.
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
