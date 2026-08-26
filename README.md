# Lumina Dev

Sitio del estudio. HTML, CSS y JavaScript planos — sin build, sin dependencias
de npm. Se sirve tal cual desde cualquier hosting estático.

```
index.html          Página principal
styles.css          Tokens de diseño + todo el CSS del sitio
script.js           Scroll, animación (GSAP/Lenis), formulario
assets/             Vídeo del hero (webm + mp4) y póster
prototipos/         Cinco prototipos navegables (?tipo=corporativa|ecommerce|blog|portafolio|landing)
robots.txt
```

## Correr en local

Hace falta un servidor: `script.js` usa `fetch` y las rutas de `assets/` son
relativas, así que `file://` no sirve.

```bash
python3 -m http.server 8000
# http://localhost:8000
```

## Decisiones que conviene no deshacer sin querer

**El vídeo del hero no se precarga.** El `<video>` lleva `preload="none"` y
sin `autoplay`; `script.js` lo arranca después del evento `load`, y no lo pide
en absoluto bajo `prefers-reduced-motion` o `Save-Data`. Lo que se precarga es
`assets/hero-poster.jpg` (30 KB), que es el LCP. Volver a poner
`<link rel="preload" as="video">` reintroduce ~2.6 MB en la ruta crítica,
porque el preload apuntaba al `.mp4` mientras el navegador elegía el `.webm`
y acababa descargando los dos.

**Los colores de texto están medidos, no elegidos a ojo.** Cada token de
`:root` con texto lleva su ratio de contraste WCAG en un comentario. El mínimo
es 4.5:1. `--lime` (#d9fb55) sólo funciona sobre fondo oscuro; sobre fondo
claro se usa `--lime-ink` (#5a681a), que es la misma señal de marca legible.

**El piso tipográfico es 12 px** para cualquier texto que lleve contenido.
11 px queda reservado a etiquetas mono en mayúsculas con tracking.

**No hay testimonios.** La sección de prueba (`.proof-section`) afirma sólo
cosas verificables desde la propia página. Si algún día hay citas reales de
clientes, van con nombre y permiso; citas de ejemplo presentadas como reales
cuestan más credibilidad de la que suman.

## Pendientes

- **Dominio.** Hay un bloque comentado en el `<head>` de `index.html` con el
  `canonical`, el `og:url` y el `og:image` absoluto. Al publicar, reemplaza
  `https://TU-DOMINIO.com` ahí y descomenta la línea `Sitemap:` de `robots.txt`.
  Es el único sitio del proyecto que depende del dominio.
- **SRI en los CDNs.** GSAP, ScrollTrigger y Lenis se cargan desde cdnjs y
  unpkg sin `integrity`. Conviene añadirlo. Además `lenis@1` es un rango
  flotante: cualquier release menor entra sola. Fijar la versión exacta y
  calcular el hash:
  `curl -s <url> | openssl dgst -sha384 -binary | openssl base64 -A`
- **Vídeo del hero.** 1.4 MB (mp4) / 1.2 MB (webm) para un bucle ambiental.
  Recodificar a ~600 KB o recortar la duración se nota, aunque ya no bloquee
  la carga.

## Herramientas de Claude Code en este repo

`.claude/settings.json` y `.mcp.json` declaran plugins y un servidor MCP que se
cargan automaticamente al abrir este repo con Claude Code. No hay nada
vendorizado: son referencias a repos externos que Claude clona en su cache.

| Que | Origen | Aporta |
|---|---|---|
| `refero` | [referodesign/refero_skill](https://github.com/referodesign/refero_skill) | Skill `refero-design` + MCP de investigacion de interfaces reales |
| `taste-skill` | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | 13 skills de direccion visual (brutalist, minimalist, soft, redesign, stitch, brandkit, image-to-code...) |

### El token de Refero

`.mcp.json` referencia `${REFERO_API_KEY}`; el token **no** esta en el repo.
Exportalo en tu shell antes de abrir Claude Code:

```bash
export REFERO_API_KEY="tu-token"   # en ~/.zshrc o ~/.bashrc
```

Sin la variable el MCP no autentica, pero la skill `refero-design` sigue
funcionando: esta escrita para operar tambien sin las herramientas MCP.
