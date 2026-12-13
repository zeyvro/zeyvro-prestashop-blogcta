<?php
/**
 * @author    Zeyvro <admin@zeyvro.com>
 * @copyright 2026 Zeyvro
 * @license   https://opensource.org/licenses/MIT  MIT License
 *
 * Module: zeyvro_blogcta v1.2.0
 * Descripción: Plugin TinyMCE para insertar CTAs de producto, categorías de tienda,
 *              categorías de blog y posts de PrestaBlog. 4 estilos (Single/Grid/Inline/Banner).
 *              Búsqueda AJAX, colores recomendados por post, propuestas de copy.
 * Compatible: PrestaShop 8.x + PrestaBlog 5.x
 *
 * v1.2.0 (2026-05-15) — Marker HTML inventariable:
 *   - Wrapper <div class="bcta-cta bcta-cta--{style}" data-bcta-* > en los 4 generadores
 *   - Permite SQL: SELECT id FROM prestablog_news_lang WHERE content LIKE '%data-bcta-type=%'
 *   - data-bcta-version="3.1.0" identifica CTAs insertados con la nueva versión
 */
if (!defined('_PS_VERSION_')) {
    exit;
}
require_once __DIR__ . '/classes/ZeyvroPhoneHome.php';
require_once __DIR__ . '/classes/ZeyvroModuleTrait.php';

class Zeyvro_Blogcta extends Module
{
    use ZeyvroModuleTrait;

    public const ZV_LICENSE_TYPE = 'free';
    public const ZV_ADS_VARIANT = 'free';
    public const ZV_TAB_CLASS = 'AdminZeyvroBlogcta';
    public const ZV_TAB_NAME = 'Blog CTA';
    public const ZV_TAB_ICON = 'call_to_action';
    public const ZV_SCHEMA_TABV = 'A';
    public const ZV_SCHEMA_KEY = 'ZEYVROBLOGCTA_TABV';

    public function __construct()
    {
        $this->name = 'zeyvro_blogcta';
        $this->tab = 'administration';
        $this->version = '1.3.0';
        $this->author = 'Zeyvro';
        $this->need_instance = 0;
        $this->ps_versions_compliancy = ['min' => '8.0.0', 'max' => '9.2.1'];
        $this->bootstrap = true;

        parent::__construct();

        $this->displayName = $this->l('Zeyvro Blog CTA');
        $this->description = $this->l('Adds a TinyMCE button to the PrestaBlog editor for inserting product, store category and blog category CTAs with one click.');
    }

    public function install(): bool
    {
        $ok = parent::install()
            && $this->registerHook('displayBackOfficeHeader');
        if ($ok) {
            // lista 1 (#670): aviso con dominio y versiones; nunca hace fallar la instalación.
            (new ZeyvroPhoneHome($this, $this->context))->sendInstallNotice('install');
        }

        return $ok;
    }

    public function uninstall(): bool
    {
        return parent::uninstall();
    }

    /* -----------------------------------------------------------------------
     * HOOK: inyectar el plugin TinyMCE en el backoffice
     * --------------------------------------------------------------------- */

    public function hookDisplayBackOfficeHeader(): string
    {
        // Solo en páginas de PrestaBlog (edición de posts)
        // No leer el parámetro reservado "controller" del BO: el shim de
        // compatibilidad de zyadmin/index.php rompe el dispatch AJAX (check 39).
        $configure = Tools::getValue('configure');
        $module = Tools::getValue('module');
        $requestUri = strtolower($_SERVER['REQUEST_URI'] ?? '');

        $isPrestaBlog = (
            str_contains($requestUri, 'prestablog')
            || str_contains($requestUri, 'news')
            || $configure === 'prestablog'
            || $module === 'prestablog'
        );

        if (!$isPrestaBlog) {
            return '';
        }

        $ajaxUrl = $this->context->link->getAdminLink('AdminBlogCtaAjax');
        $tokenUrl = $this->context->link->getAdminLink('AdminBlogCtaAjax', true);

        // Detectar id_post del post que se está editando
        $idPost = (int) Tools::getValue('id_prestablog_news', 0);
        if (!$idPost) {
            $idPost = (int) Tools::getValue('id', 0);
        }

        // El HTML vive en una plantilla Smarty: el Validator oficial marca en
        // Optimizations cualquier HTML devuelto desde PHP.
        $this->context->smarty->assign([
            'bcta_css_url' => $this->_path . 'views/css/blogcta-modal.css',
            'bcta_js_url' => $this->_path . 'views/js/blogcta-plugin.js',
            'bcta_ajax_url' => $ajaxUrl,
            'bcta_token_url' => $tokenUrl,
            'bcta_img_base' => _PS_BASE_URL_ . _THEME_PROD_DIR_,
            'bcta_id_post' => $idPost,
        ]);

        return $this->context->smarty->fetch($this->local_path . 'views/templates/admin/bcta_header.tpl');
    }

    /* -----------------------------------------------------------------------
     * CONFIG PAGE (vacía — el módulo no necesita configuración)
     * --------------------------------------------------------------------- */

    public function getContent(): string
    {
        // v1.3.0 — panel de publicidad dinamica de Zeyvro (modulo gratis): feed remoto con fallback generico.
        return $this->display(__FILE__, 'views/templates/admin/info.tpl') . $this->renderZeyvroAds();
    }
}
