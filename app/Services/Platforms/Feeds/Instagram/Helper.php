<?php

namespace WPSocialReviews\App\Services\Platforms\Feeds\Instagram;

use WPSocialReviews\Framework\Support\Arr;

if (!defined('ABSPATH')) {
    exit;
}

class Helper
{
    /**
     *
     * Resolve the header layout CSS class from the feed settings.
     * 'classic' keeps the original header, 'minimal' renders the flat header.
     *
     * @param $feed_settings
     *
     * @return string
     *
     **/
    public static function getHeaderLayoutClass($feed_settings = [])
    {
        $layout = Arr::get($feed_settings, 'header_settings.header_layout', 'classic');
        if (!in_array($layout, array('classic', 'minimal', 'inline'), true)) {
            $layout = 'classic';
        }

        if ($layout === 'inline') {
            return 'wpsr-ig-header-layout-minimal wpsr-ig-header-layout-inline';
        }

        return 'wpsr-ig-header-layout-' . $layout;
    }

    /**
     * Templates 5 and 6 reuse the views and styles of templates 2 and 1, so they carry that class too.
     *
     * @param string $template
     * @return string
     */
    public static function getTemplateClass($template = '')
    {
        $base_templates = array('template5' => 'template2', 'template6' => 'template1');
        $class = 'wpsr-ig-feed-' . $template;

        return isset($base_templates[$template]) ? 'wpsr-ig-feed-' . $base_templates[$template] . ' ' . $class : $class;
    }

    /**
     * @param string $scheme
     * @return string One of the colour schemes styled in _color-schemes.scss, 'light' otherwise.
     */
    public static function sanitizeColorScheme($scheme = '')
    {
        $schemes = array('light', 'dark', 'shadow', 'soft', 'bordered');

        return in_array($scheme, $schemes, true) ? $scheme : 'light';
    }

    public static function getColorSchemeClass($feed_settings = [])
    {
        return 'wpsr-ig-scheme-' . static::sanitizeColorScheme(Arr::get($feed_settings, 'color_scheme', 'light'));
    }

    public static function getUserAccounts($settings)
    {
        //for header
        $connected_accounts = isset($settings['source_settings']['account_ids']) ? $settings['source_settings']['account_ids'] : array();
        $header_account1    = (count($connected_accounts) && isset($connected_accounts[0])) ? $connected_accounts[0] : '';
        $header_account2    = isset($settings['header_settings']['account_to_show']) ? $settings['header_settings']['account_to_show'] : $header_account1;

        $connected_account = $header_account2;

        if (empty($connected_account)) {
            $connected_account = $header_account1;
        }

        $allAccounts = (new Common())->findConnectedAccounts();

        $headerAccountId = isset($allAccounts[$connected_account]) ? $connected_account : '';

        $actualConnectedIds = array_keys($allAccounts);
        $actualConnectedIds = array_map('strval', $actualConnectedIds);

        if (empty($headerAccountId) && count($actualConnectedIds)) {
            $headerAccountId = $actualConnectedIds[0];
        }

        if (empty($connected_accounts) && count($actualConnectedIds)) {
            $connected_accounts[] = $actualConnectedIds[0];
        }

        return array(
            'account_ids'          => $connected_accounts,
            'connected_account_id' => $headerAccountId,
        );
    }

    public static function getUserAccountInfo($settings = [])
    {
        $configs            = get_option('wpsr_instagram_verification_configs', []);
        $account_to_show    = Arr::get($settings, 'header_settings.account_to_show', null);
        $connected_accounts = Arr::get($configs, 'connected_accounts', []);

        return Arr::get($connected_accounts, $account_to_show, []);
    }

    /**
     * Responsive attributes for a post image stored on this site; empty for remote images and placeholders.
     *
     * @param string $media_url
     * @param array  $template_meta
     * @param bool   $lazy Browsers only size lazy images automatically.
     * @return array{srcset: string, sizes: string}
     */
    public static function getResponsiveImage($media_url, $template_meta = [], $lazy = true)
    {
        $none = ['srcset' => '', 'sizes' => ''];
        list($base_url, $base_dir) = self::getImageBases();

        $file = self::getLocalImageFile($media_url);
        if (!preg_match('/^(.+)_(?:thumb|low|full)\.(jpg|webp)$/', $file, $match)) {
            return $none;
        }

        $masonry = Arr::get($template_meta, 'layout_type') === 'masonry';
        $ratios = ['classic' => 1, 'frame34' => 0.75, 'frame45' => 0.8];
        $tile_ratio = Arr::get($ratios, Arr::get($template_meta, 'post_settings.aspect_ratio', 'classic'), 1);

        // The chosen resolution is the largest file a visitor may be sent.
        $names = ['thumb', 'low', 'full'];
        $largest = array_search(Arr::get($template_meta, 'post_settings.resolution', 'full'), $names, true);
        $names = array_slice($names, 0, $largest === false ? count($names) : $largest + 1);

        $candidates = [];
        foreach ($names as $name) {
            $candidate = $match[1] . '_' . $name . '.' . $match[2];
            $size = file_exists($base_dir . $candidate) ? wp_getimagesize($base_dir . $candidate) : false;
            if (empty($size[0]) || empty($size[1])) {
                continue;
            }

            // A cropped photo only fills the tile with part of its width, so it counts as that much narrower.
            $crop = $masonry ? 1 : min(1, $tile_ratio / ($size[0] / $size[1]));
            $width = max(1, (int) floor($size[0] * $crop));
            $candidates[$width] = esc_url($base_url . $candidate) . ' ' . $width . 'w';
        }

        if (count($candidates) < 2) {
            return $none;
        }

        return ['srcset' => implode(', ', $candidates), 'sizes' => self::getImageSizes($template_meta, $lazy)];
    }

    /**
     * Pixel size of a post image stored on this site; null for remote images and placeholders.
     *
     * @param string $media_url
     * @return array{width: int, height: int}|null
     */
    public static function getLocalImageSize($media_url)
    {
        $path = self::getImageBases()[1] . self::getLocalImageFile($media_url);
        $size = is_file($path) ? wp_getimagesize($path) : false;

        return empty($size[0]) || empty($size[1]) ? null : ['width' => (int) $size[0], 'height' => (int) $size[1]];
    }

    /**
     * @return array{0: string, 1: string} URL and directory that hold the saved images.
     */
    private static function getImageBases()
    {
        $upload = wp_upload_dir();
        $path = WPSOCIALREVIEWS_UPLOAD_DIR_NAME . '/instagram/';

        return [trailingslashit($upload['baseurl']) . $path, trailingslashit($upload['basedir']) . $path];
    }

    /**
     * @param string $media_url
     * @return string File under the saved images' directory, or empty.
     */
    private static function getLocalImageFile($media_url)
    {
        $base_url = self::getImageBases()[0];
        if (!is_string($media_url) || strpos($media_url, $base_url) !== 0) {
            return '';
        }

        $file = substr($media_url, strlen($base_url));

        return validate_file($file) === 0 && preg_match('/_(?:thumb|low|full)\.(?:jpg|webp)$/', $file) ? $file : '';
    }

    /**
     * Browsers without sizes="auto" fall back to the column width, or the full width outside column layouts.
     *
     * @param array $template_meta
     * @param bool  $lazy
     * @return string
     */
    private static function getImageSizes($template_meta, $lazy)
    {
        $layout = Arr::get($template_meta, 'layout_type', 'grid');
        if (!in_array($layout, ['grid', 'masonry'], true)) {
            return $lazy ? 'auto, 100vw' : '100vw';
        }

        // Keys are the wpsr-col-* classes, which are not all twelfths.
        $widths = ['1' => 10, '2' => 17, '3' => 25, '4' => 34, '5' => 20, '6' => 50, '12' => 100];
        $columns = Arr::get($template_meta, 'responsive_column_number', []);
        $desktop = Arr::get($widths, (string) Arr::get($columns, 'desktop'), 100);
        $tablet = Arr::get($widths, (string) Arr::get($columns, 'tablet'), 100);
        $mobile = Arr::get($widths, (string) Arr::get($columns, 'mobile'), 100);
        $sizes = "(min-width: 992px) {$desktop}vw, (min-width: 768px) {$tablet}vw, {$mobile}vw";

        // Auto sizing hides the photo's own height, which masonry tiles are built from.
        return $layout === 'masonry' || !$lazy ? $sizes : 'auto, ' . $sizes;
    }
}
