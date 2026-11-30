<?php

namespace WPSocialReviews\App\Services\Platforms;

use WPSocialReviews\App\Models\Review;
use WPSocialReviews\App\Models\OptimizeImage;
use WPSocialReviews\Framework\Support\Arr;
use WPSocialReviews\App\Services\PermissionManager;
use WPSocialReviews\App\Services\Platforms\Reviews\Helper;
use WPSocialReviews\App\Services\Helper as GlobalHelper;

class ReviewImageOptimizationHandler extends BaseImageOptimizationHandler
{
    public $doneResizing = [];
    public $availableRecords = null;

    //public $platforms = [];

    public function __construct($platform)
    {
        //$this->platforms = $platforms;
        parent::__construct($platform);
    }

    public function registerHooks()
    {
        add_action('wp_ajax_wpsr_review_resize_images', array($this, 'savePhotos'));
        add_action('wp_ajax_nopriv_wpsr_review_resize_images', array($this, 'savePhotos'));
        add_action('wpsocialreviews/review_reset_data', array($this, 'resetData'));
    }

    public function savePhotos()
    {
        $nonce = isset($_REQUEST['nonce']) ? sanitize_text_field(wp_unslash($_REQUEST['nonce'])) : '';
        
        // Try frontend nonce first, then admin nonce
        $nonce_verified = wp_verify_nonce($nonce, 'wpsr-ajax-nonce') || wp_verify_nonce($nonce, 'wp-social-reviews');

        if (!$nonce_verified) {
            wp_send_json_error([
                'message' => __('Security validation failed. Please try again', 'wp-social-reviews')
            ], 423);
        }

        $templateId = absint(Arr::get($_REQUEST, 'id', -1));
        $resize_data = isset($_REQUEST['resize_data']) ? array_map('sanitize_text_field', (array) wp_unslash($_REQUEST['resize_data'])) : [];
        $platforms = isset($_REQUEST['platforms']) ? array_map('sanitize_text_field', (array) wp_unslash($_REQUEST['platforms'])) : [];

        // The nonce is localized for logged-out visitors, so it authenticates nothing.
        // Gate on the template being publicly renderable before reading its meta, otherwise
        // an anonymous request could fetch a draft/private template's reviews and
        // materialize their images into the uploads directory.
        // Notification popups render a reviews feed from their own post type, as in load-more.
        $wpsr_extra_post_types = ['wpsr_reviews_notify'];
        if (!(new \WPSocialReviews\App\Hooks\Handlers\ShortcodeHandler())->isPublicRenderableTemplate($templateId, $wpsr_extra_post_types)) {
            wp_send_json_error(['message' => __('Invalid template.', 'wp-social-reviews')], 403);
        }

        // review_optimized_images is one site-wide switch, so every registered
        // review platform reaches the same verdict and may answer here.
        if (!$this->imageOptimizationEnabled('reviews')) {
            wp_send_json_error([
                'message' => __('Image optimization is turned off.', 'wp-social-reviews')
            ], 403);
        }

        if ($templateId > 0) {
            $templateMeta       = get_post_meta($templateId, '_wpsr_template_config', true);
            $formattedMeta = json_decode($templateMeta, true);

            $formattedMeta = is_array($formattedMeta) ? $formattedMeta : [];

            // The editor previews platforms before they are saved. Anyone else may only narrow the template's own list.
            if (!PermissionManager::currentUserCanManagePostType(get_post_type($templateId))) {
                $platforms = array_values(array_intersect($platforms, (array) Arr::get($formattedMeta, 'platform', [])));
            }

            if (empty($platforms)) {
                echo json_encode(['images_data' => []]);
                wp_die();
            }

            $formattedMeta['platform'] = $platforms;

            $formattedMeta      = Helper::formattedTemplateMeta($formattedMeta);
            $reviewsData        = Review::collectReviewsAndBusinessInfo($formattedMeta, $templateId);
            $filtered_reviews   = $reviewsData['filtered_reviews'];

            foreach ($filtered_reviews as $review) {
                if (in_array(Arr::get($review, 'review_id'), $resize_data)) {
                    $this->doneResizing[] = Arr::get($review, 'review_id');
                    continue; // Skip to the next iteration
                }

                if ($this->maxResizingPerUnitTimePeriod()) {
                    continue; // Skip if max resizing is reached
                }

                $platform_name = Arr::get($review, 'platform_name', '');
                if ($this->isMaxRecordsReached($platform_name)) {
                    $this->deleteLeastUsedImages($platform_name);
                }

                $this->processSaveImage($review, $platform_name);
            }

            $reviewIds = OptimizeImage::select('media_id')
                            ->whereIn('platform', $platforms)
                            ->where('aspect_ratio', 1)
                            ->get();
            $mediaIds = array_map(function ($item) {
                return $item['media_id'];
            }, $reviewIds->toArray());

            echo json_encode(['images_data' => $mediaIds]);
            wp_die();
        }
    }

    public function getResizeNeededImageLists($reviews = [], $settings = [])
    {
        $ids = $reviews->pluck('review_id')->toArray();
        $userNames = $reviews->pluck('source_id')->toArray();
        $resized_images = (new OptimizeImage())->getMediaIds($ids, $userNames, $this->platform);
        return array_unique($resized_images);
    }

    public function maxRecordsCount($platform)
    {
        $maxRecordsMap = [
            'google' => WPSOCIALREVIEWS_GOOGLE_BUSINESS_MAX_RECORDS,
            'airbnb' => WPSOCIALREVIEWS_AIRBNB_MAX_RECORDS,
            'yelp' => WPSOCIALREVIEWS_YELP_MAX_RECORDS,
            'tripadvisor' => WPSOCIALREVIEWS_TRIPADVISOR_MAX_RECORDS,
            'amazon' => WPSOCIALREVIEWS_AMAZON_MAX_RECORDS,
            'aliexpress' => WPSOCIALREVIEWS_ALIEXPRESS_MAX_RECORDS,
            'booking' => WPSOCIALREVIEWS_BOOKING_MAX_RECORDS,
            'facebook' => WPSOCIALREVIEWS_FACEBOOK_MAX_RECORDS,
            'woocommerce' => WPSOCIALREVIEWS_WOOCOMMERCE_MAX_RECORDS,
            'testimonial' => WPSOCIALREVIEWS_TESTIMONIAL_MAX_RECORDS,
        ];

        if (Helper::is_tp($platform)) {
            return WPSOCIALREVIEWS_TP_MAX_RECORDS;
        }

        return $maxRecordsMap[$platform] ?? 0;
    }

    public function getMediaUrl($review)
    {
        return Arr::get($review, 'reviewer_img');
    }

    public function getMediaSource($review)
    {
        $full_size    = $this->getMediaUrl($review);
        $media_urls['150'] = $full_size;
        $media_urls['120'] = $full_size;
        $media_urls['80'] = $full_size;    
        return $media_urls;
    }

    public function resetData($platforms)
    {
        if(empty($platforms)){
            return ;
        }
        foreach($platforms as $key => $platform) {
            if (!empty($key)) {
                (new OptimizeImage())->deleteMediaByPlatform($key);
                $uploadDir = $this->getUploadDir($key);
                $this->deleteDirectory($uploadDir);
            }
        }
    }

    /**
     * @param string $platform
     * @param string $userName
     * @param bool   $isConfigured true when the source is a connected one
     * @return bool false when the values cannot name one known source's media folder, so nothing was deleted
     */
    public function deleteBusinessMediaByUserName($platform, $userName, $isConfigured = false)
    {
        $userName = (string) $userName;
        if (!GlobalHelper::isPlainSlug($platform) || $userName === '' || GlobalHelper::hasDotSegment($userName)) {
            return false;
        }

        // A parent of nested source folders (accounts/1/...) is not a source of its own.
        if (!$isConfigured && !$this->isKnownSource($platform, $userName)) {
            return false;
        }

        (new OptimizeImage())->deleteMediaByUserName($userName, $platform);
        $uploadDir = $this->resolveAccountDir($platform, $userName);
        if ($uploadDir) {
            $this->deleteAccountFiles($uploadDir);
        }

        return true;
    }

    private function isKnownSource($platform, $userName)
    {
        return Review::where('platform_name', $platform)->where('source_id', $userName)->exists()
            || OptimizeImage::where('platform', $platform)->where('user_name', $userName)->exists();
    }

    // Source IDs may contain slashes, so an account folder can sit above another account's folder.
    private function deleteAccountFiles($dir)
    {
        $dir = $this->resolveInsideUploadRoot($dir);
        if (!$dir || !is_dir($dir)) {
            return;
        }

        foreach (new \FilesystemIterator($dir, \FilesystemIterator::SKIP_DOTS) as $item) {
            if ($item->isLink() || !$item->isDir()) {
                wp_delete_file($item->getPathname());
            }
        }

        $wp_filesystem = $this->getWpFilesystem();
        if ($wp_filesystem) {
            $wp_filesystem->rmdir($dir);
        }
    }

    public function deleteDirectory($dir)
    {
        $dir = $this->resolveInsideUploadRoot($dir);
        if (!$dir || !is_dir($dir)) {
            return false;
        }

        $this->deleteDirectoryContents($dir);

        // Use WordPress filesystem method instead of direct rmdir()
        $wp_filesystem = $this->getWpFilesystem();
        if ($wp_filesystem) {
            $wp_filesystem->rmdir($dir);
        }
    }

    private function deleteDirectoryContents($dir)
    {
        $iterator = new \FilesystemIterator($dir, \FilesystemIterator::SKIP_DOTS);
        foreach ($iterator as $item) {
            if ($item->isDir() && !$item->isLink()) {
                $this->deleteDirectoryContents($item->getPathname());
                // Use WordPress filesystem method instead of direct rmdir()
                $wp_filesystem = $this->getWpFilesystem();
                if ($wp_filesystem) {
                    $wp_filesystem->rmdir($item->getPathname());
                }
            } else {
                wp_delete_file($item->getPathname());
            }
        }
    }

}