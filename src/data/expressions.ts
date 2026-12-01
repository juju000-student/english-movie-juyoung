import type { ExpressionItem, StoryboardProject } from '../types';

export const HOME_HERO_IMAGE = '/src/assets/images/home_cozy_desk_1796117928979.jpg';

export const DEMO_BEAT_IMAGES = [
  '/src/assets/images/demo_beat_1_doorway_1796117931952.jpg',
  '/src/assets/images/demo_beat_2_books_spill_1796117938076.jpg',
  '/src/assets/images/demo_beat_3_dorm_bed_1796117932837.jpg',
  '/src/assets/images/demo_beat_4_tea_window_1796117934558.jpg',
] as const;

export const PRELOADED_MOVIES = ['Inside Out 2', 'Notting Hill', 'Minari'] as const;

export const PRELOADED_EXPRESSIONS: ExpressionItem[] = [
  // Inside Out 2
  {
    id: 'io2-butterflies',
    expression: "I've got butterflies (in my stomach)",
    koreanMeaning: '긴장돼서 떨려',
    movie: 'Inside Out 2',
    matchForms: ["I've got butterflies in my stomach", "I've got butterflies"],
  },
  {
    id: 'io2-freak-out',
    expression: 'freak out',
    koreanMeaning: '패닉에 빠지다, 기겁하다',
    movie: 'Inside Out 2',
    matchForms: ['freak out'],
  },
  {
    id: 'io2-over-the-moon',
    expression: "I'm over the moon.",
    koreanMeaning: '너무 기뻐',
    movie: 'Inside Out 2',
    matchForms: ["I'm over the moon.", "I'm over the moon"],
  },
  {
    id: 'io2-hard-on-yourself',
    expression: 'be hard on yourself',
    koreanMeaning: '자신에게 너무 엄격하다',
    movie: 'Inside Out 2',
    matchForms: ['be hard on yourself'],
  },
  {
    id: 'io2-crossed-the-line',
    expression: 'That really crossed the line.',
    koreanMeaning: '그건 정말 선을 넘었어',
    movie: 'Inside Out 2',
    matchForms: ['That really crossed the line.', 'That really crossed the line'],
  },

  // Notting Hill
  {
    id: 'nh-whoopsidaisies',
    expression: 'Whoopsidaisies!',
    koreanMeaning: '아이쿠! (실수했을 때 쓰는 장난스러운 말)',
    movie: 'Notting Hill',
    matchForms: ['Whoopsidaisies!', 'Whoopsidaisies'],
  },
  {
    id: 'nh-bit-of-a-pickle',
    expression: 'a bit of a pickle',
    koreanMeaning: '좀 곤란한 상황',
    movie: 'Notting Hill',
    matchForms: ['a bit of a pickle'],
  },
  {
    id: 'nh-do-you-fancy',
    expression: 'Do you fancy ~?',
    koreanMeaning: '~할래?',
    movie: 'Notting Hill',
    matchForms: ['Do you fancy'],
  },
  {
    id: 'nh-slip-of-the-tongue',
    expression: 'a slip of the tongue',
    koreanMeaning: '말실수',
    movie: 'Notting Hill',
    matchForms: ['a slip of the tongue'],
  },
  {
    id: 'nh-give-me-a-boost',
    expression: 'Give me a boost.',
    koreanMeaning: '나 좀 받쳐 줘 (올려 줘)',
    movie: 'Notting Hill',
    matchForms: ['Give me a boost.', 'Give me a boost'],
  },

  // Minari
  {
    id: 'mn-scrape-by',
    expression: 'scrape by',
    koreanMeaning: '근근이 살아가다',
    movie: 'Minari',
    matchForms: ['scrape by'],
  },
  {
    id: 'mn-been-through-a-lot',
    expression: "You've been through a lot today.",
    koreanMeaning: '오늘 고생 많았어',
    movie: 'Minari',
    matchForms: ["You've been through a lot today.", "You've been through a lot today"],
  },
  {
    id: 'mn-bittersweet',
    expression: 'bittersweet',
    koreanMeaning: '씁쓸하면서도 달콤한',
    movie: 'Minari',
    matchForms: ['bittersweet'],
  },
  {
    id: 'mn-read-the-room',
    expression: 'You need to read the room.',
    koreanMeaning: '눈치를 봐야 해',
    movie: 'Minari',
    matchForms: ['You need to read the room.', 'You need to read the room'],
  },
  {
    id: 'mn-meet-halfway',
    expression: "Let's meet halfway.",
    koreanMeaning: '서로 한 발씩 양보하자',
    movie: 'Minari',
    matchForms: ["Let's meet halfway.", "Let's meet halfway"],
  },
];

export const DEMO_EXPRESSION_IDS = [
  'io2-butterflies',
  'io2-freak-out',
  'io2-over-the-moon',
  'nh-whoopsidaisies',
  'nh-bit-of-a-pickle',
  'nh-do-you-fancy',
  'mn-scrape-by',
  'mn-been-through-a-lot',
  'mn-bittersweet',
];

export function createDemoProject(): StoryboardProject {
  return {
    id: 'demo-juyoung-first-night-v1',
    isDemo: true,
    scene: {
      title: "Juyoung's First Night in the Dorm",
      place: 'A sunny university dorm room',
      characters:
        'Juyoung (a university student, short black hair, yellow hoodie) and Dana (a cheerful roommate, curly brown hair, green sweater)',
      situation:
        'Juyoung moves into a new university dorm with a heavy box of books, has a small mishap at the door, and warms up over tea with Dana.',
      style: '2D animation',
      format: 'dialogue',
      speakerNames: ['Juyoung', 'Dana'],
    },
    selectedExpressionIds: [...DEMO_EXPRESSION_IDS],
    beats: [
      {
        beatNumber: 1,
        label: 'Hook',
        timeRange: '0–7s',
        targetDurationSec: 7,
        sceneDescription:
          'Juyoung stands at the dorm room door with a big box, nervous.',
        lines: [
          {
            id: 'demo-b1-l1',
            speaker: 'Juyoung',
            text: "New dorm, new roommate... I've got butterflies.",
          },
        ],
        expressionsUsed: ["I've got butterflies"],
        imageUrl: DEMO_BEAT_IMAGES[0],
        motionPreset: 'zoomIn',
      },
      {
        beatNumber: 2,
        label: 'Problem',
        timeRange: '7–15s',
        targetDurationSec: 8,
        sceneDescription:
          'The box breaks and books spill on the floor.',
        lines: [
          {
            id: 'demo-b2-l1',
            speaker: 'Juyoung',
            text: "Oh no, my books! Don't freak out, don't freak out...",
          },
          {
            id: 'demo-b2-l2',
            speaker: 'Dana',
            text: "Whoopsidaisies! We're in a bit of a pickle.",
          },
        ],
        expressionsUsed: ['freak out', 'Whoopsidaisies', 'a bit of a pickle'],
        imageUrl: DEMO_BEAT_IMAGES[1],
        motionPreset: 'panRight',
      },
      {
        beatNumber: 3,
        label: 'Turn',
        timeRange: '15–23s',
        targetDurationSec: 8,
        sceneDescription:
          'They pick up the books together. Juyoung sits on the bed, thinking.',
        lines: [
          {
            id: 'demo-b3-l1',
            speaker: 'Juyoung',
            text: 'Moving here was hard. But the dorm helps me scrape by.',
          },
          {
            id: 'demo-b3-l2',
            speaker: 'Dana',
            text: "You've been through a lot today.",
          },
        ],
        expressionsUsed: ['scrape by', "You've been through a lot today"],
        imageUrl: DEMO_BEAT_IMAGES[2],
        motionPreset: 'panLeft',
      },
      {
        beatNumber: 4,
        label: 'Close',
        timeRange: '23–30s',
        targetDurationSec: 7,
        sceneDescription:
          'Dana puts a small plant on the windowsill and holds up two cups.',
        lines: [
          {
            id: 'demo-b4-l1',
            speaker: 'Dana',
            text: 'Do you fancy a cup of tea?',
          },
          {
            id: 'demo-b4-l2',
            speaker: 'Juyoung',
            text: "Yes! A bittersweet day, but now I'm over the moon.",
          },
        ],
        expressionsUsed: ['Do you fancy', 'bittersweet', "I'm over the moon"],
        imageUrl: DEMO_BEAT_IMAGES[3],
        motionPreset: 'pullOut',
      },
    ],
  };
}

export const SCENE_PRESETS = [
  {
    label: 'Campus Café Study',
    place: 'A warm corner table at a campus café on a rainy afternoon',
    characters:
      'Mina (short wavy hair, cream cardigan) and Alex (round glasses, sage jacket)',
    situation:
      'Preparing for a big English presentation together and accidentally spilling notes before laughing it off.',
  },
  {
    label: 'University Library',
    place: 'A quiet sunlit library study room before midterms',
    characters:
      'Sora (ponytail, butter-yellow knit vest) and Jun (messy hair, light brown overshirt)',
    situation:
      'Trying to finish a group project on time while encouraging each other through a tough day.',
  },
  {
    label: 'Park Bench Break',
    place: 'A leafy university quad bench at golden hour',
    characters:
      'Hana (bob haircut, sage hoodie) and Leo (soft beanie, cream sweatshirt)',
    situation:
      'Taking a walk after a stressful interview and celebrating small wins together.',
  },
];
