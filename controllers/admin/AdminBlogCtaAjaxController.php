<?php
/**
 * @author    Zeyvro <admin@zeyvro.com>
 * @copyright 2026 Zeyvro
 * @license   https://opensource.org/licenses/MIT  MIT License
 *
 * AdminBlogCtaAjaxController v1.1.3
 * FIXES:
 *  - [BUG #1] searchBlogCategories(): $idShop no declarada
 *  - [BUG #2] getBlogCategory(): $idShop no declarada
 *  - [BUG #3] n.image no existe en prestablog_news → eliminada
 *  - [BUG #4] prestablog_news_lang: filtrar por actif_langue = 1
 *  - [BUG #5] LEFT JOIN zeyvro_stats protegido si tabla no existe
 *  - [BUG #6] try/catch global → siempre JSON, nunca 500 silencioso
 *  - [BUG #7] searchBlogCategories: prestablog_categorie_lang no tiene actif_langue ni id_shop
 *             eliminados esos filtros inexistentes. parent > 0 mantenido.
 */
if (!defined('_PS_VERSION_')) {
    exit;
}

class AdminBlogCtaAjaxController extends ModuleAdminController
{
    public function __construct()
    {
        parent::__construct();
        $this->ajax = true;
    }

    public function initContent(): void
    {
        $action = Tools::getValue('action');
        header('Content-Type: application/json; charset=utf-8');
        try {
            switch ($action) {
                case 'search_product':  case 'search': echo json_encode($this->searchProducts());
                    break;
                case 'search_category':                echo json_encode($this->searchShopCategories());
                    break;
                case 'search_blog_cat':                echo json_encode($this->searchBlogCategories());
                    break;
                case 'get_product':     case 'get':    echo json_encode($this->getProduct());
                    break;
                case 'get_category':                   echo json_encode($this->getShopCategory());
                    break;
                case 'get_blog_cat':                   echo json_encode($this->getBlogCategory());
                    break;
                case 'get_cta_colors':                 echo json_encode($this->getCtaColors());
                    break;
                case 'search_blog_post':               echo json_encode($this->searchBlogPosts());
                    break;
                case 'get_blog_post':                  echo json_encode($this->getBlogPost());
                    break;
                default: echo json_encode(['error' => 'Unknown action: ' . $action]);
            }
        } catch (Throwable $e) {
            echo json_encode([
                'error' => $e->getMessage(),
                'file' => basename($e->getFile()),
                'line' => $e->getLine(),
            ]);
        }
        exit;
    }

    // ── PRODUCTOS ──────────────────────────────────────────────────────────

    private function searchProducts(): array
    {
        $q = pSQL(trim(Tools::getValue('q', '')));
        if (strlen($q) < 2) {
            return ['items' => []];
        }
        $idLang = (int) $this->context->language->id;
        $idShop = (int) $this->context->shop->id;

        $rows = Db::getInstance()->executeS('
            SELECT p.id_product, pl.name, p.price, p.reference, p.quantity, i.id_image
            FROM `' . _DB_PREFIX_ . 'product` p
            INNER JOIN `' . _DB_PREFIX_ . "product_lang` pl
                ON pl.id_product = p.id_product AND pl.id_lang = {$idLang} AND pl.id_shop = {$idShop}
            LEFT JOIN `" . _DB_PREFIX_ . "image` i ON i.id_product = p.id_product AND i.cover = 1
            WHERE p.active = 1 AND pl.name LIKE '%{$q}%'
            GROUP BY p.id_product ORDER BY p.id_product DESC LIMIT 8
        ");

        return ['items' => array_map(fn ($r) => $this->formatProduct($r, $idLang, $idShop), $rows ?: [])];
    }

    private function getProduct(): array
    {
        $id = (int) Tools::getValue('id');
        if ($id <= 0) {
            return ['error' => 'Invalid ID'];
        }
        $idLang = (int) $this->context->language->id;
        $idShop = (int) $this->context->shop->id;
        $row = Db::getInstance()->getRow('
            SELECT p.id_product, pl.name, p.price, p.reference, p.quantity, i.id_image
            FROM `' . _DB_PREFIX_ . 'product` p
            INNER JOIN `' . _DB_PREFIX_ . "product_lang` pl
                ON pl.id_product = p.id_product AND pl.id_lang = {$idLang} AND pl.id_shop = {$idShop}
            LEFT JOIN `" . _DB_PREFIX_ . "image` i ON i.id_product = p.id_product AND i.cover = 1
            WHERE p.id_product = {$id} AND p.active = 1
        ");

        return $row ? ['item' => $this->formatProduct($row, $idLang, $idShop)] : ['error' => 'Not found'];
    }

    private function formatProduct(array $row, int $idLang, int $idShop): array
    {
        $product = new Product((int) $row['id_product'], false, $idLang, $idShop);
        $imageUrl = '';
        if (!empty($row['id_image'])) {
            $imageUrl = $this->context->link->getImageLink($product->link_rewrite, (string) (int) $row['id_image'], 'home_default');
        }
        $price = Product::getPriceStatic((int) $row['id_product'], true, null, 2);

        return [
            'type' => 'product',
            'id' => (int) $row['id_product'],
            'name' => $row['name'],
            'price' => number_format($price, 2, ',', '.') . ' EUR',
            'priceRaw' => $price,
            'image' => $imageUrl,
            'url' => $this->context->link->getProductLink($product),
            'ref' => $row['reference'] ?? '',
            'stock' => (int) ($row['quantity'] ?? 0) > 0,
            'badge' => 'Producto',
        ];
    }

    // ── CATEGORÍAS TIENDA ──────────────────────────────────────────────────

    private function searchShopCategories(): array
    {
        $q = pSQL(trim(Tools::getValue('q', '')));
        if (strlen($q) < 2) {
            return ['items' => []];
        }
        $idLang = (int) $this->context->language->id;
        $idShop = (int) $this->context->shop->id;

        $rows = Db::getInstance()->executeS('
            SELECT c.id_category, cl.name, cl.description, cl.link_rewrite
            FROM `' . _DB_PREFIX_ . 'category` c
            INNER JOIN `' . _DB_PREFIX_ . "category_lang` cl
                ON cl.id_category = c.id_category AND cl.id_lang = {$idLang} AND cl.id_shop = {$idShop}
            WHERE c.active = 1 AND c.id_parent > 0 AND cl.name LIKE '%{$q}%'
            GROUP BY c.id_category ORDER BY c.id_category DESC LIMIT 8
        ");

        return ['items' => array_map(fn ($r) => $this->formatShopCategory($r, $idLang, $idShop), $rows ?: [])];
    }

    private function getShopCategory(): array
    {
        $id = (int) Tools::getValue('id');
        if ($id <= 0) {
            return ['error' => 'Invalid ID'];
        }
        $idLang = (int) $this->context->language->id;
        $idShop = (int) $this->context->shop->id;
        $row = Db::getInstance()->getRow('
            SELECT c.id_category, cl.name, cl.description, cl.link_rewrite
            FROM `' . _DB_PREFIX_ . 'category` c
            INNER JOIN `' . _DB_PREFIX_ . "category_lang` cl
                ON cl.id_category = c.id_category AND cl.id_lang = {$idLang} AND cl.id_shop = {$idShop}
            WHERE c.id_category = {$id} AND c.active = 1
        ");

        return $row ? ['item' => $this->formatShopCategory($row, $idLang, $idShop)] : ['error' => 'Not found'];
    }

    private function formatShopCategory(array $row, int $idLang, int $idShop): array
    {
        $cat = new Category((int) $row['id_category'], $idLang, $idShop);
        $imageUrl = '';
        $imgPath = _PS_CAT_IMG_DIR_ . $row['id_category'] . '.jpg';
        if (file_exists($imgPath)) {
            $imageUrl = _PS_BASE_URL_ . _THEME_CAT_DIR_ . $row['id_category'] . '.jpg';
        }

        return [
            'type' => 'shop_category',
            'id' => (int) $row['id_category'],
            'name' => $row['name'],
            'desc' => strip_tags(substr($row['description'] ?? '', 0, 100)),
            'image' => $imageUrl,
            'url' => $this->context->link->getCategoryLink($cat),
            'badge' => 'Categoria tienda',
        ];
    }

    // ── CATEGORÍAS BLOG (PrestaBlog) ───────────────────────────────────────
    // Estructura real de la BD:
    //   prestablog_categorie:      id_prestablog_categorie, id_shop, actif, parent, position
    //   prestablog_categorie_lang: id_prestablog_categorie, id_lang, title, link_rewrite, description
    //   → NO existe actif_langue en _lang, NO existe id_shop en _lang

    private function searchBlogCategories(): array
    {
        $q = pSQL(trim(Tools::getValue('q', '')));
        if (strlen($q) < 2) {
            return ['items' => []];
        }
        $idLang = (int) $this->context->language->id;
        $idShop = (int) $this->context->shop->id; // FIX #1: declarada

        // FIX #7: eliminados filtros inexistentes (actif_langue, id_shop en _lang)
        //         id_shop se filtra en la tabla principal c.id_shop
        //         parent > 0 para excluir la raíz
        $rows = Db::getInstance()->executeS('
            SELECT c.id_prestablog_categorie, cl.title, cl.link_rewrite, cl.description
            FROM `' . _DB_PREFIX_ . 'prestablog_categorie` c
            INNER JOIN `' . _DB_PREFIX_ . "prestablog_categorie_lang` cl
                ON cl.id_prestablog_categorie = c.id_prestablog_categorie
               AND cl.id_lang = {$idLang}
            WHERE c.actif = 1
              AND c.id_shop = {$idShop}
              AND cl.link_rewrite != 'blog'
              AND cl.title LIKE '%{$q}%'
            ORDER BY c.position ASC
            LIMIT 8
        ");

        return ['items' => array_map(fn ($r) => $this->formatBlogCategory($r), $rows ?: [])];
    }

    private function getBlogCategory(): array
    {
        $id = (int) Tools::getValue('id');
        if ($id <= 0) {
            return ['error' => 'Invalid ID'];
        }
        $idLang = (int) $this->context->language->id;
        $idShop = (int) $this->context->shop->id; // FIX #2: declarada

        $row = Db::getInstance()->getRow('
            SELECT c.id_prestablog_categorie, cl.title, cl.link_rewrite, cl.description
            FROM `' . _DB_PREFIX_ . 'prestablog_categorie` c
            INNER JOIN `' . _DB_PREFIX_ . "prestablog_categorie_lang` cl
                ON cl.id_prestablog_categorie = c.id_prestablog_categorie
               AND cl.id_lang = {$idLang}
            WHERE c.id_prestablog_categorie = {$id}
              AND c.actif = 1
              AND c.id_shop = {$idShop}
        ");

        return $row ? ['item' => $this->formatBlogCategory($row)] : ['error' => 'Not found'];
    }

    private function formatBlogCategory(array $row): array
    {
        $id = (int) $row['id_prestablog_categorie'];
        $linkRewrite = $row['link_rewrite'] ?? '';
        // F7: key correcta de PrestaBlog (PRESTABLOG_URL no existe — es prestablog_urlblog)
        $blogBase = rtrim(Configuration::get('prestablog_urlblog') ?: 'blog', '/');
        $url = rtrim(_PS_BASE_URL_, '/') . '/' . $blogBase . '/' . ($linkRewrite ?: $id);

        return [
            'type' => 'blog_category',
            'id' => $id,
            'name' => $row['title'],
            'desc' => strip_tags(substr($row['description'] ?? '', 0, 100)),
            'image' => '',
            'url' => $url,
            'badge' => 'Categoría blog',
        ];
    }

    // ── COLORES CTA ────────────────────────────────────────────────────────

    private function getCtaColors(): array
    {
        $idPost = (int) Tools::getValue('id_post', 0);
        $idPending = (int) Tools::getValue('id_pending', 0);
        $idLang = (int) $this->context->language->id;
        $idShop = (int) $this->context->shop->id;

        if (!$idPost && !$idPending) {
            return ['colors' => null];
        }

        $table = _DB_PREFIX_ . 'zeyvro_stats_mega_builds';
        $exists = Db::getInstance()->executeS("SHOW TABLES LIKE '{$table}'");
        if (empty($exists)) {
            return ['colors' => null];
        }

        $where = $idPost > 0 ? "id_post = {$idPost}" : "id_pending = {$idPending}";
        $where .= " AND id_lang = {$idLang} AND id_shop = {$idShop} AND cta_colors IS NOT NULL";

        $row = Db::getInstance()->getRow(
            "SELECT cta_colors FROM `{$table}` WHERE {$where} ORDER BY date_upd DESC"
        );

        if (!$row || empty($row['cta_colors'])) {
            return ['colors' => null];
        }
        $colors = json_decode($row['cta_colors'], true);

        return ['colors' => is_array($colors) ? $colors : null];
    }

    // ── POSTS DE BLOG ──────────────────────────────────────────────────────

    private function hasMegaBuildsTable(): bool
    {
        static $checked = null;
        if ($checked !== null) {
            return $checked;
        }
        $table = _DB_PREFIX_ . 'zeyvro_stats_mega_builds';
        $checked = !empty(Db::getInstance()->executeS("SHOW TABLES LIKE '{$table}'"));

        return $checked;
    }

    private function searchBlogPosts(): array
    {
        $q = pSQL(trim(Tools::getValue('q', '')));
        $idLang = (int) $this->context->language->id;
        $idShop = (int) $this->context->shop->id;

        if (strlen($q) < 2) {
            return ['items' => []];
        }

        $sql = '
            SELECT n.id_prestablog_news, nl.title, nl.link_rewrite, n.date
                   %EXTRA_COLS%
            FROM `' . _DB_PREFIX_ . 'prestablog_news` n
            INNER JOIN `' . _DB_PREFIX_ . "prestablog_news_lang` nl
                   ON nl.id_prestablog_news = n.id_prestablog_news
                  AND nl.id_lang = {$idLang}
                  AND nl.actif_langue = 1
            %EXTRA_JOIN%
            WHERE n.actif = 1
              AND nl.title LIKE '%{$q}%'
            GROUP BY n.id_prestablog_news
            ORDER BY n.date DESC
            LIMIT 8
        ";

        if ($this->hasMegaBuildsTable()) {
            $sql = str_replace('%EXTRA_COLS%', ', mb.funnel, mb.intent', $sql);
            $sql = str_replace('%EXTRA_JOIN%',
                'LEFT JOIN `' . _DB_PREFIX_ . "zeyvro_stats_mega_builds` mb
                       ON mb.id_post = n.id_prestablog_news
                      AND mb.id_lang = {$idLang} AND mb.id_shop = {$idShop}", $sql);
        } else {
            $sql = str_replace('%EXTRA_COLS%', ', NULL AS funnel, NULL AS intent', $sql);
            $sql = str_replace('%EXTRA_JOIN%', '', $sql);
        }

        $rows = Db::getInstance()->executeS($sql);
        $items = [];
        foreach ($rows ?: [] as $row) {
            $items[] = $this->formatBlogPost($row, $idLang);
        }

        return ['items' => $items];
    }

    private function getBlogPost(): array
    {
        $id = (int) Tools::getValue('id');
        $idLang = (int) $this->context->language->id;
        $idShop = (int) $this->context->shop->id;
        if ($id <= 0) {
            return ['error' => 'Invalid ID'];
        }

        $sql = '
            SELECT n.id_prestablog_news, nl.title, nl.link_rewrite, n.date
                   %EXTRA_COLS%
            FROM `' . _DB_PREFIX_ . 'prestablog_news` n
            INNER JOIN `' . _DB_PREFIX_ . "prestablog_news_lang` nl
                   ON nl.id_prestablog_news = n.id_prestablog_news
                  AND nl.id_lang = {$idLang}
                  AND nl.actif_langue = 1
            %EXTRA_JOIN%
            WHERE n.id_prestablog_news = {$id}
              AND n.actif = 1
        ";

        if ($this->hasMegaBuildsTable()) {
            $sql = str_replace('%EXTRA_COLS%', ', mb.funnel, mb.intent', $sql);
            $sql = str_replace('%EXTRA_JOIN%',
                'LEFT JOIN `' . _DB_PREFIX_ . "zeyvro_stats_mega_builds` mb
                       ON mb.id_post = n.id_prestablog_news
                      AND mb.id_lang = {$idLang} AND mb.id_shop = {$idShop}", $sql);
        } else {
            $sql = str_replace('%EXTRA_COLS%', ', NULL AS funnel, NULL AS intent', $sql);
            $sql = str_replace('%EXTRA_JOIN%', '', $sql);
        }

        $row = Db::getInstance()->getRow($sql);

        return $row ? ['item' => $this->formatBlogPost($row, $idLang)] : ['error' => 'Not found'];
    }

    private function formatBlogPost(array $row, int $idLang): array
    {
        $id = (int) $row['id_prestablog_news'];
        $funnel = $row['funnel'] ?? 'tofu';

        $FUNNEL_COLORS = [
            'tofu' => ['border' => '#9ca3af', 'bg' => '#f9fafb', 'btn' => '#6c757d', 'text' => '#374151'],
            'mofu' => ['border' => '#1a1a2e', 'bg' => '#f8f8f8', 'btn' => '#1a1a2e', 'text' => '#1a1a2e'],
            'bofu' => ['border' => '#2e9e44', 'bg' => '#f0fdf4', 'btn' => '#2e9e44', 'text' => '#1a1a2e'],
        ];
        $colors = $FUNNEL_COLORS[$funnel] ?? $FUNNEL_COLORS['tofu'];
        // F7: key correcta de PrestaBlog
        $blogBase = trim(Configuration::get('prestablog_urlblog') ?: 'blog', '/');
        $url = rtrim(_PS_BASE_URL_, '/') . '/' . $blogBase . '/' . ($row['link_rewrite'] ?? $id);
        $funnelLabel = strtoupper($funnel) ?: 'TOFU';

        return [
            'type' => 'blog_post',
            'id' => $id,
            'name' => $row['title'],
            'image' => '',
            'url' => $url,
            'funnel' => $funnel,
            'funnel_label' => $funnelLabel,
            'badge' => 'Post · ' . $funnelLabel,
            'colors' => $colors,
        ];
    }
}
