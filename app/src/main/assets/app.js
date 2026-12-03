/* Msoft-domotica-house v1.0.0 · Cassandra console (Fire OS WebView). ES2017, no external libs. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var qa = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  // ---------------- Bridge (native on tablet, stub in desktop browser preview) ----------------
  var NATIVE = !!window.CassandraBridge;
  var B = window.CassandraBridge || (function () {
    var st = { deviceName: 'Cassandra', mode: 'demo', efHost: 'api.ecoflow.com', pollSec: 10, triggers: {}, waProvider: 'callmebot',
      alertOutage: true, alertTemp: true, alertReport: false, roomMax: 30, batMax: 45, reportMin: 60, ttsEnabled: true };
    var log = [];
    return {
      getSettings: function () { return JSON.stringify(st); }, saveSettings: function (j) { var o = JSON.parse(j); for (var k in o) if (typeof o[k] !== 'string' || o[k] !== '') st[k] = o[k]; return 'ok'; },
      deviceInfo: function () { return '{"model":"Navegador (vista previa)","fireOs":false,"tts":false,"voiceEngine":false}'; },
      tabletBattery: function () { return '{"pct":88,"tempC":31.0,"plugged":true}'; },
      ecoflowFetch: function (id) { setTimeout(function () { MSOFT._cb(id, false, 'Vista previa sin API'); }, 50); },
      ecoflowSet: function (k, on, id) { setTimeout(function () { MSOFT._cb(id, false, 'Vista previa'); }, 50); },
      trigger: function (a, v, id) { setTimeout(function () { MSOFT._cb(id, false, 'sin-url'); }, 30); },
      readTempSensor: function (id) { setTimeout(function () { MSOFT._cb(id, false, 'sin-url'); }, 30); },
      broadlinkDiscover: function (id) { setTimeout(function () { MSOFT._cb(id, true, '{"ok":true,"devices":[]}'); }, 300); },
      sendAlert: function (t, c, id) { setTimeout(function () { MSOFT._cb(id, false, 'sin-config'); }, 50); },
      logEvent: function (j) { log.push(JSON.parse(j)); }, getLog: function () { return JSON.stringify(log); }, clearLog: function () { log = []; },
      exportLog: function (id) { setTimeout(function () { MSOFT._cb(id, false, 'Solo en la tablet'); }, 50); },
      openAlexa: function () { return false; }, setBrightness: function () {}, setKiosk: function () {}, speak: function () {}, requestMic: function () { setTimeout(function () { MSOFT.onMic(false, false); }, 50); }
    };
  })();

  var cbs = {}, cbn = 1;
  function call(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    return new Promise(function (res) {
      var id = cbn++; cbs[id] = res;
      try { B[fn].apply(B, args.concat([id])); } catch (e) { delete cbs[id]; res({ ok: false, data: String(e) }); }
    });
  }
  var MSOFT = window.MSOFT = {
    _cb: function (id, ok, data) { var f = cbs[id]; delete cbs[id]; if (f) f({ ok: ok, data: data }); },
    back: function () { var o = qa('.ov.show'); if (o.length) o[o.length - 1].classList.remove('show'); },
    onResume: function () { refreshTablet(); },
    onMic: function (granted, engine) {
      if (!granted) toast('Permiso de micrófono denegado', true);
      else if (!engine) toast('Micrófono listo · escucha continua “Cassandra” llega en v1.1 (usa “Comando voz”)');
      updateVoicePill();
    },
    voiceCommand: function (text) { runVoice(text, 'Cassandra (voz)'); }
  };

  // ---------------- Settings ----------------
  var S = {};
  function loadSettings() {
    try { S = JSON.parse(B.getSettings()) || {}; } catch (e) { S = {}; }
    if (!S.deviceName) S.deviceName = 'Cassandra';
    if (!S.triggers) S.triggers = {};
    S.pollSec = Math.max(5, parseInt(S.pollSec || 10, 10));
    S.roomMax = +S.roomMax || 30; S.batMax = +S.batMax || 45; S.reportMin = Math.max(15, parseInt(S.reportMin || 60, 10));
  }
  function demo() { return S.mode !== 'real'; }

  // ---------------- State ----------------
  var ST = {
    ef: { soc: 50, inW: 0, outW: 133, acVolt: 120.1, acHz: 60, tempC: 29, solarW: 0, remainMin: 690, acOn: true, dcOn: true, charging: false, online: true },
    ac: { on: false, temp: 21, mode: 'frio' }, tv: { on: false }, sala: { tvOn: false, acOn: false, temp: 23 },
    vac1: { state: 'cleaning', bat: 84 }, vac2: { state: 'charging', bat: 100 },
    sp3: { on: true }, tapo: { on: true }, lum: { on: false },
    ambient: 24.5, tablet: { pct: null, tempC: null }, chart: [], lastLocal: {}, efErr: null
  };
  var LOADW = { ac: 650, tv: 70, stv: 90, sac: 600, lum: 12, sp3: 0, tapo: 0 };

  // ---------------- Action catalog (trigger keys for Ajustes) ----------------
  var DEV = {
    ef: 'EcoFlow DELTA Pro', ac: 'Aire Cuarto (RM Pro)', tv: 'TV Cuarto (RM Pro)', sala: 'IR Sala (FK-UFO-R4)',
    vac1: 'Xiaomi E5 · Sala', vac2: 'Xiaomi E5 · Cuartos', sp3: 'Broadlink SP3', tapo: 'Tapo mini', lum: 'Lumistar LED109', alexa: 'Alexa (rutinas)', sensor: 'Sensor temp. Wi-Fi'
  };
  var TRIG = [
    ['ac', [['ac.on', 'Encender'], ['ac.off', 'Apagar'], ['ac.temp', 'Temperatura ({value} = °C)'], ['ac.temp_up', 'Temp +'], ['ac.temp_down', 'Temp −'], ['ac.mode', 'Modo ({value})']]],
    ['tv', [['tv.power', 'Encender/Apagar'], ['tv.vol_up', 'Vol +'], ['tv.vol_down', 'Vol −'], ['tv.mute', 'Mute'], ['tv.input', 'HDMI/Entrada']]],
    ['sala', [['sala.tv_power', 'TV Sala ⏻'], ['sala.ac_power', 'Aire Sala ⏻'], ['sala.vol_up', 'Vol +'], ['sala.vol_down', 'Vol −'], ['sala.temp_up', 'Temp +'], ['sala.temp_down', 'Temp −']]],
    ['vac1', [['vac1.start', 'Iniciar'], ['vac1.pause', 'Pausar'], ['vac1.dock', 'Base'], ['vac1.find', 'Buscar']]],
    ['vac2', [['vac2.start', 'Iniciar'], ['vac2.pause', 'Pausar'], ['vac2.dock', 'Base'], ['vac2.find', 'Buscar']]],
    ['sp3', [['sp3.on', 'Encender'], ['sp3.off', 'Apagar']]],
    ['tapo', [['tapo.on', 'Encender'], ['tapo.off', 'Apagar']]],
    ['lum', [['lum.on', 'Encender'], ['lum.off', 'Apagar']]],
    ['alexa', [['alexa.noche', 'Rutina modo noche'], ['alexa.ahorro', 'Rutina ahorro batería']]],
    ['sensor', [['sensor.temp', 'URL lectura °C (GET, primer número)']]]
  ];

  // ---------------- Helpers ----------------
  function fmt(n, d) { return (n === null || n === undefined || isNaN(n)) ? '—' : Number(n).toFixed(d || 0); }
  function fmtW(n) { return (n === null || n === undefined) ? '—' : Math.round(n).toLocaleString('en-US'); }
  function hm(min) { if (min === null || min < 0) return '—'; var h = Math.floor(min / 60), m = Math.round(min % 60); return h + ' h ' + (m < 10 ? '0' : '') + m; }
  var tt;
  function toast(msg, warn) {
    var t = $('toast'); t.textContent = msg; t.className = 'toast show' + (warn ? ' amb' : '');
    clearTimeout(tt); tt = setTimeout(function () { t.className = 'toast' + (warn ? ' amb' : ''); }, 3200);
  }
  function say(text) { try { B.speak(text); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function logEv(device, action, origin, result, t) {
    var e = { t: t || Date.now(), device: device, action: action, origin: origin, result: result };
    try { B.logEvent(JSON.stringify(e)); } catch (x) {}
    return e;
  }
  function onBattery() { return ST.ef.inW !== null && ST.ef.inW < 5 && !ST.ef.charging; }

  // ---------------- Actions ----------------
  function triggerKeys(id, v) {
    if (id === 'ac.power') return [v === 'off' ? 'ac.off' : 'ac.on'];
    if (id === 'ac.temp_up') return ['ac.temp_up', 'ac.temp'];
    if (id === 'ac.temp_down') return ['ac.temp_down', 'ac.temp'];
    if (/^(sp3|tapo|lum)\.toggle$/.test(id)) return [id.split('.')[0] + (v === 'off' ? '.off' : '.on')];
    return [id];
  }
  function runTrigger(keys, value) {
    var k = null;
    for (var i = 0; i < keys.length; i++) if (S.triggers[keys[i]]) { k = keys[i]; break; }
    if (!k) return Promise.resolve({ ok: false, data: 'sin-url', key: keys[0] });
    return call('trigger', k, value == null ? '' : String(value)).then(function (r) { r.key = k; return r; });
  }

  function act(id, value, origin) {
    origin = origin || 'Cassandra';
    var dev = id.split('.')[0], label = '', v = value, trigVal = null, sayTxt = null;
    ST.lastLocal[dev] = Date.now();
    switch (id) {
      case 'ef.ac': case 'ef.dc':
        var key = id === 'ef.ac' ? 'acOn' : 'dcOn';
        var on = v === 'on' ? true : v === 'off' ? false : !ST.ef[key];
        label = (id === 'ef.ac' ? 'Salida AC 120V ' : 'Salida DC/USB ') + (on ? 'encendida' : 'apagada');
        ST.lastLocal['ef.' + key] = Date.now();
        if (demo()) { ST.ef[key] = on; render(); logEv(DEV.ef, label, origin, 'Demo OK'); return; }
        call('ecoflowSet', id === 'ef.ac' ? 'ac' : 'dc', on).then(function (r) {
          if (r.ok) { ST.ef[key] = on; toast(label); } else toast('EcoFlow: ' + r.data, true);
          logEv(DEV.ef, label, origin, r.ok ? 'OK (API EcoFlow)' : 'Error: ' + r.data); render();
        });
        return;
      case 'ef.query':
        var txt = 'La EcoFlow está al ' + fmt(ST.ef.soc) + ' por ciento, ' + (ST.ef.charging ? 'cargando' : 'con ' + hm(ST.ef.remainMin).replace(' h ', ' horas y ') + ' minutos restantes');
        toast(txt); say(txt); logEv(DEV.ef, 'Consulta de batería', origin, fmt(ST.ef.soc) + ' %'); return;
      case 'ac.power': ST.ac.on = v === 'on' ? true : v === 'off' ? false : !ST.ac.on; v = ST.ac.on ? 'on' : 'off'; label = ST.ac.on ? 'Encender' : 'Apagar';
        if (ST.ac.on && onBattery()) { toast('DELTA Pro en batería: el aire consume ~500–900 W y reduce la autonomía', true); }
        break;
      case 'ac.temp': ST.ac.temp = Math.max(16, Math.min(30, +v)); trigVal = ST.ac.temp; label = 'Temperatura ' + ST.ac.temp + ' °C'; break;
      case 'ac.temp_up': ST.ac.temp = Math.min(30, ST.ac.temp + 1); trigVal = ST.ac.temp; label = 'Temperatura ' + ST.ac.temp + ' °C'; break;
      case 'ac.temp_down': ST.ac.temp = Math.max(16, ST.ac.temp - 1); trigVal = ST.ac.temp; label = 'Temperatura ' + ST.ac.temp + ' °C'; break;
      case 'ac.mode': ST.ac.mode = v; trigVal = v; label = 'Modo ' + v; break;
      case 'tv.power': ST.tv.on = v === 'on' ? true : v === 'off' ? false : !ST.tv.on; label = ST.tv.on ? 'Encender' : 'Apagar'; break;
      case 'tv.vol_up': label = 'Volumen +'; break; case 'tv.vol_down': label = 'Volumen −'; break;
      case 'tv.mute': label = 'Mute'; break; case 'tv.input': label = 'HDMI / Entrada'; break;
      case 'sala.tv_power': ST.sala.tvOn = v === 'on' ? true : v === 'off' ? false : !ST.sala.tvOn; label = 'TV Sala ' + (ST.sala.tvOn ? 'encendida' : 'apagada'); break;
      case 'sala.ac_power': ST.sala.acOn = v === 'on' ? true : v === 'off' ? false : !ST.sala.acOn; label = 'Aire Sala ' + (ST.sala.acOn ? 'encendido' : 'apagado');
        if (ST.sala.acOn && onBattery()) toast('DELTA Pro en batería: el aire de la sala reduce la autonomía', true); break;
      case 'sala.vol_up': label = 'Volumen +'; break; case 'sala.vol_down': label = 'Volumen −'; break;
      case 'sala.temp_up': ST.sala.temp = Math.min(30, ST.sala.temp + 1); label = 'Temp ' + ST.sala.temp + ' °C'; break;
      case 'sala.temp_down': ST.sala.temp = Math.max(16, ST.sala.temp - 1); label = 'Temp ' + ST.sala.temp + ' °C'; break;
      case 'sp3.toggle': case 'tapo.toggle': case 'lum.toggle':
        ST[dev].on = v === 'on' ? true : v === 'off' ? false : !ST[dev].on; v = ST[dev].on ? 'on' : 'off'; label = ST[dev].on ? 'Encender' : 'Apagar'; break;
      case 'alexa.noche': label = 'Rutina modo noche'; break;
      case 'alexa.ahorro': label = 'Rutina ahorro batería'; break;
      default:
        var m = id.match(/^(vac[12])\.(start|pause|dock|find)$/);
        if (!m) return;
        var vs = ST[m[1]];
        label = { start: 'Iniciar limpieza', pause: 'Pausar', dock: 'Volver a la base', find: 'Buscar (pitido)' }[m[2]];
        if (m[2] === 'start') vs.state = 'cleaning'; else if (m[2] === 'pause') vs.state = 'paused';
        else if (m[2] === 'dock') vs.state = 'returning';
        if (m[2] === 'find') toast(DEV[m[1]] + ': emitiendo sonido');
    }
    render();
    var device = DEV[dev] || dev;
    if (demo()) { logEv(device, label, origin, 'Demo OK'); if (origin === 'Cassandra') toast(device + ' · ' + label); return; }
    runTrigger(triggerKeys(id, v), trigVal).then(function (r) {
      var res = r.ok ? 'OK (' + r.data + ')' : (r.data === 'sin-url' ? 'Sin disparador configurado' : 'Error: ' + r.data);
      if (r.data === 'sin-url') toast('Configura el disparador “' + r.key + '” en Ajustes', true);
      else if (!r.ok) toast(device + ': ' + r.data, true);
      else if (origin === 'Cassandra') toast(device + ' · ' + label);
      logEv(device, label, origin, res);
    });
  }

  // ---------------- Voice ----------------
  function runVoice(text, origin) {
    var r = window.CassandraVoice.parse(text, true);
    $('vOut').textContent = r.ok ? ('→ ' + r.label + ' · ' + r.act + (r.value != null ? ' (' + r.value + ')' : '')) : r.say;
    if (!r.ok) { toast(r.say, true); say(r.say); logEv('Voz', String(text).slice(0, 80), origin, 'No entendido'); return; }
    act(r.act, r.value, origin);
    if (r.say) { toast(r.say); say(r.say); }
  }
  function updateVoicePill() {
    var on = !!S.voiceEnabled;
    $('chipVoice').style.display = on ? '' : 'none';
  }

  // ---------------- Render ----------------
  function setSw(id, on) { var e = $(id); if (e) e.classList.toggle('on', !!on); }
  function setOn(id, on) { var e = $(id); if (!e) return; e.textContent = on ? 'ON' : 'OFF'; e.classList.toggle('on', !!on); }
  var VS = { cleaning: ['Limpiando', ''], paused: ['En pausa', 'amb'], returning: ['Volviendo a base', ''], charging: ['En base · Cargando', 'off'], docked: ['En base', 'off'], unknown: ['Sin estado', 'off'] };

  function render() {
    var e = ST.ef, real = !demo();
    $('devName').textContent = String(S.deviceName || 'Cassandra').toUpperCase();
    $('modeBadge').textContent = real ? 'REAL' : 'DEMO';
    $('modeBadge').className = 'modeb' + (real ? ' real' : '');
    $('onlineT').textContent = real ? 'MODO REAL' : 'DEMO';
    $('efState').textContent = !real ? 'Demo' : (e.online ? 'En línea' : (ST.efErr ? 'Sin conexión' : 'Conectando'));
    $('efDot').className = 'dot' + (!real || e.online ? '' : ' amb');
    $('efLive').style.opacity = (!real || e.online) ? 1 : .45;
    $('alexaState').textContent = Object.keys(S.triggers).length ? 'Vinculada' : (real ? 'Sin rutinas' : 'Rutinas');
    // energy
    $('soc').textContent = fmt(e.soc);
    $('ringArc').setAttribute('stroke-dasharray', (477.52 * Math.max(0, Math.min(100, e.soc || 0)) / 100).toFixed(1) + ' 477.52');
    var rm = e.remainMin;
    $('remain').innerHTML = (rm > 0 ? (Math.floor(rm / 60) + '<span style="font-size:20px;margin-left:3px">h</span> ' + ('0' + Math.round(rm % 60)).slice(-2) + '<span style="font-size:20px;margin-left:3px">m</span>') : '—') + '<small>' + (e.charging ? 'para carga completa' : 'restantes') + '</small>';
    var ob = onBattery();
    $('efStatus').className = 'pill ' + (e.charging || !ob ? 'cy' : 'amb');
    $('efStatus').firstElementChild.className = 'dot' + (e.charging || !ob ? '' : ' amb');
    $('efStatusT').textContent = e.charging ? 'Cargando · Red/Solar' : (ob ? 'En batería · Descargando' : 'Red conectada');
    $('acV').innerHTML = fmt(e.acVolt) + '<small>V</small> · ' + fmt(e.acHz) + '<small>Hz</small>';
    $('solarW').innerHTML = fmtW(e.solarW) + '<small>W</small>';
    $('outW').innerHTML = fmtW(e.outW) + '<small>W</small>';
    $('inW').innerHTML = fmtW(e.inW) + '<small>W</small>';
    $('tEf').textContent = fmt(e.tempC) + ' °C'; $('tEf').classList.toggle('na', e.tempC == null);
    setSw('swAc', e.acOn); setSw('swDc', e.dcOn);
    $('acS').textContent = e.acOn == null ? '—' : (e.acOn ? 'ON' : 'OFF'); $('dcS').textContent = e.dcOn == null ? '—' : (e.dcOn ? 'ON' : 'OFF');
    // ambient: RM Pro sensor (demo) / Wi-Fi sensor (real)
    var amb = ST.ambient;
    $('hAmb').textContent = fmt(amb, 1) + ' °C';
    qa('.tRm').forEach(function (x) { x.textContent = fmt(amb, 1) + ' °C'; x.classList.toggle('na', amb == null); });
    var tb = ST.tablet; $('hTab').textContent = (tb.pct != null ? tb.pct + '%' : '—') + ' · ' + (tb.tempC != null ? fmt(tb.tempC) + ' °C' : '— °C');
    // home
    setOn('acP', ST.ac.on); $('acT').textContent = ST.ac.temp;
    qa('.m').forEach(function (m) { m.classList.toggle('a', m.getAttribute('data-v') === ST.ac.mode); });
    $('acWarn').classList.toggle('hide', !(ST.ac.on && ob));
    setOn('tvP', ST.tv.on); setOn('stvP', ST.sala.tvOn); setOn('sacP', ST.sala.acOn);
    ['vac1', 'vac2'].forEach(function (k) {
      var c = $(k), v = ST[k], s = VS[v.state] || VS.unknown;
      c.querySelector('.vs').textContent = s[0];
      c.querySelector('.vd').className = 'dot vd' + (s[1] ? ' ' + s[1] : '');
      c.querySelector('.vs').parentNode.style.color = s[1] === 'off' ? 'var(--mu)' : '';
      c.querySelector('.vb').textContent = v.bat == null ? '—' : v.bat + '%';
      c.querySelector('.vbar').style.width = (v.bat || 0) + '%';
      qa('#' + k + ' .b').forEach(function (b) {
        var a = b.getAttribute('data-act').split('.')[1];
        b.classList.toggle('p', (a === 'start' && v.state !== 'cleaning') || (a === 'pause' && v.state === 'cleaning'));
      });
    });
    [['sp3', 'sp3Sw', 'sp3S'], ['tapo', 'tapoSw', 'tapoS'], ['lum', 'lumSw', 'lumS']].forEach(function (p) {
      setSw(p[1], ST[p[0]].on); $(p[2]).textContent = ST[p[0]].on ? 'Encendido' : 'Apagado';
    });
    drawChart();
  }

  // ---------------- Chart (60-min ring buffer) ----------------
  function pushW(w, t) {
    t = t || Date.now(); ST.chart.push({ t: t, w: w });
    var cut = Date.now() - 3600e3; while (ST.chart.length && ST.chart[0].t < cut) ST.chart.shift();
    if (ST.chart.length > 1500) ST.chart.splice(0, ST.chart.length - 1500);
  }
  function drawChart() {
    var W = 520, H = 170, pb = 18, pl = 34, now = Date.now(), pts = ST.chart;
    var peak = 0, sum = 0; pts.forEach(function (p) { peak = Math.max(peak, p.w); sum += p.w; });
    var max = Math.max(250, Math.ceil(peak * 1.15 / 100) * 100);
    var x = function (t) { return pl + (W - pl - 4) * (1 - (now - t) / 3600e3); }, y = function (w) { return 8 + (H - pb - 8) * (1 - w / max); };
    var g = '', step = max / 2;
    [0, step, max].forEach(function (t) {
      g += '<line x1="' + pl + '" x2="' + W + '" y1="' + y(t) + '" y2="' + y(t) + '" stroke="#1F2937" stroke-width="1" ' + (t ? 'stroke-dasharray="3 4"' : '') + '/>' +
        '<text x="' + (pl - 8) + '" y="' + (y(t) + 3.5) + '" text-anchor="end" font-family="JetBrains Mono,monospace" font-size="10" fill="#5B6778">' + Math.round(t) + '</text>';
    });
    ['−60', '−45', '−30', '−15', 'ahora'].forEach(function (t, k) {
      g += '<text x="' + (pl + (W - pl - 4) * k / 4) + '" y="' + (H - 3) + '" text-anchor="' + (k === 0 ? 'start' : k === 4 ? 'end' : 'middle') + '" font-family="JetBrains Mono,monospace" font-size="10" fill="#5B6778">' + t + '</text>';
    });
    var path = '';
    if (pts.length > 1) {
      // light smoothing for display
      var sm = pts.map(function (p, i) { var a = pts[Math.max(0, i - 1)].w, c = pts[Math.min(pts.length - 1, i + 1)].w; return { t: p.t, w: (a + 2 * p.w + c) / 4 }; });
      var d = 'M' + x(sm[0].t).toFixed(1) + ',' + y(sm[0].w).toFixed(1);
      for (var i = 1; i < sm.length; i++) d += ' L' + x(sm[i].t).toFixed(1) + ',' + y(sm[i].w).toFixed(1);
      var last = sm[sm.length - 1];
      var area = d + ' L' + x(last.t).toFixed(1) + ',' + y(0) + ' L' + x(sm[0].t).toFixed(1) + ',' + y(0) + ' Z';
      path = '<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#38BDF8" stop-opacity=".28"/><stop offset="1" stop-color="#38BDF8" stop-opacity="0"/></linearGradient><filter id="gl"><feGaussianBlur stdDeviation="2.5"/></filter></defs>' +
        '<path d="' + area + '" fill="url(#ga)"/><path d="' + d + '" fill="none" stroke="#38BDF8" stroke-width="5" opacity=".3" filter="url(#gl)"/>' +
        '<path d="' + d + '" fill="none" stroke="#38BDF8" stroke-width="2" stroke-linejoin="round"/>' +
        '<circle cx="' + x(last.t) + '" cy="' + y(last.w) + '" r="4" fill="#38BDF8"/><circle cx="' + x(last.t) + '" cy="' + y(last.w) + '" r="9" fill="#38BDF8" opacity=".18"/>';
    }
    $('ch').innerHTML = g + path;
    $('avgW').textContent = pts.length ? Math.round(sum / pts.length) + ' W' : '—';
    $('peakW').textContent = pts.length ? Math.round(peak) + ' W' : '—';
  }

  // ---------------- Demo engine ----------------
  var demoT = 0;
  function demoLoad() {
    var w = 133 + (ST.ac.on ? LOADW.ac : 0) + (ST.tv.on ? LOADW.tv : 0) + (ST.sala.tvOn ? LOADW.stv : 0) + (ST.sala.acOn ? LOADW.sac : 0) + (ST.lum.on ? LOADW.lum : 0);
    if (!ST.ef.acOn) w = Math.min(w, 18);
    return w;
  }
  function demoTick(dt) {
    demoT += dt;
    var e = ST.ef, base = demoLoad();
    e.outW = Math.max(0, base + Math.sin(demoT / 40) * 6 + (Math.random() - .5) * 8);
    if (e.charging) { e.soc = Math.min(100, e.soc + 1200 * dt / 3600 / 36); e.inW = 1200; }
    else { e.inW = 0; e.soc = Math.max(0, e.soc - e.outW * dt / 3600 / 36); }
    e.remainMin = e.charging ? Math.round((100 - e.soc) * 36 / 1200 * 60) : Math.round(3060 * e.soc / 100 / Math.max(10, e.outW) * 60);
    e.acVolt = e.acOn ? 120 + (Math.random() - .5) * .6 : 0; e.acHz = e.acOn ? 60 : 0;
    e.tempC = 29 + Math.round(Math.sin(demoT / 300) * 10) / 10 + (e.outW > 500 ? 3 : 0);
    ST.ambient = Math.round((24.5 + Math.sin(demoT / 500) * .4 - (ST.ac.on ? Math.min(3, demoT % 900 / 300) : 0)) * 10) / 10;
    [ST.vac1, ST.vac2].forEach(function (v) {
      if (v.state === 'cleaning') { v.bat = Math.max(0, v.bat - dt / 60); if (v.bat < 18) v.state = 'returning'; }
      else if (v.state === 'returning') { v.state = 'charging'; }
      else if (v.state === 'charging') { v.bat = Math.min(100, v.bat + dt / 30); }
      v.bat = Math.round(v.bat);
    });
    pushW(e.outW); checkAlerts();
  }
  function seedDemo() {
    var now = Date.now(); ST.chart = [];
    for (var i = 60; i > 0; i -= 0.5) {
      var w = 128 + 16 * Math.sin(i / 6) + (Math.random() - .5) * 18 + (i > 18 && i < 23 ? 70 * Math.sin((23 - i) / 5 * Math.PI) : 0);
      pushW(w, now - i * 60e3);
    }
    try { if (JSON.parse(B.getLog()).length) return; } catch (x) {}
    var H = 3600e3, s = [
      [5.2, DEV.ef, 'Salida AC 120V encendida', 'Externo (Alexa/app)', 'Detectado por consulta API'],
      [4.8, DEV.lum, 'Encender', 'Externo (Alexa/app)', '“Alexa, enciende la luz” (rutina)'],
      [3.9, DEV.vac1, 'Iniciar limpieza', 'Cassandra', 'Demo OK'],
      [3.1, 'Red eléctrica', 'Corte de luz · DELTA Pro a batería (50 %, 11 h 30)', 'Alerta', 'WhatsApp (vista previa demo)'],
      [2.4, DEV.ac, 'Encender', 'Cassandra (voz)', 'Demo OK'],
      [2.3, DEV.ac, 'Temperatura 21 °C', 'Cassandra', 'Demo OK'],
      [1.6, DEV.tapo, 'Apagar', 'Externo (Alexa/app)', 'Cambio detectado'],
      [0.9, DEV.ac, 'Apagar', 'Cassandra', 'Demo OK'],
      [0.3, DEV.sp3, 'Encender', 'Cassandra', 'Demo OK']];
    s.forEach(function (r) { logEv(r[1], r[2], r[3], r[4], now - r[0] * H); });
  }

  // ---------------- Real polling ----------------
  var prevEf = null;
  function pollEf() {
    if (demo()) return;
    call('ecoflowFetch').then(function (r) {
      if (!r.ok) { ST.ef.online = false; ST.efErr = r.data; render(); return; }
      var d; try { d = JSON.parse(r.data); } catch (x) { return; }
      var e = ST.ef; e.online = true; ST.efErr = null;
      ['soc', 'inW', 'outW', 'acVolt', 'acHz', 'tempC', 'solarW', 'remainMin', 'charging'].forEach(function (k) { if (d[k] !== undefined) e[k] = d[k]; });
      if (d.remainMin < 0) e.remainMin = null;
      [['acOn', 'Salida AC 120V'], ['dcOn', 'Salida DC 12V']].forEach(function (p) {
        if (d[p[0]] === null || d[p[0]] === undefined) return;
        if (prevEf && prevEf[p[0]] !== null && prevEf[p[0]] !== undefined && prevEf[p[0]] !== d[p[0]] && Date.now() - (ST.lastLocal['ef.' + p[0]] || 0) > 30e3)
          logEv(DEV.ef, p[1] + (d[p[0]] ? ' encendida' : ' apagada'), 'Externo (Alexa/app)', 'Detectado por consulta API');
        e[p[0]] = d[p[0]];
      });
      prevEf = d;
      if (e.outW != null) pushW(e.outW);
      checkAlerts(); render();
    });
  }
  function pollTemp() {
    if (demo()) return;
    if (!S.triggers['sensor.temp']) { ST.ambient = null; return; }
    call('readTempSensor').then(function (r) { ST.ambient = r.ok ? parseFloat(r.data) : null; render(); checkAlerts(); });
  }
  function refreshTablet() {
    try { var t = JSON.parse(B.tabletBattery()); ST.tablet = { pct: t.pct >= 0 ? t.pct : null, tempC: t.tempC }; } catch (x) {}
  }

  // ---------------- Phone alerts (WhatsApp primary) ----------------
  var AL = { grid: null, roomHigh: false, batHigh: false, lastReport: Date.now(), sent: [] };
  function alertText(kind) {
    var e = ST.ef, name = S.deviceName || 'Cassandra';
    var status = 'Batería ' + fmt(e.soc) + ' % · ' + (e.charging ? 'cargando' : hm(e.remainMin) + ' restantes') + ' · Salida ' + fmtW(e.outW) + ' W';
    var temps = 'Ambiente ' + fmt(ST.ambient, 1) + ' °C · DELTA Pro ' + fmt(e.tempC) + ' °C';
    var head = '⚡ Msoft-domotica-house · ' + name + '\n';
    if (kind === 'outage') return head + '🔴 CORTE DE LUZ: la DELTA Pro pasó a batería.\n' + status;
    if (kind === 'restore') return head + '🟢 Regresó la electricidad: la DELTA Pro está cargando.\n' + status;
    if (kind === 'room') return head + '🌡️ Temperatura ambiente alta: ' + fmt(ST.ambient, 1) + ' °C (límite ' + S.roomMax + ' °C).\n' + status;
    if (kind === 'bat') return head + '🌡️ Batería DELTA Pro caliente: ' + fmt(e.tempC) + ' °C (límite ' + S.batMax + ' °C).\n' + status;
    if (kind === 'test') return head + '✅ Prueba de alerta desde Cassandra.\n' + status + '\n' + temps;
    return head + '📊 Reporte: ' + status + '\n' + temps;
  }
  function sendAlert(kind, critical, force) {
    var text = alertText(kind), now = Date.now();
    AL.sent = AL.sent.filter(function (t) { return now - t < 4 * 3600e3; });
    if (!force && !critical && AL.sent.length >= 6) { logEv('Alertas teléfono', kind, 'Alerta', 'Omitida (cupo CallMeBot)'); return; }
    if (demo() && !force) { toast('Vista previa WhatsApp: ' + text.split('\n')[1], kind !== 'report'); logEv('Alertas teléfono', text.split('\n')[1], 'Alerta', 'Vista previa (demo)'); return; }
    AL.sent.push(now);
    call('sendAlert', text, !!critical).then(function (r) {
      var res = r.data === 'sin-config' ? 'Sin WhatsApp configurado' : r.data;
      logEv('Alertas teléfono', text.split('\n')[1], 'Alerta', res);
      if (force) toast(r.ok ? 'Alerta enviada · ' + r.data : (r.data === 'sin-config' ? 'Vista previa: configura WhatsApp en Ajustes' : 'Alerta: ' + r.data), !r.ok);
    });
  }
  function checkAlerts() {
    if (demo()) return;
    var e = ST.ef, grid = !(e.inW < 5 && e.outW > 0);
    if (S.alertOutage !== false && e.online) {
      if (AL.grid === true && !grid) sendAlert('outage', true);
      if (AL.grid === false && grid) sendAlert('restore', true);
    }
    if (e.online) AL.grid = grid;
    if (S.alertTemp !== false) {
      if (ST.ambient != null) {
        if (!AL.roomHigh && ST.ambient > S.roomMax) { AL.roomHigh = true; sendAlert('room', true); }
        else if (AL.roomHigh && ST.ambient < S.roomMax - 1.5) AL.roomHigh = false;
      }
      if (e.tempC != null) {
        if (!AL.batHigh && e.tempC > S.batMax) { AL.batHigh = true; sendAlert('bat', true); }
        else if (AL.batHigh && e.tempC < S.batMax - 2) AL.batHigh = false;
      }
    }
    if (S.alertReport && Date.now() - AL.lastReport > S.reportMin * 60e3) { AL.lastReport = Date.now(); sendAlert('report', false); }
  }

  // ---------------- Historial ----------------
  var LOG = [];
  function openLog() {
    try { LOG = JSON.parse(B.getLog()) || []; } catch (x) { LOG = []; }
    var devs = {}; LOG.forEach(function (e) { devs[e.device] = 1; });
    var sel = $('fDev'), cur = sel.value;
    sel.innerHTML = '<option value="">Todos los equipos</option>' + Object.keys(devs).sort().map(function (d) { return '<option>' + esc(d) + '</option>'; }).join('');
    sel.value = cur; renderLog(); $('ovLog').classList.add('show');
  }
  function renderLog() {
    var when = $('fWhen').value, dv = $('fDev').value, og = $('fOrig').value;
    var start = new Date(); start.setHours(0, 0, 0, 0);
    var rows = LOG.filter(function (e) {
      if (when === 'today' && e.t < start.getTime()) return false;
      if (dv && e.device !== dv) return false;
      if (og && String(e.origin).indexOf(og) !== 0) return false;
      if (og === 'Cassandra' && e.origin !== 'Cassandra') return false;
      return true;
    }).sort(function (a, b) { return b.t - a.t; });
    $('logCount').textContent = rows.length + ' eventos';
    $('logRows').innerHTML = rows.slice(0, 400).map(function (e) {
      var d = new Date(e.t), o = String(e.origin || '');
      var cls = o.indexOf('Externo') === 0 ? 'x' : (o.indexOf('Cassandra') === 0 ? 'c' : '');
      return '<tr><td class="mono">' + (when === 'today' ? '' : d.toLocaleDateString('es-VE') + ' ') + clockStr(d) + '</td><td>' + esc(e.device) + '</td><td>' + esc(e.action) +
        '</td><td><span class="og ' + cls + '">' + esc(o) + '</span></td><td style="color:var(--mu)">' + esc(e.result) + '</td></tr>';
    }).join('') || '<tr><td colspan="5" style="color:var(--mu);padding:18px 8px">Sin eventos para este filtro.</td></tr>';
  }

  // ---------------- Ajustes ----------------
  function inp(id, label, val, ph, type, hint) {
    return '<div class="f"><label>' + label + '</label><input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val || '') + '" placeholder="' + esc(ph || '') + '" autocomplete="off">' + (hint ? '<div class="hint">' + hint + '</div>' : '') + '</div>';
  }
  function chk(id, label, on) { return '<label class="chk"><span>' + label + '</span><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '></label>'; }
  function selx(id, label, opts, val) {
    return '<div class="f"><label>' + label + '</label><select id="' + id + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>';
  }
  function openSettings() {
    loadSettings();
    var info = {}; try { info = JSON.parse(B.deviceInfo()); } catch (x) {}
    var h = '';
    h += '<div class="fs"><h3>General</h3><div class="fgrid">' +
      inp('sName', 'Nombre de la consola', S.deviceName, 'Cassandra') +
      selx('sMode', 'Modo', [['demo', 'Demo (datos simulados)'], ['real', 'Real (API EcoFlow + disparadores)']], S.mode || 'demo') +
      inp('sPoll', 'Consulta EcoFlow cada (segundos)', S.pollSec, '10', 'number', 'Recomendado 10–30 s') +
      selx('sBright', 'Brillo de pantalla', [['-1', 'Sistema'], ['1', '100 %'], ['0.7', '70 %'], ['0.4', '40 %'], ['0.15', '15 %']], String(S.brightness == null ? -1 : S.brightness)) +
      chk('sBoot', 'Abrir al encender la tablet', S.bootStart) + chk('sKiosk', 'Modo kiosco (fijar pantalla)', S.kiosk) +
      chk('sNight', 'Atenuar de noche (22:00–06:00)', S.nightAuto) + chk('sTts', 'Confirmación hablada (TTS)', S.ttsEnabled !== false) +
      '</div></div>';
    h += '<div class="fs"><h3>EcoFlow DELTA Pro · API oficial (developer.ecoflow.com)</h3><div class="fgrid">' +
      selx('sHost', 'Servidor API', [['api.ecoflow.com', 'api.ecoflow.com (Américas)'], ['api-e.ecoflow.com', 'api-e.ecoflow.com (Europa)'], ['api-a.ecoflow.com', 'api-a.ecoflow.com (Asia)']], S.efHost || 'api.ecoflow.com') +
      inp('sSn', 'Número de serie (SN)', S.efSn, 'DCABZ…') +
      inp('sAk', 'Access Key', '', S.efAkHint ? 'Guardada (' + S.efAkHint + ')' : 'Pega tu Access Key') +
      inp('sSk', 'Secret Key', '', S.efSkSet ? 'Guardada · vacío = conservar' : 'Pega tu Secret Key', 'password') +
      '</div></div>';
    h += '<div class="fs"><h3>Alertas al teléfono · WhatsApp</h3><div class="fgrid">' +
      selx('sWaP', 'Proveedor', [['callmebot', 'CallMeBot (gratis)'], ['textmebot', 'TextMeBot'], ['custom', 'URL propia (webhook)']], S.waProvider || 'callmebot') +
      inp('sWaPh', 'Tu número WhatsApp (+58…)', '', S.waPhoneHint ? 'Guardado (' + S.waPhoneHint + ')' : '+58 414 0000000') +
      inp('sWaK', 'API Key del proveedor', '', S.waKeySet ? 'Guardada · vacío = conservar' : 'apikey', 'password') +
      inp('sWaU', 'URL propia ({text}, {phone})', '', S.waCustomSet ? 'Guardada: ' + S.waCustomSet : 'https://…?msg={text}') +
      chk('sAOut', 'Corte de luz / regreso (inmediata)', S.alertOutage !== false) + chk('sATemp', 'Umbral de temperatura (inmediata)', S.alertTemp !== false) +
      inp('sRoomMax', 'Máx. ambiente (°C)', S.roomMax, '30', 'number') + inp('sBatMax', 'Máx. batería DELTA Pro (°C)', S.batMax, '45', 'number') +
      chk('sARep', 'Reporte periódico temp. y energía', S.alertReport) + inp('sRepMin', 'Cada (minutos)', S.reportMin, '60', 'number', 'CallMeBot permite ~8 mensajes cada 4 h') +
      '</div><div style="display:flex;margin-top:8px"><button class="btn p" id="bTestAl">Probar alerta</button><button class="btn" id="bSimOut" style="margin-left:8px">Simular corte (demo)</button></div>' +
      '<div class="fgrid" style="margin-top:10px">' + chk('sFb', 'Respaldo Telegram / ntfy solo si WhatsApp falla (críticas)', S.fbEnabled) + '<div></div>' +
      inp('sTgT', 'Telegram bot token', '', S.tgTokenSet ? 'Guardado · vacío = conservar' : '123456:ABC…', 'password') + inp('sTgC', 'Telegram chat_id', S.tgChat, '123456789') +
      inp('sNtfy', 'ntfy URL del tema', '', S.ntfySet ? 'Guardado: ' + S.ntfySet : 'https://ntfy.sh/tu-tema-secreto') + '<div></div></div></div>';
    h += '<div class="fs"><h3>Voz “Cassandra”</h3><div class="fgrid">' + chk('sVoice', 'Escuchar “Cassandra” con el micrófono de la tablet', S.voiceEnabled) +
      '<div class="note">v1.0: intérprete de comandos en español + cuadro “Comando voz”. La escucha continua sin conexión (Vosk) llega en v1.1.</div></div></div>';
    h += '<div class="fs"><h3>Disparadores · rutinas Alexa / URLs Wi-Fi locales</h3><p class="note" style="margin-bottom:8px">Pega la URL que dispara cada acción (p. ej. rutina Alexa vía Voice Monkey o un endpoint local). Prefijo <b>POST </b> para enviar JSON. Vacío = conservar · “-” = borrar.</p>';
    TRIG.forEach(function (g) {
      h += '<div style="margin:10px 0 4px" class="lbl">' + esc(DEV[g[0]]) + '</div><div class="fgrid">';
      g[1].forEach(function (t) { h += inp('tr_' + t[0].replace('.', '_'), t[1] + ' · <span class="mono">' + t[0] + '</span>', '', S.triggers[t[0]] ? 'Configurado: ' + S.triggers[t[0]] : 'https://…', 'text'); });
      h += '</div>';
    });
    h += '</div>';
    h += '<div class="fs"><h3>Broadlink en la red Wi-Fi</h3><button class="btn" id="bDisc">Buscar RM Pro / SP3</button><div class="note" id="discOut" style="margin-top:8px">Encuentra IP y MAC por UDP local. El envío de códigos IR directo por LAN llega en v1.1; hoy se usa la rutina Alexa (skill Broadlink).</div></div>';
    h += '<div class="fs"><h3>Equipo</h3><p class="note">' + esc(info.manufacturer || '') + ' ' + esc(info.model || '') + ' · Android API ' + esc(info.sdk || '—') + (info.fireOs ? ' · Fire OS' : '') + ' · Alexa app: ' + (info.alexaApp ? 'sí' : 'no') + ' · TTS: ' + (info.tts ? 'sí' : 'no') + '<br>Msoft-domotica-house 1.0.0 · Mavarez Energy Group</p></div>';
    $('setBody').innerHTML = h;
    $('bTestAl').onclick = function () { sendAlert('test', true, true); };
    $('bSimOut').onclick = function () { if (!demo()) { toast('Solo en modo demo', true); return; } sendAlert('outage', true); };
    $('bDisc').onclick = function () {
      $('discOut').textContent = 'Buscando…';
      call('broadlinkDiscover').then(function (r) {
        var d = {}; try { d = JSON.parse(r.data); } catch (x) {}
        $('discOut').innerHTML = !d.ok ? 'Error: ' + esc(d.error || r.data) : (d.devices.length ? d.devices.map(function (x) { return '• ' + esc(x.name || 'Broadlink') + ' · ' + esc(x.ip) + ' · ' + esc(x.mac) + ' · tipo ' + esc(x.devtype); }).join('<br>') : 'No se encontraron equipos Broadlink en esta red.');
      });
    };
    $('sVoice').onchange = function () { if (this.checked) B.requestMic(); };
    $('ovSet').classList.add('show');
  }
  function v(id) { var e = $(id); return e ? e.value : ''; }
  function saveSettings() {
    var o = {
      deviceName: v('sName').trim() || 'Cassandra', mode: v('sMode'), pollSec: v('sPoll'), brightness: v('sBright'),
      bootStart: $('sBoot').checked, kiosk: $('sKiosk').checked, nightAuto: $('sNight').checked, ttsEnabled: $('sTts').checked,
      efHost: v('sHost'), efSn: v('sSn').trim(), efAk: v('sAk'), efSk: v('sSk'),
      waProvider: v('sWaP'), waPhone: v('sWaPh'), waKey: v('sWaK'), waCustomUrl: v('sWaU'),
      alertOutage: $('sAOut').checked, alertTemp: $('sATemp').checked, alertReport: $('sARep').checked,
      roomMax: v('sRoomMax'), batMax: v('sBatMax'), reportMin: v('sRepMin'),
      fbEnabled: $('sFb').checked, tgToken: v('sTgT'), tgChat: v('sTgC').trim(), ntfyUrl: v('sNtfy'),
      voiceEnabled: $('sVoice').checked, triggers: {}
    };
    TRIG.forEach(function (g) { g[1].forEach(function (t) { var x = v('tr_' + t[0].replace('.', '_')); if (x) o.triggers[t[0]] = x; }); });
    var wasDemo = demo();
    var r = B.saveSettings(JSON.stringify(o));
    loadSettings();
    $('ovSet').classList.remove('show');
    toast(r === 'ok' ? 'Ajustes guardados en Cassandra' : 'No se pudieron guardar los ajustes', r !== 'ok');
    logEv('Sistema', 'Ajustes guardados · modo ' + (demo() ? 'demo' : 'real'), 'Sistema', r);
    try { B.setKiosk(!!S.kiosk); } catch (x) {}
    applyBrightness(); updateVoicePill();
    if (wasDemo !== demo()) switchMode();
    render(); restartPolling();
  }
  function switchMode() {
    if (demo()) { ST.ef.online = true; seedDemo(); ST.vac1 = { state: 'cleaning', bat: 84 }; ST.vac2 = { state: 'charging', bat: 100 }; ST.ambient = 24.5; }
    else { ST.chart = []; prevEf = null; AL.grid = null; ST.ef = { soc: null, inW: null, outW: null, acVolt: null, acHz: null, tempC: null, solarW: null, remainMin: null, acOn: null, dcOn: null, charging: false, online: false };
      ST.vac1 = { state: 'unknown', bat: null }; ST.vac2 = { state: 'unknown', bat: null }; ST.ambient = null; }
  }

  // ---------------- Clock, night, pixel shift, scale ----------------
  function clockStr(d) {
    try { return d.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Caracas' }); }
    catch (x) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  }
  function vetHour() { try { return parseInt(new Date().toLocaleString('en-US', { hour: '2-digit', hour12: false, timeZone: 'America/Caracas' }), 10); } catch (x) { return new Date().getHours(); } }
  var nightOn = null;
  function applyBrightness() {
    var h = vetHour(), night = !!S.nightAuto && (h >= 22 || h < 6);
    if (night !== nightOn) { nightOn = night; $('dim').style.opacity = night ? .5 : 0; }
    try { B.setBrightness(night ? 0.05 : parseFloat(S.brightness == null ? -1 : S.brightness)); } catch (x) {}
  }
  var shift = { x: 0, y: 0 };
  function fit() {
    var w = window.innerWidth, h = window.innerHeight, s = Math.min(w / 1280, h / 800);
    var ox = (w - 1280 * s) / 2 + shift.x, oy = (h - 800 * s) / 2 + shift.y;
    $('stage').style.transform = 'translate(' + ox + 'px,' + oy + 'px) scale(' + s + ')';
  }

  // ---------------- Wiring ----------------
  function bind() {
    document.addEventListener('click', function (ev) {
      var el = ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (el) { act(el.getAttribute('data-act'), el.getAttribute('data-v'), 'Cassandra'); return; }
      var c = ev.target.closest ? ev.target.closest('[data-close]') : null;
      if (c) $(c.getAttribute('data-close')).classList.remove('show');
    });
    $('btnSet').onclick = openSettings; $('btnSave').onclick = saveSettings; $('btnLog').onclick = openLog;
    ['fWhen', 'fDev', 'fOrig'].forEach(function (id) { $(id).onchange = renderLog; });
    $('btnCsv').onclick = function () { call('exportLog').then(function (r) { toast(r.ok ? 'CSV guardado en ' + r.data : 'Exportar: ' + r.data, !r.ok); }); };
    $('btnClr').onclick = function () { if (confirm('¿Borrar todo el historial de Cassandra?')) { B.clearLog(); LOG = []; renderLog(); } };
    $('btnCmds').onclick = $('btnVoice').onclick = function () { $('ovCmd').classList.add('show'); };
    $('btnAlexa').onclick = function () { if (!B.openAlexa()) toast('App Alexa no disponible en este equipo', true); };
    $('vRun').onclick = function () { runVoice($('vIn').value, 'Cassandra (voz)'); };
    $('vChips').innerHTML = ['Cassandra, enciéndeme el aire acondicionado', 'Cassandra, pon el aire en 22 grados', 'Cassandra, apaga el televisor', 'Cassandra, manda la aspiradora a la base', 'Cassandra, prende la luz', 'Cassandra, ¿cuánta batería tiene la EcoFlow?']
      .map(function (t) { return '<button class="qb" data-say="' + esc(t) + '">' + esc(t.replace('Cassandra, ', '')) + '</button>'; }).join('');
    qa('[data-say]').forEach(function (b) { b.onclick = function () { $('vIn').value = b.getAttribute('data-say'); runVoice(b.getAttribute('data-say'), 'Cassandra (voz)'); }; });
    window.addEventListener('resize', fit);
  }
  var efTimer, tempTimer;
  function restartPolling() {
    clearInterval(efTimer); clearInterval(tempTimer);
    if (!demo()) { pollEf(); pollTemp(); efTimer = setInterval(pollEf, S.pollSec * 1000); tempTimer = setInterval(pollTemp, 60e3); }
  }

  function start() {
    loadSettings(); bind(); fit();
    if (demo()) seedDemo(); else switchMode();
    refreshTablet(); applyBrightness(); updateVoicePill();
    try { if (S.kiosk) B.setKiosk(true); } catch (x) {}
    var tick = function () { $('clock').textContent = clockStr(new Date()); };
    tick(); setInterval(tick, 5000);
    setInterval(function () { if (demo()) { demoTick(3); render(); } }, 3000);
    setInterval(function () { refreshTablet(); applyBrightness(); }, 30e3);
    setInterval(function () { shift.x = Math.round(Math.random() * 4 - 2); shift.y = Math.round(Math.random() * 4 - 2); fit(); }, 180e3);
    if (demo()) demoTick(0.1);
    render(); restartPolling();
    logEv('Sistema', 'Consola iniciada (' + (demo() ? 'demo' : 'real') + ')', 'Sistema', NATIVE ? 'Fire OS / Android' : 'Vista previa');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
