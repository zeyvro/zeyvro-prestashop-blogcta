# blogcta — CHANGELOG

## 1.3.1 - 2026-12-12

### Corregido (ES)
-  Guardia auto-upgrade para PS 8 y PS 9.0
- `upgrade/upgrade-1.3.1.php` invalida en OPcache solo los .php del módulo; no migra nada.

### Fixed (EN)
- Auto-upgrade guard for PS 8 and PS 9.0
- `upgrade/upgrade-1.3.1.php` invalidates in OPcache only the module's .php files; it migrates nothing.

## 1.3.0 - 2026-12-12

### Corregido (ES)
- Publicidad dinamica de Zeyvro en la pantalla del modulo (modulo gratis): panel con feed remoto de zeyvro.com y banner generico de reserva.
- `upgrade/upgrade-1.3.0.php` invalida en OPcache solo los .php del módulo; no migra nada.

### Fixed (EN)
- Zeyvro dynamic advertising on the module screen (free module): panel with the zeyvro.com remote feed and a generic fallback banner.
- `upgrade/upgrade-1.3.0.php` invalidates in OPcache only the module's .php files; it migrates nothing.

## 1.2.4 — 2026-12-12

### Cambiado (ES)
- **Aviso de instalación con el dominio.** Al instalar o actualizar, el módulo avisa a zeyvro.com con el dominio de la tienda, la versión del módulo y las de PrestaShop y PHP. Sin correo ni nombre de tienda. Se explica en el README.
- `upgrade/upgrade-1.2.4.php` solo manda el aviso; no migra nada.
- Fuera la lectura de una tabla de SensaBien (`zeyvro_stats_mega_builds`): los colores del CTA salen siempre del embudo y la búsqueda de posts ya no la une.
- Quitadas 2 traducciones antiguas del aviso que ya no existen en el código.

### Changed (EN)
- **Install notice with the domain.** On install or update, the module tells zeyvro.com the shop domain, the module version and the PrestaShop and PHP versions. No email or shop name. Explained in the README.
- `upgrade/upgrade-1.2.4.php` only sends the notice; it migrates nothing.

## v1.2.3 — 2026-09-10

### Fixed
- **Validator oficial, run 3762264.**
  - Requirements 1: `config.xml` `<displayName>` decía «Blog CTA &mdash; Insertar CTAs en posts» y `$this->displayName` es «Zeyvro Blog CTA». Alineado al del `.php`.
  - Optimizations 2: `hookDisplayBackOfficeHeader()` devolvía `<link>`/`<script>` como HTML crudo desde PHP. Movido a `views/templates/admin/bcta_header.tpl`; mismas variables `window.BlogCTA` (`ajaxUrl`, `token`, `imgBase`, `idPost`) y mismos ficheros CSS/JS.
  - Compatibility 1: `LinkCore::getImageLink()` recibía el id de imagen como `int` en `AdminBlogCtaAjaxController::formatProduct()`; se pasa como `string`.
- `upgrade/upgrade-1.2.3.php` (+ `upgrade/index.php`): sin cambios de esquema ni de datos.

## v1.2.2 — 2026-08-29

### Changed
- Declarado `ZV_LICENSE_TYPE = 'free'` en la clase principal (requisito fail-closed del empaquetador `build-module-zip.py`). Sin cambios de comportamiento.

## v1.2.1 — 2026-07-04

### Fixed
- config.xml `<name>` = `zeyvro_blogcta` (antes `blogcta`, no coincidía con `$this->name` ni con la carpeta). Regresión de la Tanda 2 de higiene (commit `fb98660`), rompía el install en las 3 versiones PS8/PS9 (matriz Docker 2026-07-04).
- Clase principal renombrada `ZeyvroBlogcta` → `Zeyvro_Blogcta` (preexistente, no era una regresión de hoy): PS8/PS9 exige que el nombre de la clase lleve el guion bajo del nombre del módulo (patrón oficial `Ps_Emailsubscription`, mismo fix aplicado en `zeyvro_admintweaks` v1.1.2). Sin este fix el módulo nunca instalaba, en ninguna versión.

## v1.2.0 — 2026-05-15

### Added
- Wrapper marker en los 4 generadores HTML (`genSingle`, `genGrid`, `genInline`, `genBanner`).
- Cada CTA insertado a partir de v3.1.0 lleva atributos:
  - `class="bcta-cta bcta-cta--{single|grid|inline|banner}"`
  - `data-bcta-type="{product|shop_category|blog_category|blog_post}"` (CSV si grid)
  - `data-bcta-style="{style}"`
  - `data-bcta-target-id="{id1,id2,...}"`
  - `data-bcta-count="N"`
  - `data-bcta-version="3.1.0"`
- Permite inventariar CTAs vía SQL:
  ```sql
  SELECT id_news, COUNT(*) AS ctas
  FROM pwuu_prestablog_news_lang
  WHERE content LIKE '%data-bcta-version=%'
  GROUP BY id_news;
  ```
- Permite contar por tipo:
  ```sql
  SELECT
    SUM(content LIKE '%bcta-cta--single%')   AS single,
    SUM(content LIKE '%bcta-cta--grid%')     AS grid,
    SUM(content LIKE '%bcta-cta--inline%')   AS inline_,
    SUM(content LIKE '%bcta-cta--banner%')   AS banner
  FROM pwuu_prestablog_news_lang;
  ```

### Changed
- JS plugin v3.0.0 → v3.1.0.
- Inner `margin` de los generadores movida al wrapper marker (preserva espaciado vertical original).

### Notes
- **CTAs insertados antes de v1.2.0 NO tienen marker** — invisibles a la query SQL anterior. Si hace falta inventariarlos retrospectivamente, usar firmas únicas:
  - `single`: `'border:2px solid'` + `'display:flex;align-items:center'`
  - `grid`: `'&#9733; Productos relacionados'`
  - `inline`: `'border-left:4px solid'`
  - `banner`: `'background:linear-gradient(135deg'`
- **Compatibilidad**: el HTML insertado sigue siendo 100% inline-styles, válido dentro de TinyMCE. Sin dependencia de CSS externo del módulo.

---

## v1.1.0 — Abril 2026

- 4 tipos de CTA: producto, categoría tienda, categoría blog, post blog.
- 4 estilos: Single / Grid / Inline / Banner.
- Modal 3 pasos (Estilo → Contenido → Configurar).
- Colores recomendados por post (cuando `zeyvro_stats` activo).
- Propuestas de copy automáticas para `blog_post`.
- Fix `_PS_BASE_URL_` sin slash final → URLs malformadas (`zeyvro.com/blog/...`).

## v1.0.0 — Marzo 2026

- Versión inicial. Plugin TinyMCE para insertar CTAs producto en posts.
