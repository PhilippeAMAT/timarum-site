/*
 * Page relais des liens de partage Timarum (plan 11, correction 2) :
 *   https://philippeamat.github.io/timarum-site/i/#TIM2.…
 * Tout le contenu est après le « # » : le navigateur ne l'envoie jamais au serveur. La page le lit ici, vérifie
 * qu'il est entier (CRC32), affiche son titre et propose d'ouvrir Timarum. Aucun suivi, aucune ressource externe.
 * Format du code : voir webapp/src/share/code.ts.
 */
(function () {
  'use strict';
  var PACKAGE = 'com.atoramstudio.timarum';
  var PLAY = 'https://play.google.com/store/apps/details?id=' + PACKAGE;

  var TEXT = {
    fr: {
      head: 'Partage reçu', what: 'Ouvre-le dans Timarum, l’application pour apprendre le piano : il s’ajoutera à ta bibliothèque.',
      open: 'Ouvrir dans Timarum', android: 'Sans Timarum, ce bouton ouvre Google Play. Après l’installation, rouvre ce lien.',
      desktop: 'Si Timarum est installé sur cet appareil.', copy: 'Copier le code', copyHelp: 'Puis, dans Timarum : Importer › Coller un code.',
      copied: 'Code copié.', copyFail: 'Copie impossible : le code est dans l’adresse de cette page, après le « # ».',
      error: 'Demande à la personne qui te l’a envoyé de te le renvoyer en entier.',
      aboutH: 'Timarum, c’est quoi ?', about: 'Une application pour apprendre le piano en jouant, avec ton piano numérique ou le clavier de l’écran. Elle fonctionne entièrement hors ligne.',
      install: 'Installer Timarum (Google Play)', private: 'Ce que contient ce lien n’est jamais envoyé à un serveur : il est lu ici, dans ton navigateur.',
      privacy: 'Confidentialité', other: 'English', missing: 'Ce lien est incomplet : il ne contient pas de code Timarum.',
      damaged: 'Ce lien est incomplet ou abîmé.', newer: 'Ce partage vient d’une version plus récente de Timarum : mets l’application à jour.',
      untitled: 'Sans titre',
      kinds: { ex: 'Exercice', routine: 'Routine', program: 'Programme', recording: 'Enregistrement', song: 'Morceau' },
    },
    en: {
      head: 'Shared with you', what: 'Open it in Timarum, the app to learn the piano: it will be added to your library.',
      open: 'Open in Timarum', android: 'Without Timarum, this button opens Google Play. After installing, open this link again.',
      desktop: 'If Timarum is installed on this device.', copy: 'Copy the code', copyHelp: 'Then, in Timarum: Import › Paste a code.',
      copied: 'Code copied.', copyFail: 'Copy failed: the code is in this page’s address, after the “#”.',
      error: 'Ask the person who sent it to send it again in full.',
      aboutH: 'What is Timarum?', about: 'An app to learn the piano by playing, with your digital piano or the on-screen keyboard. It works fully offline.',
      install: 'Install Timarum (Google Play)', private: 'What this link contains is never sent to a server: it is read here, in your browser.',
      privacy: 'Privacy', other: 'Français', missing: 'This link is incomplete: it holds no Timarum code.',
      damaged: 'This link is incomplete or damaged.', newer: 'This was shared from a newer version of Timarum: update the app.',
      untitled: 'Untitled',
      kinds: { ex: 'Exercise', routine: 'Routine', program: 'Program', recording: 'Recording', song: 'Song' },
    },
  };

  var $ = function (id) { return document.getElementById(id); };
  var lang = /^fr\b/i.test(navigator.language || 'fr') ? 'fr' : 'en';
  var code = null;
  var info = null; // { kind, title } ou { error }

  function findCode(text) {
    var flat = text.replace(/\s+/g, '');
    var m = flat.match(/TIM2P\.\d+\.\d+\.[A-Za-z0-9]+\.[A-Za-z0-9_-]+/) || flat.match(/TIM(?:2|1J?)\.[A-Za-z0-9_-]+/);
    return m ? m[0] : null;
  }

  function fromBase64Url(s) {
    var b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  var table = null;
  function crc32(bytes) {
    if (!table) {
      table = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c >>> 0;
      }
    }
    var x = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) x = table[(x ^ bytes[i]) & 0xff] ^ (x >>> 8);
    return (x ^ 0xffffffff) >>> 0;
  }

  function inflate(bytes) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('no-stream'));
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }

  /** Type et titre du contenu (lu dans la page) ; une erreur si le code est abîmé. */
  function read(c) {
    var head = c.slice(0, c.indexOf('.'));
    if (head === 'TIM2P' || c.length > 200000) return Promise.reject(new Error('damaged'));
    var bytes;
    try { bytes = fromBase64Url(c.slice(c.indexOf('.') + 1)); } catch (e) { return Promise.reject(new Error('damaged')); }
    var body;
    if (head === 'TIM2') {
      if (bytes.length < 6) return Promise.reject(new Error('damaged'));
      var end = bytes.length - 4;
      var stored = ((bytes[end] << 24) | (bytes[end + 1] << 16) | (bytes[end + 2] << 8) | bytes[end + 3]) >>> 0;
      if (stored !== crc32(bytes.subarray(0, end))) return Promise.reject(new Error('damaged'));
      body = bytes[0] & 1 ? inflate(bytes.subarray(1, end)) : Promise.resolve(bytes.slice(1, end));
    } else body = head === 'TIM1' ? inflate(bytes) : Promise.resolve(bytes);
    return body.then(function (json) {
      var raw = JSON.parse(new TextDecoder().decode(json));
      if (head !== 'TIM2') return { kind: 'ex', title: raw && raw.title };
      var d = raw && raw.d ? raw.d : {};
      var title = raw.k === 'routine' ? d.r && d.r.title : raw.k === 'program' ? d.p && d.p.title : raw.k === 'recording' ? d.t : d.title;
      return { kind: raw.k, title: title };
    }, function (e) {
      // Navigateur sans décompression : le contenu est entier (CRC juste), on ne connaît pas son titre.
      if (e && e.message === 'no-stream') return { kind: null, title: null };
      throw e;
    });
  }

  function setText(id, text) { var el = $(id); if (el) el.textContent = text; }

  function render() {
    var t = TEXT[lang];
    document.documentElement.lang = lang;
    setText('t-head', t.head); setText('t-what', t.what); setText('open-android', t.open); setText('open-desktop', t.open);
    setText('t-android', t.android); setText('t-desktop', t.desktop); setText('copy', t.copy); setText('t-copy', t.copyHelp);
    setText('t-error', t.error); setText('t-about-h', t.aboutH); setText('t-about', t.about); setText('install', t.install);
    setText('t-private', t.private); setText('t-privacy', t.privacy);
    var sw = $('lang-switch');
    sw.textContent = t.other;
    sw.setAttribute('data-to', lang === 'fr' ? 'en' : 'fr');
    $('copied').textContent = '';
    if (!info) return;
    if (info.error) {
      $('found').hidden = true;
      $('error').hidden = false;
      setText('error-text', t[info.error]);
      return;
    }
    $('error').hidden = true;
    $('found').hidden = false;
    var known = info.kind && t.kinds[info.kind];
    setText('kind', known || (info.kind ? '' : 'Timarum'));
    setText('title', info.kind && !known ? t.newer : typeof info.title === 'string' && info.title.trim() ? '« ' + info.title.trim().slice(0, 80) + ' »' : t.untitled);
  }

  /** Lit le code de l'adresse (au chargement, et si l'adresse change). */
  function load() {
    info = null;
    $('android').hidden = true;
    $('desktop').hidden = true;
    var hash = location.hash.slice(1);
    try { hash = decodeURIComponent(hash); } catch (e) { /* tel quel */ }
    code = findCode(hash);
    var android = /Android/i.test(navigator.userAgent);
    if (code) {
      $('open-android').href = 'intent://importer/' + code + '#Intent;scheme=timarum;package=' + PACKAGE +
        ';S.browser_fallback_url=' + encodeURIComponent(PLAY) + ';end';
      $('open-desktop').href = 'timarum://importer/' + code;
      $('android').hidden = !android;
      // iPhone, iPad : pas de Timarum (pour l'instant) ; ordinateur : l'application de bureau, si elle est installée.
      $('desktop').hidden = android || /iPhone|iPad|iPod/i.test(navigator.userAgent);
    }
    if (!code) {
      info = { error: 'missing' };
      render();
      return;
    }
    render();
    var asked = code;
    read(code).then(function (r) { if (asked === code) { info = r; render(); } },
      function () { if (asked === code) { info = { error: 'damaged' }; render(); } });
  }

  function bind() {
    $('lang-switch').addEventListener('click', function (e) {
      e.preventDefault();
      lang = this.getAttribute('data-to') === 'en' ? 'en' : 'fr';
      render();
    });
    $('copy').addEventListener('click', function () {
      var t = TEXT[lang];
      var done = function () { $('copied').textContent = t.copied; };
      var fail = function () { $('copied').textContent = t.copyFail; };
      if (navigator.clipboard && code) navigator.clipboard.writeText(code).then(done, fail);
      else fail();
    });
    window.addEventListener('hashchange', load);
  }

  bind();
  load();
})();
