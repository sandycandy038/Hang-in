import React from 'react';

export default function EmojiText({ text = '', className = '' }) {
  return <span className={className} style={{ fontFamily: "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif" }}>{text}</span>;
}
