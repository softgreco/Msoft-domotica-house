# Msoft-domotica-house (Consola Cassandra)

App Android / Fire OS independiente de domótica Wi-Fi y energía EcoFlow DELTA Pro, por **Mavarez Energy Group**.

El APK **v1.0.0** se publica en [Releases](https://github.com/softgreco/Msoft-domotica-house/releases/tag/v1.0.0) (no en el historial de git). El repositorio es **público** para que puedas descargarlo en el navegador Silk de la Amazon Fire sin iniciar sesión en GitHub.

---

# Msoft-domotica-house v1.0.0 · Guía de instalación en la tablet Fire “Cassandra”
Mavarez Energy Group · archivo: `Msoft-domotica-house-v1.0.0.apk` (Fire OS / Android 7+, sin Google Play)

## 1. Instalar el APK (sideload)
1. En la Fire: **Configuración → Seguridad y privacidad → Aplicaciones de fuentes desconocidas** → permite **Silk** (o el navegador/Archivos que uses).
2. Pasa el APK a la tablet (descarga por enlace, USB a la carpeta *Download*, o correo) y ábrelo → **Instalar**.
3. Aparece el ícono con el emblema **Mavarez Energy Group** y el nombre **Msoft-domotica-house**. Ábrelo: arranca en **modo DEMO** con todos los controles funcionando sobre datos simulados.

## 2. Pantalla siempre encendida (pantalla fija 24/7)
- La app ya mantiene la pantalla encendida mientras está abierta, se relanza si falla y (opcional) se abre al encender.
- **Opciones para desarrolladores:** Configuración → Opciones del dispositivo → Acerca de la tablet → toca **7 veces** el número de serie → *Opciones para desarrolladores* → activa **Permanecer activo** (pantalla encendida mientras carga).
- **Pantalla → Tiempo de espera:** el máximo, como respaldo.
- Quita PIN/patrón de bloqueo y desactiva **Modo Show** si tu modelo lo tiene.
- **Batería:** quita restricciones de ahorro de batería para Msoft-domotica-house.
- **Fijar pantalla (kiosco):** Seguridad y privacidad → *Fijar pantalla* (si tu modelo lo tiene) + en la app *Ajustes → Modo kiosco*.
- Opcional: al pulsar **Home** la Fire puede preguntar qué inicio usar; elige Msoft-domotica-house para que siempre vuelva al panel.
- Soporte de pared/mesa, cargador siempre conectado, Wi-Fi **2.4 GHz**. Conecta el **router a la DELTA Pro** (o a un mini UPS) para que las alertas salgan durante un corte de luz.

## 3. Pasar a modo REAL (⚙ Ajustes)
**EcoFlow DELTA Pro (API oficial):** crea tu cuenta en <https://developer.ecoflow.com> → *Access Key* y *Secret Key*. En Ajustes pega Access Key, Secret Key y el **SN** de la DELTA Pro, servidor `api.ecoflow.com` (Américas). Modo → **Real** → Guardar. Verás carga, autonomía, entrada/salida en W, temperatura y podrás encender/apagar AC y DC.

**WhatsApp (alertas al teléfono):**
1. Agrega el número de CallMeBot a tus contactos y envíale por WhatsApp: `I allow callmebot to send me messages` (instrucciones en <https://www.callmebot.com/blog/free-api-whatsapp-messages/>).
2. Te responde con tu **API Key**. En Ajustes → Alertas: proveedor CallMeBot, tu número `+58…`, la API Key → Guardar → **Probar alerta**.
3. Activa: *Corte de luz / regreso*, *Umbral de temperatura* (por defecto 30 °C ambiente, 45 °C batería) y, si quieres, *Reporte periódico* (cada 60 min). CallMeBot permite ~8 mensajes cada 4 h; la app reserva cupo para las alertas críticas.
4. Alternativa: TextMeBot o tu propia URL. Respaldo opcional (apagado): Telegram / ntfy solo si WhatsApp falla.

**Alexa / Broadlink / Tuya / Tapo / Lumistar / Xiaomi:** cada botón dispara una **URL** (Ajustes → Disparadores). Lo usual: crea en la app Alexa una **rutina** por acción (p. ej. “Aire cuarto encender” → skill Broadlink) y dale una URL con un servicio de disparo de rutinas (p. ej. Voice Monkey), o usa un endpoint local en tu red. Botones sin URL avisan “Configura el disparador”.

**Temperatura ambiente:** en DEMO se muestra la del RM Pro. En REAL, configura `sensor.temp` con la URL de un sensor Wi-Fi que devuelva el valor en °C (lectura directa del RM Pro por LAN llega en v1.1). Equipos sin sensor muestran `— °C` (no se inventan datos).

## 4. Voz “Cassandra” e historial
- **Comando voz:** escribe o elige “Cassandra, enciéndeme el aire acondicionado” → la app interpreta en español y ejecuta. Escucha continua sin conexión (Vosk) llega en **v1.1**. En los Echo la palabra sigue siendo **“Alexa”** (límite de Amazon).
- **Historial (🕘):** todo lo que hace Cassandra, cambios externos detectados (Alexa/app) y alertas, con filtros y **Exportar CSV** (carpeta *Download*).

## 5. Notas
- APK firmado con clave de depuración (válido para instalar a mano). Para actualizar, instala la nueva versión encima: los ajustes se conservan.
- Las claves se guardan solo en la tablet; la app solo se conecta a EcoFlow, a tu proveedor de WhatsApp y a las URLs que configures.
