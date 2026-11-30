<template>
    <p class="wpsr-tweet-text" dir="auto" v-html="twitterTextValidate(feed, feed.text, feed.entities && feed.entities.urls ? feed.entities.urls : [])" v-if="feed_settings && feed_settings.advance_settings.tweet_text === 'true'">
    </p>

</template>

<script type="text/babel">
import {formatTweetText} from "../helper";

export default {
  name: 'tweet',
  props: ['feed', 'feed_settings'],
  methods:{
    // formatTweetText
    twitterTextValidate(feed, content, urls) {
      const tweet = formatTweetText(content, urls, (text) => this.generateURLsFromHashTag(text, 'https://twitter.com/hashtag/'));
      return this.nl2br(tweet);
    },
  }
}
</script>