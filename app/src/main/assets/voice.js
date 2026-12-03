/* Msoft-domotica-house · Spanish intent parser for "Cassandra, …" commands (offline, no deps).
   parse(text) -> {ok, wake, act, value, label, say} | {ok:false, say} */
(function (root) {
  'use strict';
  var WAKE = /^(oye |hola |ok )?(cassandra|casandra|kassandra|kasandra|cassandre)\b[ ,.:]*/;

  function norm(t) {
    return String(t || '').toLowerCase()
      .replace(/[áàä]/g, 'a').replace(/[éèë]/g, 'e').replace(/[íìï]/g, 'i')
      .replace(/[óòö]/g, 'o').replace(/[úùü]/g, 'u').replace(/ñ/g, 'n')
      .replace(/[¿?¡!.,;:"“”]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function has(t, re) { return re.test(t); }
  var NUMS = { diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22,
    veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, dieciseis: 16 };
  function num(t) {
    var m = t.match(/\b(\d{2})(?:[.,]\d)?\b/);
    if (m) return parseInt(m[1], 10);
    for (var k in NUMS) if (new RegExp('\\b' + k + '\\b').test(t)) return NUMS[k];
    return null;
  }

  function parse(text, requireWake) {
    var t = norm(text), wake = WAKE.test(t);
    if (requireWake && !wake) return { ok: false, wake: false, say: 'Di “Cassandra” antes del comando.' };
    t = t.replace(WAKE, '');
    var on = has(t, /\b(enciend\w*|prend\w*|activ\w*|arranc\w*|abr\w*)\b/);
    var off = has(t, /\b(apag\w*|desactiv\w*|cort\w*|quita\w*)\b/);
    var sala = has(t, /\b(sala|salon)\b/);
    var cuartos = has(t, /\b(cuartos|habitaciones|dormitorios)\b/);
    var cuarto = cuartos || has(t, /\b(cuarto|habitacion|dormitorio|recamara)\b/);

    // EcoFlow
    if (has(t, /\b(bateria|ecoflow|delta|autonomia|carga)\b/) && has(t, /\b(cuanta|cuanto|como|estado|nivel|queda)\b/))
      return r('ef.query', null, 'Estado EcoFlow', null);
    if (has(t, /\b(ecoflow|delta)\b/) || has(t, /\bsalida (ac|de corriente)\b/)) {
      if (has(t, /\b(dc|usb|12)\b/)) return r('ef.dc', on && !off ? 'on' : 'off', 'EcoFlow DC/USB', (on && !off ? 'salida DC encendida' : 'salida DC apagada'));
      if (on || off) return r('ef.ac', on && !off ? 'on' : 'off', 'EcoFlow AC', (on && !off ? 'salida AC de la EcoFlow encendida' : 'salida AC de la EcoFlow apagada'));
    }
    // Aspiradoras
    if (has(t, /\b(aspirador\w*|robot|xiaomi)\b/)) {
      var v = cuarto ? 'vac2' : 'vac1', name = cuarto ? 'aspiradora de los cuartos' : 'aspiradora de la sala';
      if (has(t, /\b(base|cargar|casa|regres\w*|volver|vuelve)\b/)) return r(v + '.dock', null, name, name + ' regresando a la base');
      if (has(t, /\b(paus\w*|deten\w*|par\w*)\b/) || off) return r(v + '.pause', null, name, name + ' en pausa');
      if (has(t, /\b(busca\w*|encuentra|donde)\b/)) return r(v + '.find', null, name, name + ' emitiendo sonido');
      return r(v + '.start', null, name, name + ' limpiando');
    }
    // Aire acondicionado
    if (has(t, /\b(aire|ac|clima|split|acondicionado)\b/) && !has(t, /\bsalida ac\b/)) {
      var room = sala ? 'sala' : 'ac', rn = sala ? 'aire de la sala' : 'aire del cuarto';
      var n = num(t);
      if (n !== null && n >= 16 && n <= 30 && !sala) return r('ac.temp', n, rn, rn + ' en ' + n + ' grados');
      if (has(t, /\b(sube|subir|mas caliente|aumenta)\b/)) return r(sala ? 'sala.temp_up' : 'ac.temp_up', null, rn, rn + ': temperatura arriba');
      if (has(t, /\b(baja|bajar|mas frio|disminuye)\b/)) return r(sala ? 'sala.temp_down' : 'ac.temp_down', null, rn, rn + ': temperatura abajo');
      if (!sala && has(t, /\bventilador\b/)) return r('ac.mode', 'ventilador', rn, rn + ' en modo ventilador');
      if (!sala && has(t, /\bseco\b/)) return r('ac.mode', 'seco', rn, rn + ' en modo seco');
      if (!sala && has(t, /\b(frio|enfria\w*)\b/) && !on && !off) return r('ac.mode', 'frio', rn, rn + ' en modo frío');
      if (sala) return r('sala.ac_power', off ? 'off' : 'on', rn, rn + (off ? ' apagado' : ' encendido'));
      return r('ac.power', off ? 'off' : 'on', rn, rn + (off ? ' apagado' : ' encendido'));
    }
    // Televisor
    if (has(t, /\b(tele|televisor|television|tv|tele\w*)\b/)) {
      var tn = sala ? 'televisor de la sala' : 'televisor del cuarto', p = sala ? 'sala.' : 'tv.';
      if (has(t, /\b(sube|subir|mas)\b.*\bvolumen\b|\bvolumen\b.*\b(arriba|mas|sube)\b/)) return r(p + 'vol_up', null, tn, 'volumen arriba');
      if (has(t, /\b(baja|bajar|menos)\b.*\bvolumen\b|\bvolumen\b.*\b(abajo|menos|baja)\b/)) return r(p + 'vol_down', null, tn, 'volumen abajo');
      if (!sala && has(t, /\b(silencia\w*|mute|silencio)\b/)) return r('tv.mute', null, tn, tn + ' en silencio');
      if (!sala && has(t, /\b(hdmi|entrada|fuente)\b/)) return r('tv.input', null, tn, 'cambiando entrada');
      return r(sala ? 'sala.tv_power' : 'tv.power', off ? 'off' : 'on', tn, tn + (off ? ' apagado' : ' encendido'));
    }
    // Enchufes / luz
    if (has(t, /\b(tapo|tp link|tplink|tp-link)\b/)) return r('tapo.toggle', off ? 'off' : 'on', 'enchufe Tapo', 'enchufe Tapo ' + (off ? 'apagado' : 'encendido'));
    if (has(t, /\b(broadlink|sp3|enchufe)\b/)) return r('sp3.toggle', off ? 'off' : 'on', 'enchufe Broadlink', 'enchufe Broadlink ' + (off ? 'apagado' : 'encendido'));
    if (has(t, /\b(luz|luces|lampara|interruptor|lumistar|bombillo)\b/)) return r('lum.toggle', off ? 'off' : 'on', 'luz (Lumistar)', 'luz ' + (off ? 'apagada' : 'encendida'));
    if (has(t, /\bmodo noche\b/)) return r('alexa.noche', null, 'Rutina modo noche', 'rutina modo noche activada');
    if (has(t, /\bahorro\b/)) return r('alexa.ahorro', null, 'Rutina ahorro batería', 'rutina ahorro de batería activada');
    return { ok: false, wake: wake, say: 'No entendí el comando. Prueba: “Cassandra, enciende el aire del cuarto”.' };

    function r(act, value, label, say) { return { ok: true, wake: wake, act: act, value: value, label: label, say: say ? 'Listo, ' + say + '.' : null }; }
  }

  root.CassandraVoice = { parse: parse, norm: norm };
  if (typeof module !== 'undefined') module.exports = root.CassandraVoice;
})(typeof window !== 'undefined' ? window : this);
