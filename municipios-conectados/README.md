# Avance Municipios Conectados 2026 · Región de Coquimbo

Panel público con el avance de los municipios en ClaveÚnica, FirmaGob, DocDigital, PISEE y SIMPLE,
y el historial de atenciones. Los datos se leen en vivo de la planilla **Base LTD HAB 2026**
(hojas `Base` y `Atenciones`).

La planilla **sigue siendo privada**. Un Apps Script la lee con tu cuenta y publica solo un resumen
de avance de la Región 4, sin nombres, correos, teléfonos, enlaces de reunión, actas ni observaciones.

## Puesta en marcha (una sola vez, unos 3 minutos)

1. Entra a <https://script.google.com> → **Nuevo proyecto**. Ponle de nombre `API panel Municipios Conectados`.
2. Borra lo que trae y pega el contenido de [`apps-script/Codigo.gs`](apps-script/Codigo.gs).
3. Arriba, elige la función **`probar`** y pulsa **Ejecutar**. Acepta los permisos (lectura de Hojas de cálculo).
   En el registro debería aparecer `15 municipios, N atenciones`.
4. **Implementar → Nueva implementación** → tipo **Aplicación web**:
   - *Ejecutar como*: **Yo**
   - *Quién tiene acceso*: **Cualquier persona**
5. Copia la URL que termina en `/exec` y pégala en [`config.js`](config.js):
   ```js
   window.MC_API_URL = "https://script.google.com/macros/s/XXXX/exec";
   ```

Listo: <https://angelleiva-dev.github.io/municipios-conectados/>

## Cómo se mantiene al día

- Cualquier cambio en la planilla aparece en el panel en **máximo 5 minutos** (caché del script).
- Cada día que alguien abre el panel, el script guarda una "foto" del avance (en las propiedades del
  script, no en la planilla). Con eso se dibuja la **evolución del avance** en el tiempo.
- Si cambias el código del script: **Implementar → Gestionar implementaciones → editar → Versión nueva**
  (así la URL no cambia).
- Para otra región, cambia `REGION` en el script.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | El panel (HTML + JS sin dependencias) |
| `config.js` | URL de la API |
| `apps-script/Codigo.gs` | Código del Apps Script que lee la planilla |

Si el script no encuentra una columna (por ejemplo, si se renombra un encabezado), la página muestra un
error con el nombre de la columna que falta.
