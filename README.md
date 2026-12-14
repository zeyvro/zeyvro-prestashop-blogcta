# Zeyvro Blog CTA

**Add conversion CTAs to PrestaShop blog posts**

PrestaShop 8 module by [Zeyvro](https://zeyvro.com).

## Installation

Download the ZIP from the [releases page](https://github.com/zeyvro/zeyvro-prestashop-blogcta/releases) and install via PrestaShop backoffice → Modules → Upload a module.

## Requirements

- PrestaShop 8.x
- PHP 8.1+

## License

MIT — see [LICENSE](LICENSE).

---

<!-- ZV-FICHA-MEDIDA:INI -->
## Ficha técnica — ✅ MEDIDA DEL CÓDIGO 2026-09-03

> Todo lo de esta sección sale de leer el código de la versión **1.2.2** en disco.
> Fichero principal: `zeyvro_blogcta.php`.

### Qué hace (respaldado por el código)

- Anade un boton a la barra de TinyMCE **del editor de PrestaBlog** para insertar CTAs de producto, de categoria de tienda y de categoria de blog con un clic (literal de `$this->description`).
- Se engancha a un unico hook, `displayBackOfficeHeader`, desde el que carga el plugin de TinyMCE.
- Las busquedas del modal van contra `AdminBlogCtaAjaxController`, que consulta directamente las tablas de PrestaBlog.
- El propio codigo documenta 7 bugs corregidos contra el esquema de PrestaBlog (cabecera del controlador): por ejemplo que `prestablog_news` no tiene columna `image`, o que `prestablog_categorie_lang` no tiene `actif_langue` ni `id_shop`.

### Hooks

| Hook registrado | Método que lo implementa |
|---|---|
| `displayBackOfficeHeader` | `hookDisplayBackOfficeHeader()` |

### Ajustes de configuración (nombre exacto de la clave)

| Clave `Configuration::` | Para qué |
|---|---|
| `(ninguna)` | **El modulo no usa ni una sola clave `Configuration::` propia.** Buscado en las 5 rutas. |

### Tablas de base de datos

- **No crea ninguna tabla.** Verificado: 0 sentencias CREATE o DROP en `.php` y `.sql` del modulo.
- Pero **lee tablas de terceros**: `prestablog_news`, `prestablog_news_lang`, `prestablog_categorie`, `prestablog_categorie_lang` - del modulo externo **PrestaBlog**, mas `product_lang`, `category_lang` e `image` del nucleo.
- 🟡 `zeyvro_stats_mega_builds` - **resto de SensaBien** por nomenclatura: tabla que el modulo **lee pero no crea**. **La dependencia es OPCIONAL y esta guardada**, medido 2026-09-03: la linea 285 hace `SHOW TABLES LIKE` con early-return si falta (linea 287), y los dos `LEFT JOIN` (lineas 349 y 391) van dentro de `if ($this->hasMegaBuildsTable())` (lineas 346 y 388). Ese metodo (lineas 309-319) memoiza en un `static $checked`, asi que el `SHOW TABLES` corre una sola vez por peticion. Sin la tabla el modulo **se degrada, no falla**: las consultas pierden las columnas `mb.funnel` y `mb.intent` (marcadores `%EXTRA_COLS%` / `%EXTRA_JOIN%` sin sustituir) y los colores de CTA devuelven `null`. Mismo patron defensivo que `producttabs`.

### Compatibilidad, licencia y motor de licencia

| Dato | Valor medido |
|---|---|
| `ps_versions_compliancy` | `'min' => '8.0.0', 'max' => _PS_VERSION_` |
| Licencia | ver cabecera del fichero principal |
| `ZV_LICENSE_TYPE` | `'free'` |
| `LICENSE_ENABLED` | **AUSENTE**, medido con las 3 evidencias: (1) no existe `const LICENSE_ENABLED`; (2) no existe metodo `licenseEnabled()`; (3) `find` de `*LicenseManager*` y `license_panel.tpl` en raiz, `classes/`, `controllers/`, `views/` y `sql/` -excluyendo `vendor/`, `_dist/` y `.git/`- no devuelve nada. Busqueda adicional de `lemonsqueezy|licenseKey|isLicensed|canManage`: 0 resultados. |
| Motor de licencia LemonSqueezy | **No** |
| `ZeyvroModuleTrait` | **No** usa el trait compartido |
| Tab en el menú Zeyvro | controlador AJAX `AdminBlogCtaAjaxController`, sin tab de menu |

### Estructura relevante

- `views/js/blogcta-plugin.js` - el plugin de TinyMCE
- `views/css/blogcta-modal.css` - el modal de seleccion
- `controllers/admin/AdminBlogCtaAjaxController.php` - endpoint AJAX de busqueda

### Afirmaciones que el código SÍ respalda

> Lista de contraste para auditar contenido de marketing. Si una afirmación no está aquí, el código no la respalda.

- Inserta CTAs de producto, categoria de tienda y categoria de blog desde el editor.
- Se integra en TinyMCE via `displayBackOfficeHeader`.
- **Depende de PrestaBlog**: sin ese modulo de terceros no tiene de donde leer.
- **Degrada con elegancia** si falta `zeyvro_stats_mega_builds`: comprueba con `SHOW TABLES LIKE` (memoizado) y sigue operando sin las columnas extra. Dependencia opcional, no dura.
- No crea tablas ni usa claves de configuracion propias.
- **Sin motor de licencia** (las 3 evidencias).

### No deducible del código

- Por que la tabla se llama `zeyvro_stats_*` y no `zeyvro_blogcta_*`: el nombre pertenece a otro dominio. Quien la crea, y si esta poblada, no es deducible desde este modulo.
- Cifras de conversion de los CTAs insertados: el modulo **inserta** el CTA, no mide clics.
<!-- ZV-FICHA-MEDIDA:FIN -->

## Aviso de instalación / Install notice

**ES.** Al instalar o actualizar el módulo, se envía a zeyvro.com el dominio de la tienda, la versión del módulo y las versiones de PrestaShop y PHP, para saber dónde se usan nuestros módulos y qué versiones mantener. No se envía ningún correo ni dato personal, y no se avisa desde dominios locales o de pruebas. Responsable: Zeyvro (zeyvro.com). Base legal: interés legítimo (RGPD art. 6.1.f). Puedes oponerte escribiendo a admin@zeyvro.com.

**EN.** When the module is installed or updated, it sends to zeyvro.com the shop domain, the module version and the PrestaShop and PHP versions, to know where our modules are used and which versions to support. No email or personal data is sent, and local or test domains are not reported. Controller: Zeyvro (zeyvro.com). Legal basis: legitimate interest (GDPR art. 6.1.f). You can object by writing to admin@zeyvro.com.

<!-- zeyvro-links-2026-12 -->
## Made by Zeyvro

- PrestaShop fixes, audits and paid modules (SEO Redirect 301, Merchandiser, Smart Search): [zeyvro.com](https://zeyvro.com/)
- Who builds and supports this module: [Alex, Zeyvro](https://zeyvro.com/en/about-alex/) · Support: hola@zeyvro.com
