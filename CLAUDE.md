# CLAUDE.md — zeyvro_blogcta

> Cascada: `C:\Dev\CLAUDE.md` → `C:\Dev\zeyvro\CLAUDE.md` → este archivo.

## Función

Añade un botón TinyMCE al editor de PrestaBlog para insertar CTAs (Call-To-Action) de productos, categorías de tienda y categorías de blog con un clic. Soporta 4 estilos: Single, Grid, Inline y Banner. Incluye búsqueda AJAX, recomendaciones de color y sugerencias de copy.

Módulo interno — instalado en SensaBien, pendiente decidir si publicar.

## Datos técnicos

| Campo | Valor |
|-------|-------|
| Nombre módulo | `zeyvro_blogcta` |
| Versión | v1.2.0 |
| Git remote | `https://github.com/zeyvro/zeyvro-prestashop-blogcta` |
| Org GitHub | `zeyvro` (PRIVATE — interno SensaBien, decidir si publicar) |
| Tablas BD | Ninguna |

## Hooks registrados

| Hook | Qué hace |
|------|----------|
| `displayBackOfficeHeader` | Inyecta el botón TinyMCE y los assets del modal CTA en el BO |

## Estructura de ficheros

```
zeyvro_blogcta/
├── zeyvro_blogcta.php                   clase principal
├── controllers/admin/AdminBlogCtaAjax.php   AJAX para búsqueda de productos/categorías
├── views/css/blogcta-modal.css
└── views/js/blogcta-plugin.js           plugin TinyMCE + lógica modal
```

## Notas

- Depende de PrestaBlog estar instalado — el botón solo aparece en el editor de posts del blog.
- Sin tablas BD — el HTML del CTA se guarda inline en el contenido del post.
- Si el botón no aparece en TinyMCE: verificar que PrestaBlog está activo y el hook `displayBackOfficeHeader` registrado.
- Repo PRIVATE — decidir si publicar como FREE o mantener interno.
