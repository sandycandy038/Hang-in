// src/constants/permissions.js

export const DEFAULT_PERMISSIONS = {
  // 1. General Permissions / صلاحيات عامة
  VIEW_CHANNELS: true,
  MANAGE_CHANNELS: false,
  MANAGE_ROLES: false,
  MANAGE_EXPRESSIONS: false,
  VIEW_AUDIT_LOG: false,
  VIEW_SERVER_INSIGHTS: false,
  MANAGE_WEBHOOKS: false,
  MANAGE_SERVER: false,
  
  // 2. Membership Permissions / صلاحيات الأعضاء
  CREATE_INVITE: true,
  CHANGE_NICKNAME: true,
  MANAGE_NICKNAMES: false,
  KICK_MEMBERS: false,
  BAN_MEMBERS: false,
  TIMEOUT_MEMBERS: false,

  // 3. Text Channel Permissions / صلاحيات القنوات النصية
  SEND_MESSAGES: true,
  SEND_MESSAGES_IN_THREADS: true,
  CREATE_PUBLIC_THREADS: true,
  CREATE_PRIVATE_THREADS: false,
  EMBED_LINKS: true,
  ATTACH_FILES: true,
  ADD_REACTIONS: true,
  USE_EXTERNAL_EMOJIS: true,
  USE_EXTERNAL_STICKERS: true,
  MENTION_EVERYONE: false,
  MANAGE_MESSAGES: false,
  MANAGE_THREADS: false,
  READ_MESSAGE_HISTORY: true,
  SEND_TTS_MESSAGES: false,
  USE_APPLICATION_COMMANDS: true,

  // 4. Voice Channel Permissions / صلاحيات القنوات الصوتية
  CONNECT: true,
  SPEAK: true,
  VIDEO: true,
  USE_SOUNDBOARD: true,
  USE_EXTERNAL_SOUNDS: false,
  USE_VOICE_ACTIVITY: true,
  PRIORITY_SPEAKER: false,
  MUTE_MEMBERS: false,
  DEAFEN_MEMBERS: false,
  MOVE_MEMBERS: false,

  // 5. Stage & Events Permissions / صلاحيات المسرح والفعاليات
  REQUEST_TO_SPEAK: true,
  CREATE_EVENTS: false,
  MANAGE_EVENTS: false,

  // 6. Advanced Permissions / صلاحيات متقدمة
  ADMINISTRATOR: false,
  USE_EMBEDDED_ACTIVITIES: true,
};