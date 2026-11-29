// Build the picker from Unicode's emoji properties so it is not limited to a
// short hand-picked list. Native Apple devices render these with Apple Color Emoji.
const emojiProperty = new RegExp('\\p{Emoji}', 'u');
const presentationProperty = new RegExp('\\p{Emoji_Presentation}', 'u');
const modifierProperty = new RegExp('\\p{Emoji_Modifier}', 'u');
const modifierBaseProperty = new RegExp('\\p{Emoji_Modifier_Base}', 'u');
const regionalProperty = new RegExp('\\p{Regional_Indicator}', 'u');

const groups = [
  ['smileys', [[0x1f600, 0x1f64f], [0x1f910, 0x1f92f], [0x1f970, 0x1f97a], [0x1f9d0, 0x1f9dd]]],
  ['people', [[0x1f440, 0x1f4ff], [0x1f90c, 0x1f9cf], [0x1faf0, 0x1faff]]],
  ['animals', [[0x1f300, 0x1f43f], [0x1f980, 0x1f9af], [0x1f400, 0x1f43f]]],
  ['food', [[0x1f330, 0x1f37f], [0x1f950, 0x1f96f], [0x1f_ad0, 0x1f_adf]]],
  ['travel', [[0x1f680, 0x1f6ff], [0x1f3d0, 0x1f3ff]]],
  ['activities', [[0x1f3a0, 0x1f3cf], [0x1f94d, 0x1f94f], [0x1f6f0, 0x1f6ff]]],
  ['objects', [[0x1f4a0, 0x1f4ff], [0x1f50a, 0x1f5ff], [0x1f9e0, 0x1f9ff], [0x1fa70, 0x1faff]]],
  ['symbols', [[0x2300, 0x23ff], [0x2600, 0x27bf], [0x1f170, 0x1f251]]],
];

const emojiGroups = Object.fromEntries(groups.map(([name]) => [name, new Set()]));
const addCodePoint = (codePoint, group) => {
  const character = String.fromCodePoint(codePoint);
  if (!emojiProperty.test(character) || modifierProperty.test(character) || regionalProperty.test(character)) return;
  if (codePoint >= 0x1f3fb && codePoint <= 0x1f3ff) return;
  // Text-default emoji are included with VS16, e.g. heart, sun and arrows.
  emojiGroups[group].add(presentationProperty.test(character) ? character : `${character}\ufe0f`);
};

for (const [group, ranges] of groups) {
  for (const [start, end] of ranges) for (let codePoint = start; codePoint <= end; codePoint += 1) addCodePoint(codePoint, group);
}

// Keycaps are emoji sequences, and country flags are made from regional indicators.
emojiGroups.symbols.add('0️⃣'); emojiGroups.symbols.add('1️⃣'); emojiGroups.symbols.add('2️⃣');
emojiGroups.symbols.add('3️⃣'); emojiGroups.symbols.add('4️⃣'); emojiGroups.symbols.add('5️⃣');
emojiGroups.symbols.add('6️⃣'); emojiGroups.symbols.add('7️⃣'); emojiGroups.symbols.add('8️⃣');
emojiGroups.symbols.add('9️⃣'); emojiGroups.symbols.add('#️⃣'); emojiGroups.symbols.add('*️⃣');
for (const emoji of ['©️', '®️', '™️', '‼️', '⁉️', '〰️', '〽️']) emojiGroups.symbols.add(emoji);
const countryCodes = 'AC AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CP CR CU CV CW CX CY CZ DE DG DJ DK DM DO DZ EA EC EE EG EH ER ES ET EU FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU IC ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TA TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM UN US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(' ');
for (const code of countryCodes) {
  if (code === 'IL') continue;
  emojiGroups.flags ||= new Set();
  emojiGroups.flags.add([...code].map((letter) => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65)).join(''));
}
// Remove pride flag sequences, including rainbow and transgender flags.
emojiGroups.flags?.delete('🏳️‍🌈'); emojiGroups.flags?.delete('🏳️‍⚧️');

const skinTones = ['🏻', '🏼', '🏽', '🏾', '🏿'];
const peopleBases = [...emojiGroups.people].filter((emoji) => modifierBaseProperty.test(emoji.replace(/\ufe0f/g, '')));
for (const person of peopleBases) {
  for (const tone of skinTones) emojiGroups.people.add(`${person}${tone}`);
}

// Common ZWJ emoji sequences (families, professions, and gender variants).
const sequences = `👨‍👩‍👧 👨‍👩‍👦 👨‍👩‍👧‍👦 👩‍👩‍👧 👩‍👩‍👦 👩‍👩‍👧‍👦 👨‍👨‍👧 👨‍👨‍👦 👨‍👨‍👧‍👦 👨‍👧 👨‍👦 👩‍👧 👩‍👦 👩‍👧‍👦 👨‍👧‍👦 🧑‍🤝‍🧑 👩‍❤️‍👨 👩‍❤️‍👩 👨‍❤️‍👨 👩‍💋‍👨 👩‍💋‍👩 👨‍💋‍👨 🧑‍⚕️ 👨‍⚕️ 👩‍⚕️ 🧑‍🎓 👨‍🎓 👩‍🎓 🧑‍🏫 👨‍🏫 👩‍🏫 🧑‍⚖️ 👨‍⚖️ 👩‍⚖️ 🧑‍🌾 👨‍🌾 👩‍🌾 🧑‍🍳 👨‍🍳 👩‍🍳 🧑‍🔧 👨‍🔧 👩‍🔧 🧑‍🏭 👨‍🏭 👩‍🏭 🧑‍💼 👨‍💼 👩‍💼 🧑‍🔬 👨‍🔬 👩‍🔬 🧑‍💻 👨‍💻 👩‍💻 🧑‍🎤 👨‍🎤 👩‍🎤 🧑‍🎨 👨‍🎨 👩‍🎨 🧑‍✈️ 👨‍✈️ 👩‍✈️ 🧑‍🚀 👨‍🚀 👩‍🚀 🧑‍🚒 👨‍🚒 👩‍🚒 🧑‍🤝‍🧑 🧑‍🦯 👨‍🦯 👩‍🦯 🧑‍🦼 👨‍🦼 👩‍🦼 🧑‍🦽 👨‍🦽 👩‍🦽 🧑‍🍼 👨‍🍼 👩‍🍼 🧑‍🎄 🧔‍♀️ 🧔‍♂️ 👱‍♀️ 👱‍♂️ 👩‍🦰 👨‍🦰 👩‍🦱 👨‍🦱 👩‍🦳 👨‍🦳 👩‍🦲 👨‍🦲 🧑‍🦰 🧑‍🦱 🧑‍🦳 🧑‍🦲 🏳️‍⚧️ 🏳️‍🌈`;
for (const sequence of sequences.split(' ')) {
  if (sequence === '🏳️‍⚧️' || sequence === '🏳️‍🌈') continue;
  emojiGroups.people.add(sequence);
}

export const EMOJI_CATEGORIES = Object.entries(emojiGroups).map(([id, values]) => ({ id, label: id[0].toUpperCase() + id.slice(1), emojis: [...values] }));
export const IOS_EMOJIS = [...new Set(EMOJI_CATEGORIES.flatMap((category) => category.emojis))];
