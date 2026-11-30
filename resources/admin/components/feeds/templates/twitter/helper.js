function generateUserPermalink(str) {
    if (str) {
        return str.replace(/[@]+[A-Za-z0-9-_]+/g, function (name) {
            let username = name.replace("@", "");
            return '<a href="https://twitter.com/' + username + '" target="_blank">' + name + '</a>';
        });
    }
}

// "&" stays as is: Twitter already sends it as an entity.
function escapeTweetText(str) {
    return String(str)
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/**
 * Build the tweet HTML from third-party text.
 *
 * @param {string} content - Raw tweet text
 * @param {Array} urls - Tweet URL entities
 * @param {Function} linkHashtags - Turns hashtags in escaped text into links
 * @returns {string} Escaped text with links
 */
function formatTweetText(content, urls, linkHashtags) {
    if (!content) return '';

    const entities = (urls || []).filter((url) => url && url.expanded_url && url.display_url);
    const links = [];

    // Links wait behind markers so mention and hashtag linking cannot rewrite their markup.
    let text = content.replace(/[\uE000\uE001]/g, ' ');
    const source = text;

    entities.forEach((url) => {
        if (url.expanded_url.includes('twitter') || !/^https?:\/\//i.test(url.expanded_url)) return;

        const marker = '\uE000' + links.length + '\uE001';
        links.push('<a href="' + escapeTweetText(url.expanded_url) + '" target="_blank">' + escapeTweetText(url.display_url) + '</a> ');
        text = text.replace(source.substring(url.start, url.end + 4), () => marker);
    });

    entities.forEach((url) => {
        if (url.expanded_url.includes('twitter') && url.url) {
            text = text.replace(url.url, '');
        }
    });

    // The odd parts are the link indexes captured by the split.
    return text.split(/\uE000(\d+)\uE001/).map((part, index) => {
        if (index % 2) return links[part];
        return part ? linkHashtags(generateUserPermalink(escapeTweetText(part))) : '';
    }).join('');
}

function getVideoUrl(media) {
    if (media.variants) {
        let variants = media.variants;
        for (let index = 0; index < variants.length; ++index) {
            let variant = variants[index];
            if (variant.content_type === 'video/mp4') {
                return variant.url;
            }
        }
    }
}

function mediaClass(media) {
    if(!media) return;
    let className = 'wpsr-feed-photo';
    if (media.type === 'animated_gif') {
        className = 'wpsr-feed-animated_gif';
    } else if(media.type === 'video') {
        className = 'wpsr-feed-video';
    }

    return className;
}

export {generateUserPermalink,formatTweetText,getVideoUrl,mediaClass}