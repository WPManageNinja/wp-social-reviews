import {checkBFScrollbar, formatText, escapeHtml, escapeHtmlAttr, wpsrEscapeUrl, wpsrHtmlToText, wpsrDisablePopupEdges, wpsrFocusPopupButton, wpsrShowPopup} from './helper';

let $ = jQuery;
let templateId = null;
let feedId = null;
let totalFeed = null;
let currentFeed = null;
let currentPopupSettings = null;
let additionalSettings = null;
let feedType = null;
let albumCta = null;
let albumMessage = null;
let optimizedImages = null;
let hasGdpr = null;
let postId = null;
let imageSize = null;
let userName = null;
let uploadUrl = null;

function getWpsrImageFormat() {
    let imageFormat = window.wpsr_ajax_params
        && window.wpsr_ajax_params.image_settings
        && window.wpsr_ajax_params.image_settings.image_format
        ? window.wpsr_ajax_params.image_settings.image_format
        : '';

    return ['jpg', 'webp'].includes(imageFormat) ? imageFormat : 'jpg';
}

// The href must be encoded, otherwise a permalink carrying its own query
// string (/watch/?v=123) is truncated by the plugin endpoint.
function wpsrVideoEmbedUrl(videoUrl, autoplay = 1) {
    if (!videoUrl) {
        return '';
    }

    return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(videoUrl)}&autoplay=${autoplay}`;
}

// Only facebook knows what it will frame, so trust the graph field and treat a
// missing one (the /posts edge omits it) as embeddable.
function wpsrIsEmbeddable(feed) {
    return !feed || feed.embeddable !== false;
}

// Playable mp4 a timeline video ships with, mirroring the editor preview.
// Strictly the media source, never a permalink, so it is safe in a <video>.
function wpsrTimelineVideoSource(feed) {
    let attachment = feed && feed.attachments && feed.attachments.data ? feed.attachments.data[0] : null;

    if (!attachment || !attachment.media) {
        return '';
    }

    return attachment.media.source
        || (attachment.media.video && attachment.media.video.source)
        || '';
}

function wpsrVideoThumbnail(feed) {
    if (!feed) {
        return '';
    }

    if (feed.media_url) {
        return feed.media_url;
    }

    if (feed.format && feed.format.length) {
        let format = feed.format[1] || feed.format[0];
        return format && format.picture ? format.picture : '';
    }

    return '';
}

export default {
    init: function (e, $this){
        this.checkFacebookFeedType(e, $this);

        // Initialize video click handlers
        this.handleMainFeedVideoClick();

        // Checks and ensures compatibility of the Bricksforge custom scrollbar functionality
        checkBFScrollbar();
    },

    renderPopupHtml() {
        let className = '';
        if(currentPopupSettings.display_sidebar === 'false' ) {
            className = 'wpsr-feed-popup-box-no-sidebar';
        }
        let image_format = getWpsrImageFormat();
        currentFeed.media_url =  optimizedImages ? uploadUrl +'/facebook_feed' +'/' +  userName + '/' + postId + '_' + imageSize + '.' + image_format : currentFeed.media_url;
        let video_attachment_url = '';
        if(currentFeed.status_type === 'added_video'){
           video_attachment_url = currentFeed.attachments && currentFeed.attachments.data && currentFeed.attachments.data[0].url ? currentFeed.attachments.data[0].url : '';
        }
        let feed_type = '';
        if(currentFeed.attachments && currentFeed.attachments.data && (currentFeed.attachments.data[0].type === 'video_inline' || currentFeed.attachments.data[0].type === 'animated_image_video')) {
            video_attachment_url = currentFeed.attachments.data[0].url;
            feed_type = 'video';
        }
        let cta_url = currentFeed.attachments && currentFeed.attachments.data && currentFeed.attachments.data[0].url ? currentFeed.attachments.data[0].url : currentFeed.permalink_url ? currentFeed.permalink_url : currentFeed.link;
        if (additionalSettings.feed_type === 'event_feed') {
            cta_url = `https://www.facebook.com/events/${currentFeed.id}`;
        }

        this.renderAvatar();
        return `<div class="wpsr-feed-popup-overlay wpsr-fb-feed-popup wpsrm-overlay wpsr_content wpsr-feed-popup-open">
    <div class="wpsr-feed-popup-box-wraper">
      <div class="wpsr-feed-popup-box-wraper-inner wpsrm_inner ${className} wpsr-feed-${feedType}">
       ${currentPopupSettings.display_next_prev_arrows === 'true' ?
            `<button type="button" class="wpsr-prev-btn wpsr-fb-feed-prev-btn" aria-label="Previous post"><span class="icon-angle-left"></span></button>
             <button type="button" class="wpsr-next-btn wpsr-fb-feed-next-btn" aria-label="Next post"><span class="icon-angle-right"></span></button>` : ``
        }
        
        <button type="button" class="wpsr-feed-popup-close-btn wpsrm_close" aria-label="Close"></button>
        
         ${(additionalSettings.feed_type === 'video_feed' || additionalSettings.feed_type === 'video_playlist_feed') ?
            `${this.renderVideo()}` : ``
         }
         ${additionalSettings.feed_type !== 'video_feed' && (currentFeed.attachments || currentFeed.images || currentFeed.cover || currentFeed.photos) ?
            `<div class="wpsr-feed-popup-media ${optimizedImages ? 'wpsr-optimize-media ' : ''} ${!optimizedImages && (feed_type === 'video') && !wpsrTimelineVideoSource(currentFeed) ? 'wpsr-gdpr-off' : ''}">
              ${video_attachment_url && (currentFeed.status_type === 'added_video' || feed_type === 'video') ?
                `<div class="wpsr-feed-popup-photo-media">
                    ${optimizedImages ?
                        `<a href="${wpsrEscapeUrl(cta_url)}" target="_blank"><img src="${escapeHtmlAttr(currentFeed.media_url)}" alt="${escapeHtmlAttr(currentFeed.description ? currentFeed.description : '')}"><div class="wpsr-fb-feed-video-play">
                        <div class="wpsr-fb-feed-video-play-icon"></div></div></a>` :
                        wpsrTimelineVideoSource(currentFeed) ?
                        this.renderTimelineVideo(wpsrTimelineVideoSource(currentFeed)) :
                        !wpsrIsEmbeddable(currentFeed) ?
                        this.renderNonEmbeddableVideo(video_attachment_url) :
                        `<div class="wpsr-feed-popup-loader wpsr-popup-loading">
                      <div class="wpsr-spinner-animation"></div>
                    </div><iframe id="wpsr-feed-popup-video-iframe" src="${escapeHtmlAttr(wpsrVideoEmbedUrl(video_attachment_url))}" allowtransparency="true" allowfullscreen="true" frameborder="0" scrolling="no" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture"></iframe>`
                    }
                </div>` : ``
                }
        
                ${ (currentFeed.attachments && currentFeed.attachments.data && currentFeed.attachments.data[0].subattachments && !optimizedImages) ? this.renderCarousel() : this.renderPhoto() }
            </div>` : ``
        }
        ${currentPopupSettings.display_sidebar === 'true' ?
            `<div class="wpsr-feed-popup-box-content">
          
            ${currentFeed.from || additionalSettings.feed_type !== 'event_feed' ?
             `<div class="wpsr-feed-popup-user-info">
                    ${this.renderAvatar()}
                    <div class="wpsr-feed-popup-group">
                      ${this.renderUserName()}
                      ${ this.renderDate() }
                    </div>
                </div>` : ``
            }
            
           ${currentPopupSettings.display_likes_count === 'true' && additionalSettings.feed_type !== 'video_feed' && (currentFeed.comments_count || currentFeed.react_count  || (currentFeed.comments && currentFeed.comments.data && currentFeed.comments.data.length > 0)) ?
             `<div class="wpsr-fb-feed-statistics">
                <div class="wpsr-fb-feed-reactions">
                    ${currentFeed.like && currentFeed.like.summary.total_count ?
                     `<div class="wpsr-fb-feed-reactions-icon-like wpsr-fb-feed-reactions-icon"></div>` : ``
                     }
                    
                     ${currentFeed.love && currentFeed.love.summary.total_count ?
                         `<div class="wpsr-fb-feed-reactions-icon-love wpsr-fb-feed-reactions-icon"></div>` : ``
                     }
                     
                     ${currentFeed.wow && currentFeed.wow.summary.total_count ?
                         `<div class="wpsr-fb-feed-reactions-icon-wow wpsr-fb-feed-reactions-icon"></div>` : ``
                     }
                      
                     ${currentFeed.sad && currentFeed.sad.summary.total_count ?
                         `<div class="wpsr-fb-feed-reactions-icon-sad wpsr-fb-feed-reactions-icon"></div>` : ``
                     }
                     
                     ${currentFeed.angry && currentFeed.angry.summary.total_count ?
                         `<div class="wpsr-fb-feed-reactions-icon-angry wpsr-fb-feed-reactions-icon"></div>` : ``
                     }
                     
                    ${currentFeed.react_count ?
                         `<div class="wpsr-fb-feed-reaction-count">${escapeHtml(currentFeed.react_count)}</div>` : ``
                     }
                </div>
                
                 ${ currentFeed.comments_count ?
                     `<div class="wpsr-fb-feed-comments-count">${escapeHtml(currentFeed.comments_count)}</div>` : ``
                 }
            </div>` : ``
            }
           
           ${additionalSettings.feed_type !== 'video_feed' ?
            `<div class="wpsr-feed-popup-comments-wrapper">
                <div class="wpsr-feed-popup-comments-wrapper-inner">
                    ${currentPopupSettings.display_caption === 'true' ?
                        `<div class="wpsr-feed-popup-comment">
                            <div class="wpsr-feed-popup-comment-inner">
                                ${additionalSettings.feed_type !== 'event_feed' ?
                                    `<div class="wpsr-feed-popup-comment-text" dir="auto">
                                        ${this.renderMessage()}
                                        ${additionalSettings.feed_type !== 'album_feed' ? this.renderName() : ''}
                                    </div>` : ``
                                }
                                ${additionalSettings.feed_type === 'event_feed' ? this.rednderEventPopup() : ''}
                            </div>
                          </div>` : ``
                    }
                    
                  ${currentPopupSettings.display_comments === 'true' && currentFeed.comments && currentFeed.comments.data ? Object.keys(currentFeed.comments.data).map(function (key) {
                        return `<div class="wpsr-feed-popup-comment">
                            <div class="wpsr-feed-popup-comment-inner wpsr-feed-popup-comment-list">
                                <div class="wpsr-feed-popup-comment-text wpsr-feed-popup-comment-item" dir="auto">
                                    ${currentPopupSettings.display_comments_user_picture === 'true' && !optimizedImages && currentFeed.comments.data[key].from.picture ?
                                        `<img class="wpsr-feed-popup-comment-user-avatar" src="${escapeHtmlAttr(currentFeed.comments.data[key].from.picture.data.url)}" alt="${escapeHtmlAttr(currentFeed.comments.data[key].from.name)}">` : ``
                                    }
                                    <div class="wpsr-feed-popup-comment-group">
                                        <span>${escapeHtml(currentFeed.comments.data[key].from.name)}</span>
                                        <p>${formatText(currentFeed.comments.data[key].message)}</p>
                                    </div>
                                </div>
                                </div>
                          </div>`
                        }).join('') : '' }
                </div>
              </div>` : ``
            }
          
           ${additionalSettings.feed_type !== 'video_feed' && currentPopupSettings.display_cta_btn === 'true' ? 
            `<div class="wpsr-feed-popup-view-post-cta">
                <a href="${wpsrEscapeUrl(albumCta ? albumCta : cta_url)}" target="_self">
                  <span class="wpsr-icon icon-facebook-square"></span>
                  <span>${escapeHtml(window.wpsr_ajax_params.view_on_fb)}</span>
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

    renderVideo() {
        if(additionalSettings.feed_type === 'video_feed' || additionalSettings.feed_type === 'video_playlist_feed') {
            return `<div class="wpsr-fb-feed-popup-video-player wpsr-feed-popup-media ${optimizedImages ? 'wpsr-optimize-media' : ''}">
                <div>

                ${optimizedImages ?
                    `<a class="wpsr-optimize-image-wrapper" href="${escapeHtmlAttr(`https://www.facebook.com/${currentFeed.permalink_url}?autoplay=1`)}" target="_blank"><img src="${escapeHtmlAttr(currentFeed.media_url)}" alt="${escapeHtmlAttr(currentFeed.description ? currentFeed.description : '')}" class="${optimizedImages ? 'wpsr-video-optimized-img' : ''}"><div class="wpsr-fb-feed-video-play"><div class="wpsr-fb-feed-video-play-icon"></div></div></a>` :
                    !wpsrIsEmbeddable(currentFeed) ?
                    this.renderNonEmbeddableVideo(`https://www.facebook.com${currentFeed.permalink_url}`) :
                    `<div class="wpsr-feed-popup-loader wpsr-popup-loading">
                    <div class="wpsr-spinner-animation"></div>
                </div><iframe id="wpsr-feed-popup-video-iframe" src="${escapeHtmlAttr(wpsrVideoEmbedUrl(`https://www.facebook.com${currentFeed.permalink_url}`))}" allowfullscreen="true" frameborder="0" scrolling="no" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture">
                    </iframe>`
                }
            </div>
            </div>`
        }

        return '';
    },

    // Facebook restricts framing per video, so play its own mp4 where one exists.
    renderTimelineVideo(videoUrl) {
        let poster = wpsrVideoThumbnail(currentFeed);
        let attachment = currentFeed.attachments && currentFeed.attachments.data ? currentFeed.attachments.data[0] : null;
        // Animated images are gifs in disguise: silent, and expected to loop.
        let gifAttrs = attachment && attachment.type === 'animated_image_video' ? ' loop muted' : '';

        // src sits on the element, not a <source> child, so a failed load fires
        // error here rather than only on the child and reaches the fallback.
        return `<video id="wpsr-feed-popup-video" class="wpsr-feed-popup-video-player" controls autoplay playsinline preload="metadata" src="${escapeHtmlAttr(videoUrl)}" type="video/mp4"${gifAttrs}${poster ? ` poster="${escapeHtmlAttr(poster)}"` : ''}></video>`
    },

    // A signed cdn source can expire before the feed cache refreshes, so hand
    // the slot back to facebook instead of leaving dead controls behind.
    replaceFailedVideo($video) {
        let attachment = currentFeed.attachments && currentFeed.attachments.data ? currentFeed.attachments.data[0] : null;
        let watchUrl = attachment && attachment.url ? attachment.url
            : currentFeed.permalink_url ? currentFeed.permalink_url : '';

        if (!watchUrl) {
            return;
        }

        if (!wpsrIsEmbeddable(currentFeed)) {
            $video.replaceWith(this.renderNonEmbeddableVideo(watchUrl));
            return;
        }

        // The iframe is absolutely positioned, so restore the aspect-ratio box
        // that the <video> branch deliberately leaves off.
        $video.closest('.wpsr-feed-popup-media').addClass('wpsr-gdpr-off');
        $video.replaceWith(`<iframe id="wpsr-feed-popup-video-iframe" src="${escapeHtmlAttr(wpsrVideoEmbedUrl(watchUrl))}" allowtransparency="true" allowfullscreen="true" frameborder="0" scrolling="no" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture"></iframe>`);
    },

    renderNonEmbeddableVideo(watchUrl) {
        let thumbnail = wpsrVideoThumbnail(currentFeed);

        return `<a class="wpsr-fb-feed-video-not-embeddable" href="${wpsrEscapeUrl(watchUrl)}" target="_blank" rel="nofollow">
            ${thumbnail ? `<img src="${escapeHtmlAttr(thumbnail)}" alt="${escapeHtmlAttr(currentFeed.description ? currentFeed.description : '')}">` : ''}
            <div class="wpsr-fb-feed-video-play"><div class="wpsr-fb-feed-video-play-icon"></div></div>
            <span class="wpsr-fb-feed-video-not-embeddable-note">${escapeHtml(window.wpsr_ajax_params.view_on_fb)}</span>
        </a>`
    },

    renderAvatar() {
        if (additionalSettings.feed_type === 'event_feed') return '';
        let picture = optimizedImages ? currentFeed.user_avatar : currentFeed.from && currentFeed.from.picture ? currentFeed.from.picture.data.url : '';
        let user_name = currentFeed.from ? currentFeed.from.name : '';
        let id = currentFeed.from ? currentFeed.from.id : '';

        return currentPopupSettings.display_profile_photo === 'true' ?
            `<a class="wpsr-feed-popup-user-photo" href="https://www.facebook.com/${escapeHtmlAttr(id)}" target="_blank" title="${escapeHtmlAttr(user_name)}">
              <img src="${escapeHtmlAttr(picture)}" />
            </a>` : '';
    },

    renderUserName() {
        let user_name = currentFeed.from ? currentFeed.from.name : '';
        let id = currentFeed.from ? currentFeed.from.id : '';

        return currentPopupSettings.display_username === 'true' ?
            `<div class="wpsr-feed-popup-user-name" dir="auto">
                <a href="https://www.facebook.com/${escapeHtmlAttr(id)}" target="_blank" title="${escapeHtmlAttr(user_name)}">${escapeHtml(user_name)}</a>
              </div>` : '';
    },

    renderDate(){
        return (currentPopupSettings.display_date === 'true' && currentFeed.created_time ) ?
            `<div class="wpsr-feed-popup-date">
               <time datetime="${escapeHtmlAttr(currentFeed.created_time)}" title="${escapeHtmlAttr(currentFeed.created_time)}">${escapeHtml(currentFeed.created_time)}</time>
            </div>` : '';
    },

    renderMessage() {
        if (additionalSettings.feed_type === 'album_feed') {
            return albumMessage !== undefined ? ` <p>${formatText(albumMessage, 'https://facebook.com/hashtag/')}</p>` : ``;
        } else {
            return currentFeed.message !== undefined ? ` <p>${formatText(currentFeed.message, 'https://facebook.com/hashtag/')}</p>` : ``;
        }
    },

    renderName()
    {
            return currentFeed.name !== undefined ? ` <p>${formatText( currentFeed.name, 'https://facebook.com/hashtag/' )}</p>` : ``;
    },

    rednderEventPopup()
    {
        return `
            <div class="wpsr-feed-popup-user-info wpsr-feed-popup-event-info">     
                <div class="wpsr-feed-popup-group">
                    <div class="wpsr-feed-popup-user-name" dir="auto">
                        <a href="https://www.facebook.com/${escapeHtmlAttr(currentFeed.id)}" target="_blank" title="${escapeHtmlAttr(currentFeed.name)}">${escapeHtml(currentFeed.name)}</a>
                    </div>
                </div>
            </div>
                
            <div class="wpsr-feed-popup-event">
              <div class="wpsr-feed-popup-event-item-icon">
                <i class="dashicons dashicons-groups"></i>
              </div>
              <div class="wpsr-feed-popup-event-item">
                ${escapeHtml(String((currentFeed.interested_count || 0) +( currentFeed.attending_count || 0) + (currentFeed.declined_count || 0) + (currentFeed.noreply_count ||0)))}
                ${window.wpsr_ajax_params.people_responded}
              </div>
            </div>
        
            <div class="wpsr-feed-popup-event">
              <div class="wpsr-feed-popup-event-item-icon">
                <i class="dashicons dashicons-location"></i>
              </div>
              ${currentFeed.is_online ? 
                `<div class="wpsr-feed-popup-event-item wpsr-popup-location">
                    ${window.wpsr_ajax_params.online_event}
                </div>` : 
                `<div class="wpsr-feed-popup-event-item wpsr-popup-location">
                    ${escapeHtml(currentFeed.place && currentFeed.place.name)}
                </div>`
              }
            </div>   
            ${currentPopupSettings.display_date === 'true' && `
                <div class="wpsr-feed-popup-event">
                  <div class="wpsr-feed-popup-event-item-icon">
                    <i class="dashicons dashicons-calendar-alt"></i>
                  </div>
                      <div class="wpsr-feed-popup-event-item wpsr-feed-popup-date" >
                        <time datetime="${escapeHtmlAttr(currentFeed.start_time)}" title="${escapeHtmlAttr(currentFeed.start_time)}">${escapeHtml(currentFeed.start_time)}</time>
                        ${currentFeed.end_time ? `
                            - <time datetime="${escapeHtmlAttr(currentFeed.end_time)}" title="${escapeHtmlAttr(currentFeed.end_time)}">${escapeHtml(currentFeed.end_time)}</time>
                        ` : ''}
                      </div>
                </div>`
            }
            ${currentPopupSettings.display_caption === 'true' && `
                <div class="wpsr-feed-popup-description-text" dir="auto">
                  <p>${formatText(currentFeed.description, 'https://facebook.com/hashtag/')}</p>
                </div>`
            }
    
            ${currentFeed.category && `
                <div class="wpsr-feed-popup-chip" v-if="feed.category">
                  <div class="wpsr-feed-popup-chip-item">
                    <span>${escapeHtml(currentFeed.category)}</span>
                  </div>
                </div>`
            }
        `
    },

    renderPhoto() {
        if(currentFeed.attachments && currentFeed.attachments.data && currentFeed.attachments.data[0].type === 'video_inline' && additionalSettings.feed_type !== 'event_feed') {
            return '';
        }
        let photo = '';
        let altText = '';

        if(additionalSettings.feed_type === 'timeline_feed' && currentFeed.status_type !== 'added_video') {
            if(currentFeed.media_url && optimizedImages) {
                photo = currentFeed.media_url;
            } else if( currentFeed.attachments && currentFeed.attachments.data && currentFeed.attachments.data[0].media && currentFeed.attachments.data[0].media.image.src) {
                photo = currentFeed.attachments.data[0].media.image.src;
            }
           // altText = this.renderMessage();
        }
        if(additionalSettings.feed_type === 'photo_feed'){
            if(currentFeed.media_url && optimizedImages) {
                photo = currentFeed.media_url;
            }else{
                photo = currentFeed.images && currentFeed.images[2] ? currentFeed.images[2]['source'] : '#';
            }
            //altText = this.renderName();
        }

        if(additionalSettings.feed_type === 'album_feed'){
            let activeAlbums = $('.wpsr-album-cover-photo-wrapper-inner.active');
            let albumId = activeAlbums.attr('id');
            let allAlums = window.WPSR_FacebookFeedFrontEndJson[templateId];

            let album = allAlums.find(function (album) {
                return album.id === albumId;
            });

            currentFeed = album;
            totalFeed = album.photos && album.photos.data.length;
            photo = album.photos && album.photos.data ? album.photos.data[feedId].source : '#';
            albumCta = album.photos && album.photos.data ? album.photos.data[feedId].link : '#';
            albumMessage = album.photos && album.photos.data ? album.photos.data[feedId].name : '';

            if(optimizedImages && currentFeed && currentFeed.media_url && currentFeed.photos && currentFeed.photos.data && currentFeed.photos.data[feedId]) {
                photo = currentFeed.photos.data[feedId].media_url;
            }
            //altText = this.renderName();
        }

        if(additionalSettings.feed_type === 'event_feed'){
            photo = currentFeed.cover.source;
            if(currentFeed.media_url && optimizedImages) {
                photo = currentFeed.media_url;
            }
        }

        if(additionalSettings.feed_type === 'single_album_feed' && currentFeed.images && currentFeed.images.length > 0){
            photo = currentFeed.images[0].source;
            if(currentFeed.media_url && optimizedImages) {
                photo = currentFeed.media_url;
            }
            
        }


        if(photo){
            return `<div class="wpsr-feed-popup-photo-media wpsr-popup-photo" > <div class="wpsr-feed-popup-loader wpsr-popup-loading">
                      <div class="wpsr-spinner-animation"></div>
                    </div><img src="${escapeHtmlAttr(photo)}" target="_blank"/></div>`;
        } else {
           return photo;
        }
    },

    appendFeed(parent, templateId, feedId) {

        if( window.WPSR_FacebookFeedAdditionalSettings && window.WPSR_FacebookFeedAdditionalSettings[templateId] ) {
            additionalSettings = window.WPSR_FacebookFeedAdditionalSettings[templateId];
        }
        
        if( window.WPSR_FacebookFeedFrontEndJson && window.WPSR_FacebookFeedFrontEndJson[templateId] && window.WPSR_FacebookFeedFrontEndJson[templateId][feedId] && additionalSettings.feed_type !== 'album_feed') {
            document.body.classList.add('wpsr-feed-popup-active');
            currentFeed = window.WPSR_FacebookFeedFrontEndJson[templateId][feedId];
            postId = currentFeed.id || null;
            userName = currentFeed.page_id || '';
        }else if(window.WPSR_FacebookFeedFrontEndJson && window.WPSR_FacebookFeedFrontEndJson[templateId] && additionalSettings.feed_type === 'album_feed'){
            let activeAlbums = $('.wpsr-album-cover-photo-wrapper-inner.active');
            let albumId = activeAlbums.attr('id');
            let allAlums = window.WPSR_FacebookFeedFrontEndJson[templateId];
            let album = allAlums.find(function (album) {
                return album.id === albumId;
            });
            currentFeed = album;
        }
        if( window.WPSR_FacebookFeedPopupSettings && window.WPSR_FacebookFeedPopupSettings[templateId] ) {
            currentPopupSettings = window.WPSR_FacebookFeedPopupSettings[templateId];
        }
        
        
        if( currentPopupSettings ) {
            let data = this.renderPopupHtml(currentFeed, additionalSettings, currentPopupSettings);
            wpsrShowPopup(parent, data);
            let commentBoxHeight = parent.find('.wpsr-feed-popup-comments-wrapper-inner').innerHeight();
            if (commentBoxHeight && commentBoxHeight > 270) {
                parent.find('.wpsr-feed-popup-comments-wrapper').toggleClass('wpsr-feed-popup-scrollbar');
            }

            if (currentFeed.attachments && currentFeed.comments.data.length > 5) {
                parent.find('.wpsr-feed-popup-comments-wrapper').toggleClass('wpsr-feed-popup-have-comments');
            }

            let video = jQuery("#wpsr-feed-popup-video");
            if(video.length) {
                video.on('error', () => this.replaceFailedVideo(video));
                video[0].play();
            }
        }
    },
    activePopupCarousel() {
        if(currentFeed.attachments && currentFeed.attachments.data && currentFeed.attachments.data[0].subattachments) {
            const swiper = new Swiper('.wpsr-feed-popup-carousel-wrapper', {
                slidesPerView: 1,
                slidesPerGroup: 1,
                pagination: {
                    el: '.wpsr-swiper-pagination',
                    clickable: true
                },
                navigation: {
                    nextEl: '.wpsr-swiper-next',
                    prevEl: '.wpsr-swiper-prev',
                },
                on: {
                    slideChange: function() {
                        // Pause all videos when slide changes
                        const allVideos = document.querySelectorAll('.wpsr-feed-popup-carousel-video');
                        allVideos.forEach(video => {
                            if (!video.paused) {
                                video.pause();
                            }
                        });
                        
                        // Play video if current slide contains a video
                        const activeSlide = this.slides[this.activeIndex];
                        const video = activeSlide.querySelector('.wpsr-feed-popup-carousel-video');
                        if (video) {
                            // Add a small delay to ensure the slide transition is complete
                            setTimeout(() => {
                                video.play().catch(e => {
                                    console.log('Video autoplay failed:', e);
                                });
                            }, 300);
                        }
                    },
                    init: function() {
                        // Play first video if it exists
                        const firstSlide = this.slides[0];
                        const firstVideo = firstSlide.querySelector('.wpsr-feed-popup-carousel-video');
                        if (firstVideo) {
                            setTimeout(() => {
                                firstVideo.play().catch(e => {
                                    console.log('First video autoplay failed:', e);
                                });
                            }, 500);
                        }
                    }
                }
            });
        }
    },

    /**
     * Handle video clicks in the main feed (outside popup)
     */
    handleMainFeedVideoClick() {
        const $that = this;
        $('body').off('click', '.wpsr-fb-feed-video-thumbnail').on('click', '.wpsr-fb-feed-video-thumbnail', function(e) {
            e.preventDefault();
            const $this = $(this);
            const videoUrl = $this.data('video-url');
            const displayMode = $this.data('display-mode');
            
            if (videoUrl && displayMode === 'popup') {
                // Trigger popup for video
                const templateId = $this.closest('[data-template-id]').data('template-id');
                const feedId = $this.closest('[data-index]').data('index');
                
                if (templateId && feedId !== undefined) {
                    // Create a temporary element to trigger popup
                    const tempElement = $('<div>', {
                        'data-template-id': templateId,
                        'data-index': feedId,
                        'data-playmode': 'popup'
                    });
                    
                    // Trigger the popup
                    $that.checkFacebookFeedType(e, tempElement[0]);
                }
            }
        });
    },
    renderCarousel(){        
        return `<div class="wpsr-feed-popup-carousel-wrapper swiper-container">
                    <div class="swiper-wrapper">
                       ${ Object.keys(currentFeed.attachments.data[0].subattachments.data).map(function (key) {
                            const attachment = currentFeed.attachments.data[0].subattachments.data[key];
                            const attachmentType = attachment.type;
                            
                            if (attachmentType === 'video') {
                                // Handle video attachments
                                const videoUrl = this.getVideoUrlFromAttachment(attachment);
                                const thumbnailUrl = attachment.media && attachment.media.image ? attachment.media.image.src : '';
                                
                                if (videoUrl) {
                                    return `<div class="swiper-slide wpsr-video-slide">
                                        <div class="wpsr-feed-popup-video-container">
                                            <video 
                                                class="wpsr-feed-popup-carousel-video"
                                                controls 
                                                preload="metadata"
                                                poster="${escapeHtmlAttr(thumbnailUrl)}"
                                                data-video-url="${escapeHtmlAttr(videoUrl)}"
                                            >
                                                <source src="${escapeHtmlAttr(videoUrl)}" type="video/mp4">
                                                Your browser does not support the video tag.
                                            </video>
                                        </div>
                                    </div>`;
                                } else {
                                    return `<div class="swiper-slide wpsr-image-slide">
                                        <img src="${escapeHtmlAttr(thumbnailUrl)}" alt="${escapeHtmlAttr(wpsrHtmlToText(currentFeed.message))}" class="wpsr-feed-popup-carousel-image" style="width: 100%; height: auto; max-height: 70vh; object-fit: contain;">
                                        <div class="wpsr-fb-feed-video-play">
                                            <div class="wpsr-fb-feed-video-play-icon"></div>
                                        </div>
                                    </div>`;
                                }
                            } else {
                                // Handle image attachments
                                return `<div class="swiper-slide wpsr-image-slide">
                                    <img src="${escapeHtmlAttr(attachment.media.image.src)}" alt="${escapeHtmlAttr(wpsrHtmlToText(currentFeed.message))}" class="wpsr-feed-popup-carousel-image">
                                </div>`;
                            }
                        }.bind(this)).join('') }
                    </div>
              
                    <div class="wpsr-swiper-prev-next wpsr-swiper-next icon-arrow-circle-o-right"></div>
                    <div class="wpsr-swiper-prev-next wpsr-swiper-prev icon-arrow-circle-o-left"></div>
                    <div class="wpsr-swiper-pagination swiper-pagination"></div>
                </div>`;
    },

    /**
     * Get video URL from sub-attachment (similar to PHP method)
     */
    getVideoUrlFromAttachment(attachment) {
        const videoPaths = [
            () => attachment.media && attachment.media.source,
            () => attachment.target && attachment.target.url,
            () => attachment.url,
            () => attachment.media && attachment.media.video && attachment.media.video.source,
            () => attachment.media && attachment.media.video && attachment.media.video.hd_quality,
            () => attachment.media && attachment.media.video && attachment.media.video.sd_quality,
            () => attachment.media && attachment.media.video && attachment.media.video.standard_quality,
            () => attachment.media && attachment.media.video && attachment.media.video.low_quality,
            () => attachment.media && attachment.media.video && attachment.media.video.medium_quality
        ];
        
        for (const getPath of videoPaths) {
            const videoUrl = getPath();
            if (videoUrl) {
                return videoUrl;
            }
        }
        
        if (attachment.target && attachment.target.id) {
            const fallbackUrl = `https://www.facebook.com/video.php?v=${attachment.target.id}`;
            return fallbackUrl;
        }
        
        return '';
    },
    renderPagination(e, parent, templateId, feedId){
        e.preventDefault();
        this.appendFeed(parent, templateId, feedId);

        if(currentFeed.attachments && currentFeed.attachments.data && currentFeed.attachments.data[0].subattachments){
            this.activePopupCarousel();
        }
        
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
        wpsrFocusPopupButton(parent, step > 0 ? ['.wpsr-fb-feed-next-btn', '.wpsr-fb-feed-prev-btn'] : ['.wpsr-fb-feed-prev-btn', '.wpsr-fb-feed-next-btn']);
    },

    disableEdgeButtons(parent) {
        wpsrDisablePopupEdges(parent, '.wpsr-fb-feed-prev-btn', '.wpsr-fb-feed-next-btn', feedId, totalFeed);
    },

    hideLoaderOnLoad(parent) {
        parent.find('.wpsr-feed-popup-overlay').find('iframe, img').on('load', function () {
            jQuery('.wpsr-feed-popup-loader').removeClass('wpsr-popup-loading');
        });
    },

    checkFacebookFeedType(e, identifier) {
        let parent = $('body');
        let playMode = $(identifier).data('playmode');
        templateId = $(identifier).data('template-id');
        feedId = $(identifier).data('index');
        feedType = $(identifier).data('feed_type');
        postId = $(identifier).data('post_id');
        imageSize = $(identifier).data('image_size');
        userName = $(identifier).data('user_name');
        hasGdpr = $(identifier).data('has_gdpr');
        optimizedImages = $(identifier).data('optimized_images');
        uploadUrl = window.wpsr_ajax_params.upload_url;
        
        if( window.WPSR_FacebookFeedFrontEndJson && window.WPSR_FacebookFeedFrontEndJson[templateId] && window.WPSR_FacebookFeedFrontEndJson[templateId][feedId] && feedType !== 'album_feed' ) {
            currentFeed = window.WPSR_FacebookFeedFrontEndJson[templateId][feedId];
        }

        if( window.WPSR_FacebookFeedFrontEndJson && window.WPSR_FacebookFeedFrontEndJson[templateId] ){
            totalFeed = window.WPSR_FacebookFeedFrontEndJson[templateId].length;
        }

        if( playMode === 'popup') {
            this.appendFeed($('body'), templateId, feedId);

            this.disableEdgeButtons(parent);

            let $that = this;
            $('body').off('click', '.wpsr-fb-feed-next-btn').on('click', '.wpsr-fb-feed-next-btn', function(e) {
                e.stopPropagation();
                $that.movePost(e, parent, 1);
            });

            $('body').off('click', '.wpsr-fb-feed-prev-btn').on('click', '.wpsr-fb-feed-prev-btn', function(e) {
                e.stopPropagation();
                $that.movePost(e, parent, -1);
            });

            if (currentFeed.status_type === "shared_story") {
                return false;
            } else {
                this.hideLoaderOnLoad(parent);
                this.activePopupCarousel();
            }
            e.preventDefault();
        }
    },
}
