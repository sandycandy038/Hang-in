import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { LANGUAGE_CODES, RTL_LANGUAGE_CODES } from './languages';

const shared = {
  en: {
    theme_cocoa: 'Cocoa Brown',
    explore: 'Explore', dms: 'Direct Messages', classified: 'Classified', site_admin: 'Site Admin',
    search_placeholder: 'Search servers by name or description...', discover_title: 'Discover active servers',
    join_hang: 'Join server', stars: 'Favorites', members: 'Members', private: 'Private', official: 'Official',
    settings: 'Settings', language: 'Language', choose_language: 'Choose your language',
    language_help: 'Your choice is saved on this device and applied across the app.', search_languages: 'Search languages...',
    language_default: 'English is the default language.', stories: 'Stories', shop: 'Shop',
    create_or_join: 'Create or join a server', sign_in: 'Sign in / Register',
    find_favorite: 'Find Your Next Favorite', explore_description: 'Explore public and private spaces created by the community. Join rooms, share ideas, and connect in real time.',
    active_hangs: 'Active Servers ({{count}})', no_hangs: 'No servers found', create_first_hang: 'Be the first to create one using the (+) button on the left sidebar!',
    theme: 'Theme', theme_purple: 'Galaxy Purple (Default)', theme_cyberpunk: 'Cyberpunk Neon', theme_obsidian: 'Dark Obsidian',
    group_direct_messages: 'Group direct messages', your_groups: 'Your groups', create_group: 'Create group',
    close: 'Close', messages: 'Messages', group_conversation: 'Group conversation',
    create_your_first_group: 'Create your first group.',
    add_member_by_username: 'Add member by username', start_conversation: 'Start the conversation.',
    create_group_conversation: 'Create a group conversation',
    create_group_hint: 'Create a private group, add friends, and keep your conversation in one place.',
    new_conversation: 'New conversation', group_name: 'Group name', add_group_picture: 'Add a group picture',
    find_people_by_username: 'Find people by username', cancel: 'Cancel', people_selected: '{{count}} people selected',
  },
  ar: {
    no_one: 'لا أحد', group_invites: 'من يمكنه إضافتك إلى الجروبات', group_invites_help: 'اختاري من يُسمح له بدعوتك إلى محادثات الجروبات.', whats_new: 'ما الجديد', whats_new_help: 'نظرة سريعة على آخر تحديثات HangIn.', group_invites_update: 'خصوصية دعوات الجروبات', group_invites_update_help: 'يمكنك تحديد من يُسمح له بإضافتك: الجميع أو الأصدقاء أو لا أحد.', profile_music_update: 'موسيقى عند فتح البروفايل', profile_music_update_help: 'اختاري ملفًا صوتيًا من جهازك ليبدأ عند فتح أحد لبروفايلك.', music_widget_update: 'ويدجت الموسيقى', music_widget_update_help: 'أضيفي بطاقة أغنية مستقلة بغلاف ومغنٍ ومدة وزر تشغيل خاص.',
    theme_cocoa: 'بني الكاكاو',
    explore: 'استكشاف', dms: 'الرسائل الخاصة', classified: 'لوحة الإشراف', site_admin: 'إدارة الموقع',
    search_placeholder: 'ابحث عن السيرفرات بالاسم أو الوصف...', discover_title: 'اكتشف السيرفرات النشطة',
    join_hang: 'انضم للسيرفر', stars: 'المفضلة', members: 'الأعضاء', private: 'خاص', official: 'رسمي',
    settings: 'الإعدادات', language: 'اللغة', choose_language: 'اختاري لغة الموقع',
    language_help: 'يُحفظ اختيارك على هذا الجهاز ويُطبّق على التطبيق كله.', search_languages: 'ابحثي عن لغة...',
    language_default: 'الإنجليزية هي اللغة الافتراضية.', stories: 'القصص', shop: 'المتجر',
    create_or_join: 'إنشاء سيرفر أو الانضمام إليه', sign_in: 'تسجيل الدخول / إنشاء حساب',
    find_favorite: 'ابحثي عن مكانك المفضل', explore_description: 'اكتشفي المساحات العامة والخاصة، وانضمي للغرف وتواصلي مع المجتمع مباشرة.',
    active_hangs: 'السيرفرات النشطة ({{count}})', no_hangs: 'لا توجد سيرفرات', create_first_hang: 'كوني أول من ينشئ سيرفرًا من زر (+) في الشريط الجانبي.',
    theme: 'المظهر', theme_purple: 'بنفسجي المجرة (افتراضي)', theme_cyberpunk: 'نيون سايبربانك', theme_obsidian: 'أوبسيديان داكن',
    group_direct_messages: 'رسائل الجروبات', your_groups: 'جروباتك', create_group: 'إنشاء جروب',
    close: 'إغلاق', messages: 'الرسائل', group_conversation: 'محادثة جماعية',
    create_your_first_group: 'أنشئ أول جروب لك.',
    add_member_by_username: 'أضف عضوًا باسم المستخدم', start_conversation: 'ابدأ المحادثة.',
    create_group_conversation: 'إنشاء محادثة جروب',
    create_group_hint: 'أنشئ جروبًا خاصًا وأضف أصدقاءك واحتفظ بالمحادثة في مكان واحد.',
    new_conversation: 'محادثة جديدة', group_name: 'اسم الجروب', add_group_picture: 'أضف صورة للجروب',
    find_people_by_username: 'ابحث عن أشخاص باسم المستخدم', cancel: 'إلغاء', people_selected: 'تم تحديد {{count}} أشخاص',
  },
  fr: {
    theme_cocoa: 'Brun cacao',
    explore: 'Explorer', dms: 'Messages privés', classified: 'Modération', site_admin: 'Admin du site',
    search_placeholder: 'Rechercher des serveurs par nom ou description...', discover_title: 'Découvrir les serveurs actifs',
    join_hang: 'Rejoindre', stars: 'Favoris', members: 'Membres', private: 'Privé', official: 'Officiel',
    settings: 'Paramètres', language: 'Langue', choose_language: 'Choisir la langue du site',
    language_help: 'Votre choix est enregistré sur cet appareil et appliqué à toute l’application.', search_languages: 'Rechercher une langue...',
    language_default: 'L’anglais est la langue par défaut.', stories: 'Stories', shop: 'Boutique',
    create_or_join: 'Créer ou rejoindre un serveur', sign_in: 'Connexion / Inscription',
    find_favorite: 'Trouvez votre prochain favori', explore_description: 'Explorez les espaces publics et privés de la communauté. Rejoignez des salons et échangez en temps réel.',
    active_hangs: 'Serveurs actifs ({{count}})', no_hangs: 'Aucun serveur trouvé', create_first_hang: 'Soyez le premier à en créer un avec le bouton (+) dans la barre latérale.',
    theme: 'Thème', theme_purple: 'Violet galaxie (par défaut)', theme_cyberpunk: 'Néon cyberpunk', theme_obsidian: 'Obsidienne sombre',
  },
  ru: {
    theme_cocoa: 'Какао-коричневый',
    explore: 'Обзор', dms: 'Личные сообщения', classified: 'Модерация', site_admin: 'Админ сайта',
    search_placeholder: 'Поиск серверов по названию или описанию...', discover_title: 'Активные серверы',
    join_hang: 'Присоединиться', stars: 'Избранное', members: 'Участники', private: 'Закрытый', official: 'Официальный',
    settings: 'Настройки', language: 'Язык', choose_language: 'Выберите язык сайта',
    language_help: 'Выбор сохраняется на этом устройстве и применяется во всём приложении.', search_languages: 'Поиск языка...',
    language_default: 'Язык по умолчанию — английский.', stories: 'Истории', shop: 'Магазин',
    create_or_join: 'Создать сервер или присоединиться', sign_in: 'Войти / Зарегистрироваться',
    find_favorite: 'Найдите любимый сервер', explore_description: 'Открывайте публичные и закрытые сообщества и общайтесь в реальном времени.',
    active_hangs: 'Активные серверы ({{count}})', no_hangs: 'Серверы не найдены', create_first_hang: 'Создайте первый сервер кнопкой (+) на боковой панели.',
    theme: 'Тема', theme_purple: 'Галактический фиолетовый (по умолчанию)', theme_cyberpunk: 'Киберпанк неон', theme_obsidian: 'Тёмный обсидиан',
  },
  ko: {
    theme_cocoa: '코코아 브라운',
    explore: '둘러보기', dms: '다이렉트 메시지', classified: '관리', site_admin: '사이트 관리',
    search_placeholder: '이름 또는 설명으로 서버 검색...', discover_title: '활성 서버 둘러보기',
    join_hang: '서버 참가', stars: '즐겨찾기', members: '멤버', private: '비공개', official: '공식',
    settings: '설정', language: '언어', choose_language: '사이트 언어 선택',
    language_help: '선택한 언어는 이 기기에 저장되어 앱 전체에 적용됩니다.', search_languages: '언어 검색...',
    language_default: '기본 언어는 영어입니다.', stories: '스토리', shop: '상점',
    create_or_join: '서버 만들기 또는 참가', sign_in: '로그인 / 가입',
    find_favorite: '마음에 드는 서버를 찾아보세요', explore_description: '커뮤니티의 공개 및 비공개 공간을 둘러보고 실시간으로 소통하세요.',
    active_hangs: '활성 서버 ({{count}})', no_hangs: '서버가 없습니다', create_first_hang: '왼쪽 사이드바의 (+) 버튼으로 첫 서버를 만들어 보세요.',
    theme: '테마', theme_purple: '갤럭시 퍼플 (기본값)', theme_cyberpunk: '사이버펑크 네온', theme_obsidian: '다크 옵시디언',
  },
  ja: {
    theme_cocoa: 'ココアブラウン',
    explore: '見つける', dms: 'ダイレクトメッセージ', classified: 'モデレーション', site_admin: 'サイト管理',
    search_placeholder: '名前または説明でサーバーを検索...', discover_title: 'アクティブなサーバーを探す',
    join_hang: '参加', stars: 'お気に入り', members: 'メンバー', private: '非公開', official: '公式',
    settings: '設定', language: '言語', choose_language: 'サイトの言語を選択',
    language_help: '選択した言語はこの端末に保存され、アプリ全体に適用されます。', search_languages: '言語を検索...',
    language_default: '既定の言語は英語です。', stories: 'ストーリー', shop: 'ショップ',
    create_or_join: 'サーバーを作成または参加', sign_in: 'ログイン / 登録',
    find_favorite: 'お気に入りのサーバーを見つけよう', explore_description: 'コミュニティの公開・非公開スペースを探して、リアルタイムで交流しましょう。',
    active_hangs: 'アクティブなサーバー ({{count}})', no_hangs: 'サーバーが見つかりません', create_first_hang: '左のサイドバーの (+) ボタンから最初のサーバーを作成できます。',
    theme: 'テーマ', theme_purple: 'ギャラクシーパープル (既定)', theme_cyberpunk: 'サイバーパンクネオン', theme_obsidian: 'ダークオブシディアン',
  },
};

const settingsTranslations = {
  en: {
    appearance: 'Appearance & Theme', account_data: 'Account', sound_font: 'Sound & Font', privacy: 'Privacy', account_safety: 'Account Safety', log_out: 'Log out', close_settings: 'Close settings',
    appearance_title: 'Choose an app theme', appearance_help: 'Theme colors apply across the page, header, sidebar, and buttons.',
    privacy_help: 'Choose who can see your profile details and set the default audience for stories.',
    privacy_socials: 'Connected accounts', privacy_socials_help: 'Social accounts shown on your profile.', privacy_status: 'Online status', privacy_status_help: 'Your online, idle, do not disturb, or offline status.', privacy_game: 'Favorite game', privacy_game_help: 'The game shown on your profile board.', privacy_collection: 'Decoration collection', privacy_collection_help: 'Your featured avatar decorations.', privacy_mood: 'Mood and status text', privacy_mood_help: 'Your profile status and mood.',
    everyone: 'Everyone', friends: 'Friends', only_me: 'Only me', no_one: 'No one', group_invites: 'Who can add you to groups', group_invites_help: 'Choose who can invite you into a group conversation.', whats_new: "What's new", whats_new_help: 'A quick look at the latest HangIn updates.', group_invites_update: 'Group invitation privacy', group_invites_update_help: 'You can now choose whether everyone, friends, or nobody can add you to groups.', profile_music_update: 'Music on profile open', profile_music_update_help: 'Choose an audio file from your device to play when someone opens your profile.', music_widget_update: 'Profile music widget', music_widget_update_help: 'Add a separate song card with its own cover, artist, duration, and play button.', story_audience: 'Default story audience', story_audience_help: 'You can change the audience when posting a story.', my_servers: 'People in my servers', saving: 'Saving...', save_privacy: 'Save privacy settings', privacy_saved: 'Privacy settings saved.', privacy_save_error: 'Could not save privacy settings: {{error}}', no_matching_languages: 'No matching languages.',
    notification_sounds: 'Notification sounds', notification_sounds_help: 'Play a sound when messages arrive', enabled: 'Enabled', disabled: 'Disabled', font_size: 'Font size', small: 'Small', medium: 'Medium', large: 'Large', account_good: 'Your account is in good standing', no_violations: 'There are no violations on your account.', violation_history: 'Violation history', no_violations_recorded: 'Great! You have no recorded violations.',
  },
  ar: {
    appearance: 'المظهر والثيم', account_data: 'الحساب والبيانات', sound_font: 'الصوت والخط', privacy: 'الخصوصية', account_safety: 'أمان الحساب والمخالفات', log_out: 'تسجيل الخروج', close_settings: 'إغلاق الإعدادات',
    appearance_title: 'اختيار ثيم التطبيق', appearance_help: 'تُطبّق ألوان الثيم على الصفحة والرأس والشريط الجانبي والأزرار.',
    privacy_help: 'اختاري من يمكنه رؤية تفاصيل ملفك وحددي جمهور القصص الافتراضي.',
    privacy_socials: 'الحسابات المرتبطة', privacy_socials_help: 'حسابات التواصل التي تظهر في ملفك.', privacy_status: 'حالة الاتصال', privacy_status_help: 'حالتك: متصل أو خامل أو عدم الإزعاج أو غير متصل.', privacy_game: 'اللعبة المفضلة', privacy_game_help: 'اللعبة الظاهرة في لوحة ملفك.', privacy_collection: 'مجموعة الزينة', privacy_collection_help: 'زينة الأفاتار المميزة لديك.', privacy_mood: 'المزاج والحالة', privacy_mood_help: 'نص الحالة والمزاج في ملفك.',
    everyone: 'الجميع', friends: 'الأصدقاء', only_me: 'أنا فقط', story_audience: 'الجمهور الافتراضي للقصص', story_audience_help: 'يمكنك تغيير الجمهور عند نشر القصة.', my_servers: 'أعضاء سيرفراتي', saving: 'جارٍ الحفظ...', save_privacy: 'حفظ إعدادات الخصوصية', privacy_saved: 'تم حفظ إعدادات الخصوصية.', privacy_save_error: 'تعذر حفظ إعدادات الخصوصية: {{error}}', no_matching_languages: 'لا توجد لغات مطابقة.',
    notification_sounds: 'أصوات التنبيهات', notification_sounds_help: 'تشغيل صوت عند وصول الرسائل', enabled: 'مفعّل', disabled: 'معطّل', font_size: 'حجم الخط', small: 'صغير', medium: 'متوسط', large: 'كبير', account_good: 'حسابك بحالة جيدة', no_violations: 'لا توجد مخالفات مسجلة على حسابك.', violation_history: 'سجل المخالفات', no_violations_recorded: 'رائع! ليس لديك مخالفات مسجلة.',
  },
  fr: {
    appearance: 'Apparence et thème', account_data: 'Compte', sound_font: 'Son et police', privacy: 'Confidentialité', account_safety: 'Sécurité du compte', log_out: 'Déconnexion', close_settings: 'Fermer les paramètres',
    appearance_title: 'Choisir un thème', appearance_help: 'Les couleurs du thème s’appliquent à toute l’interface.', privacy_help: 'Choisissez qui peut voir votre profil et le public par défaut de vos stories.',
    privacy_socials: 'Comptes associés', privacy_socials_help: 'Comptes sociaux affichés sur votre profil.', privacy_status: 'Statut en ligne', privacy_status_help: 'Votre statut en ligne, absent, ne pas déranger ou hors ligne.', privacy_game: 'Jeu favori', privacy_game_help: 'Le jeu affiché sur votre profil.', privacy_collection: 'Collection de décorations', privacy_collection_help: 'Vos décorations d’avatar mises en avant.', privacy_mood: 'Humeur et statut', privacy_mood_help: 'Votre humeur et votre statut de profil.',
    everyone: 'Tout le monde', friends: 'Amis', only_me: 'Moi uniquement', story_audience: 'Public par défaut des stories', story_audience_help: 'Vous pouvez modifier le public lors de la publication.', my_servers: 'Membres de mes serveurs', saving: 'Enregistrement...', save_privacy: 'Enregistrer la confidentialité', privacy_saved: 'Paramètres de confidentialité enregistrés.', privacy_save_error: 'Impossible d’enregistrer les paramètres : {{error}}', no_matching_languages: 'Aucune langue correspondante.',
    notification_sounds: 'Sons de notification', notification_sounds_help: 'Émettre un son à la réception de messages', enabled: 'Activé', disabled: 'Désactivé', font_size: 'Taille du texte', small: 'Petit', medium: 'Moyen', large: 'Grand', account_good: 'Votre compte est en règle', no_violations: 'Aucune infraction n’est enregistrée.', violation_history: 'Historique des infractions', no_violations_recorded: 'Bravo ! Aucune infraction enregistrée.',
  },
  ru: {
    appearance: 'Внешний вид и тема', account_data: 'Аккаунт', sound_font: 'Звук и шрифт', privacy: 'Конфиденциальность', account_safety: 'Безопасность аккаунта', log_out: 'Выйти', close_settings: 'Закрыть настройки',
    appearance_title: 'Выберите тему приложения', appearance_help: 'Цвета темы применяются ко всему интерфейсу.', privacy_help: 'Выберите, кто видит ваш профиль, и аудиторию историй по умолчанию.',
    privacy_socials: 'Связанные аккаунты', privacy_socials_help: 'Социальные аккаунты в вашем профиле.', privacy_status: 'Статус в сети', privacy_status_help: 'В сети, неактивен, не беспокоить или не в сети.', privacy_game: 'Любимая игра', privacy_game_help: 'Игра, показанная в профиле.', privacy_collection: 'Коллекция украшений', privacy_collection_help: 'Избранные украшения аватара.', privacy_mood: 'Настроение и статус', privacy_mood_help: 'Текст статуса и настроения в профиле.',
    everyone: 'Все', friends: 'Друзья', only_me: 'Только я', story_audience: 'Аудитория историй по умолчанию', story_audience_help: 'Аудиторию можно изменить при публикации истории.', my_servers: 'Участники моих серверов', saving: 'Сохранение...', save_privacy: 'Сохранить настройки приватности', privacy_saved: 'Настройки приватности сохранены.', privacy_save_error: 'Не удалось сохранить настройки: {{error}}', no_matching_languages: 'Совпадений не найдено.',
    notification_sounds: 'Звуки уведомлений', notification_sounds_help: 'Звук при получении сообщений', enabled: 'Включено', disabled: 'Выключено', font_size: 'Размер шрифта', small: 'Маленький', medium: 'Средний', large: 'Большой', account_good: 'С аккаунтом всё в порядке', no_violations: 'Нарушений не обнаружено.', violation_history: 'История нарушений', no_violations_recorded: 'Отлично! Нарушений нет.',
  },
  ko: {
    appearance: '모양 및 테마', account_data: '계정', sound_font: '소리 및 글꼴', privacy: '개인정보 보호', account_safety: '계정 안전', log_out: '로그아웃', close_settings: '설정 닫기',
    appearance_title: '앱 테마 선택', appearance_help: '테마 색상이 페이지 전체에 적용됩니다.', privacy_help: '프로필을 볼 수 있는 사람과 스토리 기본 공개 대상을 선택하세요.',
    privacy_socials: '연결된 계정', privacy_socials_help: '프로필에 표시되는 소셜 계정.', privacy_status: '온라인 상태', privacy_status_help: '온라인, 자리 비움, 방해 금지 또는 오프라인 상태.', privacy_game: '좋아하는 게임', privacy_game_help: '프로필 보드에 표시되는 게임.', privacy_collection: '장식 컬렉션', privacy_collection_help: '대표 아바타 장식.', privacy_mood: '기분 및 상태 메시지', privacy_mood_help: '프로필의 상태와 기분.',
    everyone: '모든 사람', friends: '친구', only_me: '나만 보기', story_audience: '스토리 기본 공개 대상', story_audience_help: '스토리를 올릴 때 공개 대상을 바꿀 수 있습니다.', my_servers: '내 서버 멤버', saving: '저장 중...', save_privacy: '개인정보 설정 저장', privacy_saved: '개인정보 설정을 저장했습니다.', privacy_save_error: '개인정보 설정을 저장할 수 없습니다: {{error}}', no_matching_languages: '일치하는 언어가 없습니다.',
    notification_sounds: '알림 소리', notification_sounds_help: '메시지를 받으면 소리 재생', enabled: '켜짐', disabled: '꺼짐', font_size: '글꼴 크기', small: '작게', medium: '보통', large: '크게', account_good: '계정 상태가 양호합니다', no_violations: '기록된 위반 사항이 없습니다.', violation_history: '위반 기록', no_violations_recorded: '좋습니다! 위반 기록이 없습니다.',
  },
  ja: {
    appearance: '外観とテーマ', account_data: 'アカウント', sound_font: 'サウンドとフォント', privacy: 'プライバシー', account_safety: 'アカウントの安全', log_out: 'ログアウト', close_settings: '設定を閉じる',
    appearance_title: 'アプリのテーマを選択', appearance_help: 'テーマの色はページ全体に適用されます。', privacy_help: 'プロフィールの公開範囲とストーリーの既定の公開先を選択します。',
    privacy_socials: '連携アカウント', privacy_socials_help: 'プロフィールに表示するソーシャルアカウント。', privacy_status: 'オンライン状態', privacy_status_help: 'オンライン、離席中、取り込み中、オフライン。', privacy_game: '好きなゲーム', privacy_game_help: 'プロフィールに表示するゲーム。', privacy_collection: '装飾コレクション', privacy_collection_help: '注目のアバター装飾。', privacy_mood: '気分とステータス', privacy_mood_help: 'プロフィールの気分とステータス。',
    everyone: '全員', friends: 'フレンド', only_me: '自分のみ', story_audience: 'ストーリーの既定の公開先', story_audience_help: '投稿時に公開先を変更できます。', my_servers: '自分のサーバーのメンバー', saving: '保存中...', save_privacy: 'プライバシー設定を保存', privacy_saved: 'プライバシー設定を保存しました。', privacy_save_error: '設定を保存できませんでした: {{error}}', no_matching_languages: '一致する言語がありません。',
    notification_sounds: '通知音', notification_sounds_help: 'メッセージ受信時に音を鳴らす', enabled: '有効', disabled: '無効', font_size: 'フォントサイズ', small: '小', medium: '中', large: '大', account_good: 'アカウントは良好な状態です', no_violations: '違反の記録はありません。', violation_history: '違反履歴', no_violations_recorded: '違反は記録されていません。',
  },
};
Object.entries(settingsTranslations).forEach(([language, values]) => Object.assign(shared[language], values));

const notificationTranslations = {
  en: { notifications: 'Notifications', unread_count: '{{count}} unread', all_caught_up: 'You are all caught up.', mark_all_read: 'Mark all as read', close: 'Close', loading: 'Loading...', no_notifications: 'No notifications yet.', notification_settings_help: 'Choose how you want to be notified about activity on your account.', browser_notifications: 'Browser notifications', browser_notifications_help: 'Show desktop notifications while HangIn is open in another tab or running in the background. Browser permission is required.', permission_status: 'Permission', permission_granted: 'Allowed', permission_default: 'Not enabled', permission_denied: 'Blocked', permission_unsupported: 'Not supported by this browser', browser_notifications_enabled: 'Browser notifications enabled', enable_browser_notifications: 'Enable browser notifications', in_app_notifications: 'In-app notifications', in_app_notifications_help: 'Mentions, direct messages, friend requests, and best-friend updates appear in the bell at the top of the page.' },
  ar: { notifications: 'الإشعارات', unread_count: '{{count}} غير مقروء', all_caught_up: 'لا توجد إشعارات جديدة.', mark_all_read: 'تحديد الكل كمقروء', close: 'إغلاق', loading: 'جارٍ التحميل...', no_notifications: 'لا توجد إشعارات بعد.', notification_settings_help: 'اختاري طريقة إشعارك بالنشاط على حسابك.', browser_notifications: 'إشعارات المتصفح', browser_notifications_help: 'تظهر إشعارات الجهاز عندما يكون الموقع مفتوحًا في تبويب آخر أو يعمل في الخلفية. يلزم منح إذن المتصفح.', permission_status: 'الإذن', permission_granted: 'مسموح', permission_default: 'غير مفعّل', permission_denied: 'محظور', permission_unsupported: 'المتصفح لا يدعم ذلك', browser_notifications_enabled: 'إشعارات المتصفح مفعّلة', enable_browser_notifications: 'تفعيل إشعارات المتصفح', in_app_notifications: 'إشعارات داخل الموقع', in_app_notifications_help: 'ستظهر المنشنات والرسائل الخاصة وطلبات الصداقة وتحديثات البيست فريند في الجرس أعلى الصفحة.' },
  fr: { notifications: 'Notifications', unread_count: '{{count}} non lues', all_caught_up: 'Vous êtes à jour.', mark_all_read: 'Tout marquer comme lu', close: 'Fermer', loading: 'Chargement...', no_notifications: 'Aucune notification pour le moment.', notification_settings_help: 'Choisissez comment recevoir les alertes liées à votre compte.', browser_notifications: 'Notifications du navigateur', browser_notifications_help: 'Affiche les notifications lorsque HangIn est ouvert dans un autre onglet ou en arrière-plan. Une autorisation est requise.', permission_status: 'Autorisation', permission_granted: 'Autorisées', permission_default: 'Non activées', permission_denied: 'Bloquées', permission_unsupported: 'Non prises en charge', browser_notifications_enabled: 'Notifications activées', enable_browser_notifications: 'Activer les notifications', in_app_notifications: 'Notifications dans l’application', in_app_notifications_help: 'Les mentions, messages privés, demandes d’amitié et ajouts aux meilleurs amis apparaissent dans la cloche.' },
  ru: { notifications: 'Уведомления', unread_count: 'Непрочитанных: {{count}}', all_caught_up: 'Новых уведомлений нет.', mark_all_read: 'Отметить все как прочитанные', close: 'Закрыть', loading: 'Загрузка...', no_notifications: 'Уведомлений пока нет.', notification_settings_help: 'Выберите способ получать уведомления об активности аккаунта.', browser_notifications: 'Уведомления браузера', browser_notifications_help: 'Показывать уведомления, когда HangIn открыт в другой вкладке или работает в фоне. Требуется разрешение браузера.', permission_status: 'Разрешение', permission_granted: 'Разрешено', permission_default: 'Не включено', permission_denied: 'Запрещено', permission_unsupported: 'Не поддерживается браузером', browser_notifications_enabled: 'Уведомления включены', enable_browser_notifications: 'Включить уведомления браузера', in_app_notifications: 'Уведомления в приложении', in_app_notifications_help: 'Упоминания, личные сообщения, запросы в друзья и добавления в лучшие друзья появятся в колокольчике.' },
  ko: { notifications: '알림', unread_count: '읽지 않음 {{count}}개', all_caught_up: '새 알림이 없습니다.', mark_all_read: '모두 읽음으로 표시', close: '닫기', loading: '불러오는 중...', no_notifications: '아직 알림이 없습니다.', notification_settings_help: '계정 활동 알림을 받을 방법을 선택하세요.', browser_notifications: '브라우저 알림', browser_notifications_help: 'HangIn이 다른 탭에 열려 있거나 백그라운드에서 실행 중일 때 알림을 표시합니다. 브라우저 권한이 필요합니다.', permission_status: '권한', permission_granted: '허용됨', permission_default: '사용 안 함', permission_denied: '차단됨', permission_unsupported: '브라우저에서 지원하지 않음', browser_notifications_enabled: '브라우저 알림 사용 중', enable_browser_notifications: '브라우저 알림 켜기', in_app_notifications: '앱 내 알림', in_app_notifications_help: '멘션, DM, 친구 요청, 베스트 프렌드 추가 알림이 상단 종 모양에 표시됩니다.' },
  ja: { notifications: '通知', unread_count: '未読 {{count}} 件', all_caught_up: '新しい通知はありません。', mark_all_read: 'すべて既読にする', close: '閉じる', loading: '読み込み中...', no_notifications: '通知はまだありません。', notification_settings_help: 'アカウントのアクティビティ通知方法を選択します。', browser_notifications: 'ブラウザー通知', browser_notifications_help: 'HangIn が別のタブで開いている、またはバックグラウンドで動作している間に通知を表示します。ブラウザーの許可が必要です。', permission_status: '許可', permission_granted: '許可済み', permission_default: '未設定', permission_denied: 'ブロック中', permission_unsupported: 'このブラウザーでは非対応', browser_notifications_enabled: 'ブラウザー通知は有効です', enable_browser_notifications: 'ブラウザー通知を有効にする', in_app_notifications: 'アプリ内通知', in_app_notifications_help: 'メンション、DM、フレンド申請、ベストフレンド追加が上部のベルに表示されます。' },
};
Object.entries(notificationTranslations).forEach(([language, values]) => Object.assign(shared[language], values));

const savedLanguage = typeof window !== 'undefined' ? window.localStorage.getItem('hangin_language') : null;
const initialLanguage = LANGUAGE_CODES.includes(savedLanguage) ? savedLanguage : 'en';

const applyDocumentLanguage = (language) => {
  if (typeof document === 'undefined') return;
  const baseLanguage = String(language || 'en').split('-')[0];
  document.documentElement.lang = baseLanguage;
  document.documentElement.dir = RTL_LANGUAGE_CODES.includes(baseLanguage) ? 'rtl' : 'ltr';
};

i18n.use(initReactI18next).init({
  resources: Object.fromEntries(Object.entries(shared).map(([language, translation]) => [language, { translation }])),
  lng: initialLanguage,
  fallbackLng: 'en',
  supportedLngs: LANGUAGE_CODES,
  interpolation: { escapeValue: false },
  returnNull: false,
});

i18n.on('languageChanged', (language) => {
  const baseLanguage = String(language || 'en').split('-')[0];
  const safeLanguage = LANGUAGE_CODES.includes(baseLanguage) ? baseLanguage : 'en';
  if (typeof window !== 'undefined') window.localStorage.setItem('hangin_language', safeLanguage);
  applyDocumentLanguage(safeLanguage);
});

applyDocumentLanguage(initialLanguage);

export default i18n;
