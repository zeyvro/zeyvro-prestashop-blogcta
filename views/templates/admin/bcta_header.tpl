{*
 * @author    Zeyvro <admin@zeyvro.com>
 * @copyright 2026 Zeyvro
 * @license   https://opensource.org/licenses/MIT  MIT License
 *}
<link rel="stylesheet" href="{$bcta_css_url|escape:'html':'UTF-8'}">
<script>
window.BlogCTA = {ldelim}
  ajaxUrl:  '{$bcta_ajax_url|escape:'javascript':'UTF-8'}',
  token:    '{$bcta_token_url|escape:'javascript':'UTF-8'}',
  imgBase:  '{$bcta_img_base|escape:'javascript':'UTF-8'}',
  idPost:   {$bcta_id_post|intval}
{rdelim};
</script>
<script src="{$bcta_js_url|escape:'html':'UTF-8'}" defer></script>
