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
        $this->version = '1.3.1';
        $this->author = 'Zeyvro';
        $this->need_instance = 0;
        $this->ps_versions_compliancy = ['min' => '8.0.0', 'max' => '9.2.1'];
        $this->bootstrap = true;

        parent::__construct();

        $this->displayName = $this->l('Zeyvro Blog CTA');
        $this->description = $this->l('Adds a TinyMCE button to the PrestaBlog editor for inserting product, store category and blog category CTAs with one click.');

        // §7.1 — Auto-upgrade al cargar el BO (PS 8 y PS 9.0.0 no aplican upgrade/*.php al subir el ZIP)
        if (defined('_PS_ADMIN_DIR_') && !defined('ZEYVROBLOGCTA_UPGRADING')) {
            $this->runAutoUpgrade();
        }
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

    // ─── AUTO-UPGRADE §7.1 ───────────────────────────────────────────────────

    private function runAutoUpgrade(): void
    {
        // PS 9.1+ aplica los upgrade/*.php al subir el ZIP; PS 8 y PS 9.0.0 no. En la gestión de módulos
        // del BO el core ya los corre (adelantarlos ahí da status=false en PS 9.1), así que ahí se omite.
        if (self::isModuleManagerRequest()) {
            return;
        }

        try {
            $installed = (string) Configuration::get('ZEYVROBLOGCTA_VERSION');
            if (!$installed || !preg_match('/^\d+\.\d+\.\d+$/', $installed)) {
                $installed = (string) Db::getInstance()->getValue(
                    'SELECT `version` FROM `' . _DB_PREFIX_ . 'module`
                     WHERE `name` = "zeyvro_blogcta"'
                );
            }
            if (!$installed || !preg_match('/^\d+\.\d+\.\d+$/', $installed)) {
                return;
            }
            $xmlPath = dirname(__FILE__) . '/config.xml';
            if (!file_exists($xmlPath)) {
                return;
            }
            $xml = @simplexml_load_file($xmlPath);
            if (!$xml) {
                return;
            }
            $target = (string) $xml->version;
            if (!preg_match('/^\d+\.\d+\.\d+$/', $target)) {
                return;
            }
            if (version_compare($installed, $target, '>=')) {
                return;
            }
            define('ZEYVROBLOGCTA_UPGRADING', true);
            $scripts = glob(dirname(__FILE__) . '/upgrade/upgrade-*.php');
            if ($scripts) {
                usort($scripts, function ($a, $b) {
                    $va = preg_replace('/.*upgrade-(.+)\.php$/', '$1', $a);
                    $vb = preg_replace('/.*upgrade-(.+)\.php$/', '$1', $b);

                    return version_compare($va, $vb);
                });
                foreach ($scripts as $script) {
                    $sv = preg_replace('/.*upgrade-(.+)\.php$/', '$1', $script);
                    if (version_compare($sv, $installed, '>') && version_compare($sv, $target, '<=')) {
                        include_once $script;
                        $fn = 'upgrade_module_' . str_replace('.', '_', $sv);
                        if (function_exists($fn) && !$fn($this)) {
                            PrestaShopLogger::addLog(
                                'zeyvro_blogcta: upgrade script ' . $sv . ' failed',
                                3, null, 'zeyvroblogcta', 0, true
                            );

                            return;
                        }
                    }
                }
            }
            Configuration::updateValue('ZEYVROBLOGCTA_VERSION', $target);
            Db::getInstance()->execute(
                'UPDATE `' . _DB_PREFIX_ . 'module` SET `version` = "' . pSQL($target) . '"
                 WHERE `name` = "zeyvro_blogcta"'
            );
            $this->clearAllCaches();
        } catch (Throwable $t) {
            PrestaShopLogger::addLog(
                'zeyvro_blogcta auto-upgrade error: ' . $t->getMessage(),
                3, null, 'zeyvroblogcta', 0, true
            );
        }
    }

    /**
     * true = la petición actual es la gestión de módulos del BO (/improve/modules/…), donde
     * ModuleManager ya ejecuta los upgrade/*.php.
     */
    private static function isModuleManagerRequest(): bool
    {
        $uri = isset($_SERVER['REQUEST_URI']) ? (string) $_SERVER['REQUEST_URI'] : '';

        return strpos($uri, '/improve/modules/') !== false;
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
