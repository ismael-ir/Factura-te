# Factura-te

App (PWA) para generar facturas de alquiler en PDF desde el móvil. Funciona sin servidor: los perfiles se guardan solo en el teléfono.

## Publicar en GitHub Pages

1. Entra en https://github.com/new y crea un repositorio (por ejemplo `factura-te`). En el plan gratuito, GitHub Pages necesita que sea **Public**.
2. En el repositorio, pulsa **Add file → Upload files** y arrastra **todo el contenido** de esta carpeta (`index.html`, `manifest.webmanifest`, `sw.js` y las carpetas `css`, `js`, `icons`, `vendor`). Pulsa **Commit changes**.
3. Ve a **Settings → Pages**. En *Source* elige **Deploy from a branch**, rama **main** y carpeta **/ (root)**. Pulsa **Save**.
4. En uno o dos minutos la app estará en `https://TU-USUARIO.github.io/factura-te/`.

## Instalar en el móvil

- **iPhone (Safari):** abre la dirección, pulsa el botón Compartir y luego **Añadir a pantalla de inicio**.
- **Android (Chrome):** abre la dirección, menú ⋮ y **Instalar aplicación** (o *Añadir a pantalla de inicio*).

## Cargar los datos (una sola vez)

La app publicada no lleva datos personales. La primera vez que se abre la app ya instalada:

1. Pasa al móvil el archivo `datos-factura-te.json` (por WhatsApp o email) y guárdalo (en iPhone: *Guardar en Archivos*).
2. En la app, pulsa **Cargar archivo de datos** y elige ese archivo.

Hazlo desde la app instalada en la pantalla de inicio, no desde el navegador: en iPhone cada una guarda sus datos por separado. También puedes pulsar **Rellenar los datos a mano**.

**No subas `datos-factura-te.json` a GitHub.**

## Uso

1. Pulsa **Generar facturas**, elige el año y marca los meses.
2. Para cada factura: **Ver**, **Descargar** o **Enviar** (abre el menú de compartir del móvil: Mail, Gmail, WhatsApp…).
3. El número es `MMMM/AAAA` (0001 = enero) y la fecha, el día 1 de ese mes. En la descripción, `{mes}` y `{año}` se cambian solos.
4. En **Perfiles** (icono de persona) puedes crear más perfiles y cambiar todos los datos. También puedes guardar y restaurar una copia de seguridad.

## Actualizar la app

Sube los archivos nuevos al repositorio. Si cambias algo, sube también `sw.js` con el número de `CACHE` aumentado (por ejemplo `facturate-v2`) para que los móviles cojan la versión nueva.

Incluye jsPDF (licencia MIT, ver `vendor/jspdf-LICENSE.txt`).
