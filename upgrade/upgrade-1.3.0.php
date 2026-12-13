<?php
/**
 * Zeyvro PrestaShop Module
 *
 * @author    Zeyvro <admin@zeyvro.com>
 * @copyright 2026 Zeyvro
 * @license   https://opensource.org/licenses/MIT  MIT License
 */
if (!defined('_PS_VERSION_')) {
    exit;
}

/**
 * v1.3.0 - Publicidad dinamica de Zeyvro en la pantalla del modulo (modulo gratis): panel con feed remoto de zeyvro.com y banner generico de reserva.
 *
 * Sin cambios de esquema. Invalida en OPcache solo los .php del propio modulo, para que la siguiente
 * peticion sirva ya la clase principal nueva. NUNCA opcache_reset(). Si no puede, lo anota en el log
 * de PrestaShop y la actualizacion sigue. Idempotente.
 */
function upgrade_module_1_3_0($module)
{
    if (filter_var(ini_get('opcache.enable'), FILTER_VALIDATE_BOOLEAN)) {
        $ok = function_exists('opcache_invalidate');
        if ($ok) {
            try {
                $files = new RecursiveIteratorIterator(
                    new RecursiveDirectoryIterator(_PS_MODULE_DIR_ . 'zeyvro_blogcta/', FilesystemIterator::SKIP_DOTS)
                );
                foreach ($files as $file) {
                    if ($file->isFile() && strtolower($file->getExtension()) === 'php'
                        && !@opcache_invalidate($file->getPathname(), true)
                    ) {
                        $ok = false;
                    }
                }
            } catch (Throwable $e) {
                $ok = false;
            }
        }
        if (!$ok) {
            PrestaShopLogger::addLog(
                'zeyvro_blogcta upgrade 1.3.0: OPcache not invalidated, the server may still serve the old code',
                2, null, 'ZeyvroBlogcta', 0, true
            );
        }
    }

    return true;
}
