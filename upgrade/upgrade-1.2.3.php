<?php
/**
 * @author    Zeyvro <admin@zeyvro.com>
 * @copyright 2026 Zeyvro
 * @license   https://opensource.org/licenses/MIT  MIT License
 */
if (!defined('_PS_VERSION_')) {
    exit;
}

/**
 * v1.2.3 — Hallazgos del Validator oficial (run 3762264). Sin cambios de
 * esquema ni de datos: el modulo no tiene tablas ni configuracion propia.
 * Existe para que el motor de upgrade de PS selle la version. Idempotente.
 */
function upgrade_module_1_2_3($module)
{
    return true;
}
