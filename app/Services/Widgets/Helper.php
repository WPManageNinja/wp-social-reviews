<?php

namespace WPSocialReviews\App\Services\Widgets;


use WPSocialReviews\App\Models\Template;

if (!defined('ABSPATH')) {
    exit;
}

class Helper
{
    public static function getTemplates($platforms)
    {
        $query = Template::select(['ID', 'post_title'])->orderBy('ID', 'desc');
        if( count($platforms) > 1 ){
            $posts = $query->whereNotIn('post_content', $platforms)->get();
        } else {
            $posts = $query->whereIn('post_content', $platforms)->get();
        }

        $templates = array();

        if ($posts) {
            $templates[0] = esc_html__('Select a template', 'wp-social-reviews');
            foreach ($posts as $post) {
                $templates[$post->ID] = $post->post_title .' (id-'.$post->ID.')';
            }
        } else {
            $templates[0] = esc_html__('Create a template first', 'wp-social-reviews');
        }

        return $templates;
    }

    /**
     * Template choices for an editor field that its builder registers on every page. Visitors
     * never see that field, so they don't pay for the list.
     *
     * @param array $platforms
     * @return array
     */
    public static function getEditorTemplates($platforms)
    {
        return is_user_logged_in() ? self::getTemplates($platforms) : array();
    }

    public static function saveTemplateMeta($postId, $platform)
    {
        if (!current_user_can('edit_post', $postId)) {
            return;
        }

        $wpsn_elementor_ids = get_post_meta($postId, '_wpsn_elementor_ids', true);
        $wpsn_elementor_ids = is_array($wpsn_elementor_ids) ? $wpsn_elementor_ids : [];
        if(!in_array($platform, $wpsn_elementor_ids)){
            $wpsn_elementor_ids = array_merge($wpsn_elementor_ids, [$platform]);
            update_post_meta($postId, '_wpsn_elementor_ids', $wpsn_elementor_ids);
        }
    }
}