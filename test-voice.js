// node test-voice.js  — tests for the Spanish intent parser (assets/voice.js)
const V = require('./app/src/main/assets/voice.js');
const cases = [
  ['Cassandra, enciéndeme el aire acondicionado', 'ac.power', 'on'],
  ['Cassandra apaga el aire del cuarto', 'ac.power', 'off'],
  ['Cassandra pon el aire en 21 grados', 'ac.temp', 21],
  ['Cassandra, pon el aire en veintidós grados', 'ac.temp', 22],
  ['Cassandra aire en modo ventilador', 'ac.mode', 'ventilador'],
  ['Cassandra enciende el aire de la sala', 'sala.ac_power', 'on'],
  ['Cassandra apaga el televisor', 'tv.power', 'off'],
  ['Cassandra sube el volumen de la tele', 'tv.vol_up', null],
  ['Cassandra enciende la tele de la sala', 'sala.tv_power', 'on'],
  ['Cassandra manda la aspiradora a la base', 'vac1.dock', null],
  ['Cassandra limpia con la aspiradora de los cuartos', 'vac2.start', null],
  ['Cassandra pausa la aspiradora de la sala', 'vac1.pause', null],
  ['Cassandra apaga el enchufe tapo', 'tapo.toggle', 'off'],
  ['Cassandra enciende el enchufe broadlink', 'sp3.toggle', 'on'],
  ['Cassandra prende la luz', 'lum.toggle', 'on'],
  ['Cassandra cuánta batería tiene la ecoflow', 'ef.query', null],
  ['Cassandra apaga la salida AC de la EcoFlow', 'ef.ac', 'off'],
  ['Casandra modo noche', 'alexa.noche', null],
];
let fail = 0;
for (const [txt, act, val] of cases) {
  const r = V.parse(txt, true);
  const ok = r.ok && r.act === act && (val === null || r.value === val);
  if (!ok) { fail++; console.log('FAIL', txt, '->', JSON.stringify(r)); }
}
const nw = V.parse('enciende el aire', true);
if (nw.ok) { fail++; console.log('FAIL wake word not required'); }
console.log(fail ? fail + ' fallos' : 'OK ' + (cases.length + 1) + ' casos');
process.exit(fail ? 1 : 0);
