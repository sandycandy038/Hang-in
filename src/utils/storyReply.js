const STORY_REPLY_PREFIX = '[hangin-story-reply:v1]';

export function createStoryReplyText(value) {
  return `${STORY_REPLY_PREFIX}${JSON.stringify(value)}`;
}

export function parseStoryReplyText(text) {
  if (typeof text !== 'string') return null;
  if (text.startsWith(STORY_REPLY_PREFIX)) {
    try {
      const value = JSON.parse(text.slice(STORY_REPLY_PREFIX.length));
      return typeof value.reply === 'string' && typeof value.author === 'string' ? value : null;
    } catch {
      return null;
    }
  }

  const legacy = text.match(/^Story reply\s*(?:·|Â·)\s*([^\r\n]*)\r?\n(?:“|â€œ)([^\r\n]*?)(?:”|â€)\r?\n\r?\n([\s\S]*)$/);
  return legacy ? {
    author: legacy[1].trim() || 'Member',
    caption: legacy[2].trim(),
    mediaType: /video story/i.test(legacy[2]) ? 'video' : 'image',
    reply: legacy[3].trim(),
  } : null;
}

export function directMessagePreview(text) {
  const storyReply = parseStoryReplyText(text);
  return storyReply ? `Story reply · ${storyReply.author}` : text;
}
