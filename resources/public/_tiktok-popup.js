import {checkBFScrollbar, escapeHtml, escapeHtmlAttr, formatText, wpsrDisablePopupEdges, wpsrEscapeUrl, wpsrFocusPopupButton, wpsrShowPopup} from './helper';

let $ = jQuery;
let templateId = null;
let feedId = null;
let totalFeed = null;
let currentFeed = null;
let currentPopupSettings = null;
let additionalSettings = null;
let feedType = null;
let optimizedImages = null;
let imageSize = null;
let uploadUrl = null;
let hasGdpr = null;

function getWpsrImageFormat() {
    let imageFormat = window.wpsr_ajax_params
        && window.wpsr_ajax_params.image_settings
        && window.wpsr_ajax_params.image_settings.image_format
        ? window.wpsr_ajax_params.image_settings.image_format
        : '';

    return ['jpg', 'webp'].includes(imageFormat) ? imageFormat : 'jpg';
}

export default {
    init: function (e, $this){
        this.checkTiktokFeedType(e, $this);

        // Checks and ensures compatibility of the Bricksforge custom scrollbar functionality
        checkBFScrollbar();
    },

    renderPopupHtml() {
        let className = '';
        if( currentPopupSettings.display_sidebar === 'false' ) {
            className = 'wpsr-feed-popup-box-no-sidebar';
        }
        let image_format = getWpsrImageFormat();
        let wpsrPostUrl = escapeHtmlAttr('https://www.tiktok.com/@' + currentFeed.user.id + '/video/' + currentFeed.id);
        currentFeed.media_url =  uploadUrl +'/tiktok' +'/' +  currentFeed.user.name + '/' + currentFeed.id + '_' + imageSize + '.'+ image_format;
        this.renderAvatar();

        return `<div class="wpsr-feed-popup-overlay wpsr-tiktok-feed-popup wpsrm-overlay wpsr_content wpsr-feed-popup-open">
                    <div class="wpsr-feed-popup-box-wraper">
                        <button type="button" class="wpsr-prev-btn wpsr-tiktok-feed-prev-btn" aria-label="Previous post"><span class="icon-angle-left"></span></button>
                        <button type="button" class="wpsr-next-btn wpsr-tiktok-feed-next-btn" aria-label="Next post"><span class="icon-angle-right"></span></button>
                        
                        <button type="button" class="wpsr-feed-popup-close-btn wpsrm_close" aria-label="Close"></button>
                        
                      <div class="wpsr-feed-popup-box-wraper-inner wpsrm_inner ${className} wpsr-feed-${feedType}">
                                              
                         ${currentPopupSettings.display_video === 'true' ?
                            `<div class="wpsr-feed-popup-media">
                                <div>
                                ${optimizedImages ? 
                                `<a href="${wpsrPostUrl}" target="_blank">
                                    <img src="${escapeHtmlAttr(currentFeed.media_url)}" alt="Video">
                                    <div class="wpsr-tiktok-feed-video-play">
                                        <div class="wpsr-tiktok-feed-video-play-icon"></div>
                                    </div>
                                 </a>` : 
                                `
                                    <iframe id="wpsr-feed-popup-video-iframe" src="https://www.tiktok.com/embed/v2/${escapeHtmlAttr(currentFeed.id)}" allowtransparency="true" allowfullscreen="true" allow="${this.getAllowValue()}" >
                                    </iframe>
                                `
                                }
                                </div>
                            </div>` : ``
                        }
                        ${currentPopupSettings.display_sidebar === 'true' ?
                            `<div class="wpsr-feed-popup-box-content">
                                ${currentFeed.user ?
                                    `<div class="wpsr-feed-popup-user-info">
                                        ${this.renderAvatar()}
                                        <div class="wpsr-feed-popup-group">
                                          ${this.renderUserName()}
                                          ${ this.renderDate() }
                                        </div>
                                    </div>` : ``
                                }
                          
                                  <div class="wpsr-feed-popup-comments-wrapper">
                                    <div class="wpsr-feed-popup-comments-wrapper-inner">
                                        ${currentPopupSettings.display_caption === 'true' ?
                                            `<div class="wpsr-feed-popup-comment">
                                                <div class="wpsr-feed-popup-comment-inner">
                                                    <div class="wpsr-feed-popup-comment-text" dir="auto">
                                                        ${this.renderMessage()}
                                                    </div>
                                                </div>
                                            </div>` : ``
                                        }
                                    </div>
                                  </div>
                          
                                   ${currentPopupSettings.display_cta_btn === 'true' ?
                                        `<div class="wpsr-feed-popup-view-post-cta">
                                        <a href="${wpsrPostUrl}" target="_self">
                                          <span class="wpsr-icon-tiktok-black"></span>
                                          <span> ${window.wpsr_ajax_params.view_on_tiktok} </span>
                                        </a>
                                    </div>` : ``
                                    }
                        </div>` : ``
                        }
                        
                      </div>
                    </div>
                </div>
                `
    },
    getAllowValue() {
        const allow = ['clipboard-write', 'encrypted-media', 'picture-in-picture'];
        return allow.join('; ');
    },
    renderAvatar() {
        let picture = currentFeed.user && currentFeed.user.profile_image_url ? currentFeed.user.profile_image_url : '';
        picture = optimizedImages ? currentFeed.user_avatar : picture;
        let user_name = currentFeed.user ? currentFeed.user.name : '';

        return currentPopupSettings.display_profile_photo === 'true' ?
            `<a class="wpsr-feed-popup-user-photo" href="${wpsrEscapeUrl(picture)}" target="_blank" title="${escapeHtmlAttr(user_name)}">
              <img src="${escapeHtmlAttr(picture)}" alt="${escapeHtmlAttr(user_name)}" />
            </a>` : '';
    },

    renderUserName() {
        let user_name = currentFeed.user ? currentFeed.user.name : '';
        let id = currentFeed.user ? currentFeed.user.id : '';
        let user_url = currentFeed.user ? currentFeed.user.profile_url : '';

        return currentPopupSettings.display_username === 'true' ?
            `<div class="wpsr-feed-popup-user-name" dir="auto">
                <a href="${wpsrEscapeUrl(user_url)}" target="_blank" title="${escapeHtmlAttr(user_name)}">${escapeHtml(user_name)}</a>
              </div>` : '';
    },

    renderDate(){
        return (currentPopupSettings.display_date === 'true' && currentFeed.created_at ) ?
            `<div class="wpsr-feed-popup-date">
               <time datetime="${escapeHtmlAttr(currentFeed.time_ago)}" title="${escapeHtmlAttr(currentFeed.time_ago)}">${escapeHtml(currentFeed.time_ago)}</time>
            </div>` : '';
    },

    renderMessage() {
        return currentFeed.text !== undefined ? ` <p>${formatText(currentFeed.text, 'https://www.tiktok.com/tag/')}</p>` : ``;
    },

    // renderName()
    // {
    //     return currentFeed.title !== undefined ? ` <p>${currentFeed.title}</p>` : ``;
    // },

     appendFeed(parent, templateId, feedId) {
         if( window.WPSR_TiktokFrontEndJson && window.WPSR_TiktokFrontEndJson[templateId] && window.WPSR_TiktokFrontEndJson[templateId][feedId] ) {
            currentFeed = window.WPSR_TiktokFrontEndJson[templateId][feedId];
         }

        if( window.WPSR_TiktokPopupSettings && window.WPSR_TiktokPopupSettings[templateId] ) {
            currentPopupSettings = window.WPSR_TiktokPopupSettings[templateId];
        }

        if( window.WPSR_TiktokAdditionalSettings && window.WPSR_TiktokAdditionalSettings[templateId] ) {
            additionalSettings = window.WPSR_TiktokAdditionalSettings[templateId];
        }

        if( currentPopupSettings ) {

            let data = this.renderPopupHtml(currentFeed, additionalSettings, currentPopupSettings);
            wpsrShowPopup(parent, data);
            let commentBoxHeight = parent.find('.wpsr-feed-popup-comments-wrapper-inner').innerHeight();
            if (commentBoxHeight && commentBoxHeight > 450) {
                parent.find('.wpsr-feed-popup-comments-wrapper').toggleClass('wpsr-feed-popup-scrollbar');
            }

            let video = jQuery("#wpsr-feed-popup-video");
            if(video.length) {
                video[0].play();
            }
        }
    },

    renderPagination(e, parent, templateId, feedId){
        e.preventDefault();

        this.appendFeed(parent, templateId, feedId);
        this.hideLoaderOnLoad(parent);
    },

    movePost(e, parent, step) {
        let target = feedId + step;
        if (target < 0 || target >= totalFeed) {
            e.preventDefault();
            return;
        }

        feedId = target;
        this.renderPagination(e, parent, templateId, feedId);
        this.disableEdgeButtons(parent);
        wpsrFocusPopupButton(parent, step > 0 ? ['.wpsr-tiktok-feed-next-btn', '.wpsr-tiktok-feed-prev-btn'] : ['.wpsr-tiktok-feed-prev-btn', '.wpsr-tiktok-feed-next-btn']);
    },

    disableEdgeButtons(parent) {
        wpsrDisablePopupEdges(parent, '.wpsr-tiktok-feed-prev-btn', '.wpsr-tiktok-feed-next-btn', feedId, totalFeed);
    },

    hideLoaderOnLoad(parent) {
        parent.find('.wpsr-feed-popup-overlay').find('iframe, img').on('load', function () {
            jQuery('.wpsr-feed-popup-loader').removeClass('wpsr-popup-loading');
        });
    },

    checkTiktokFeedType(e, identifier) {
        let parent = $('body');
        let playMode = $(identifier).data('playmode');
        templateId = $(identifier).data('template-id');
        feedId = $(identifier).data('index');
        feedType = $(identifier).data('feed_type');
        hasGdpr = $(identifier).data('has_gdpr');
        optimizedImages = $(identifier).data('optimized_images');
        imageSize = $(identifier).data('image_size');
        uploadUrl = window.wpsr_ajax_params.upload_url;

        if( window.WPSR_TiktokFrontEndJson && window.WPSR_TiktokFrontEndJson[templateId] && window.WPSR_TiktokFrontEndJson[templateId][feedId] ) {
            currentFeed = window.WPSR_TiktokFrontEndJson[templateId][feedId];
        }

        if( window.WPSR_TiktokFrontEndJson && window.WPSR_TiktokFrontEndJson[templateId] ){
            totalFeed = window.WPSR_TiktokFrontEndJson[templateId].length;
        }
        if( playMode === 'popup') {
            this.appendFeed($('body'), templateId, feedId);

            this.disableEdgeButtons(parent);

            let $that = this;
            $('body').off('click.wpsrTiktokPopup').on( 'click.wpsrTiktokPopup', '.wpsr-tiktok-feed-next-btn', function(e){
                $that.movePost(e, parent, 1);
            });

            $('body').on( 'click.wpsrTiktokPopup', '.wpsr-tiktok-feed-prev-btn', function(e){
                $that.movePost(e, parent, -1);
            });

            this.hideLoaderOnLoad(parent);
            // jQuery('.wpsr-feed-popup-overlay').toggleClass('wpsr-feed-popup-open');
            // The link opens the popup here, and must keep its href to stay focusable.
            if ($(e.target).closest('.wpsr-feed-link').length) {
                e.preventDefault();
            }

        }
    },
}
