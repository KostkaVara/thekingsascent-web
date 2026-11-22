# Ranuras para imagenes generadas (ChatGPT)

Coloca aqui los `.webp` con estos nombres exactos y ejecuta `python web/build_pages.py && python web/build_devlog.py`.
El generador detecta que archivos existen y los declara como variables CSS (`--g-<nombre>`) y clases en `<html>` (`g-<nombre>`).
Si un archivo NO existe, la web usa el arte del juego o dibujo CSS (sin 404 ni errores de consola). Peso recomendado: <200 KB cada una (WebP, calidad ~80).
Estilo: pixel art oscuro del Taller (madera, luz ambar, luna azul, lacre); sin texto incrustado.

| Archivo | Tamano recomendado | Donde se usa | Fallback |
|---|---|---|---|
| `hero_alt.webp` | 1920x1080 (16:9; el centro-izquierda queda bajo el titulo) | Portada: sustituye la escena animada del Taller (se ocultan capas, piezas y polvo; cubre el recuadro `.scene`) | Escena del Taller con capas animadas |
| `og.webp` | 1200x630 | `og:image` de todas las paginas (redes sociales). Algunas redes no leen WebP: si fallan, exportar tambien `og-default.png` | `assets/og-default.png` (recorte del Taller) |
| `seccion_jardin.webp` | 1920x800 (se recorta con `cover`; oscuro en bordes) | Fondo de la seccion «The Garden» de la portada | `assets/scene/jardin.webp` (suelo del Jardin del juego) |
| `seccion_archivo.webp` | 1600x900 | Fondo tras la hoja de la newsletter (bloque «Get the Archivo») en todas las paginas | Sin imagen (madera) |
| `seccion_mapa.webp` | 1200x600 | Suelo del panel del mapa de progreso (portada y roadmap) | `assets/map/suelo_jardin.webp` |
| `textura_papel.webp` | 512x512 mosaico sin costuras, tono papel envejecido claro | Hojas del Archivo, fichas del Bestiario, devlog, privacidad, dialogos | Ruido SVG en CSS |
| `sello_lacre.webp` | 256x256 con fondo transparente (WebP con alfa) | Boton de envio del formulario y sello del pie | Sello de lacre dibujado en CSS |
| `divisor.webp` | 1200x48, centrado, fondo transparente | Separadores entre secciones de la portada | Linea con ficha de ajedrez en CSS |
