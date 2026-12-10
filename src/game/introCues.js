// 5-Panel Manga / GTA Loading Screen Comic Sequence for Vvilan: Last Stand
export const INTRO_PANELS = [
  {
    id: 1,
    image: '/assets/panels/panel-1.jpg',
    actTag: 'PANEL 01 // PROSPERITY',
    text: 'Vvilan was once a nation of peace and prosperity, rich in resources the world wanted.',
    style: 'normal',
    duration: 6.1,
    voStart: 0.85,
    motion: 'zoom-in',
    fallbackGradient: 'linear-gradient(135deg, #0b1b2b 0%, #1d4e6b 55%, #d97706 100%)'
  },
  {
    id: 2,
    image: '/assets/panels/panel-2.jpg',
    actTag: 'PANEL 02 // CORRUPTION',
    text: 'The Backwalls — a mercenary faction — saw opportunity, not war. They infiltrated quietly: bribing police, corrupting politicians, buying loyalty piece by piece,',
    style: 'normal',
    duration: 9.8,
    voStart: 6.12,
    motion: 'pan-right',
    fallbackGradient: 'linear-gradient(135deg, #090e17 0%, #133b42 55%, #7f1d1d 100%)'
  },
  {
    id: 3,
    image: '/assets/panels/panel-3.jpg',
    actTag: 'PANEL 03 // BETRAYAL',
    text: "until the nation's own institutions turned against its people.",
    style: 'normal',
    duration: 5.0,
    voStart: 16.5,
    motion: 'pan-left',
    fallbackGradient: 'linear-gradient(135deg, #111827 0%, #311022 50%, #b91c1c 100%)'
  },
  {
    id: 4,
    image: '/assets/panels/panel-4.jpg',
    actTag: 'PANEL 04 // INVASION',
    text: 'By the time anyone noticed, it was too late. The hollowed-out nation fell in a single, brutal night.',
    style: 'normal',
    duration: 7.0,
    voStart: 20.96,
    motion: 'zoom-out',
    fallbackGradient: 'linear-gradient(135deg, #090608 0%, #450a0a 50%, #ea580c 100%)'
  },
  {
    id: 5,
    image: '/assets/panels/panel-5.jpg',
    actTag: 'PANEL 05 // LAST STAND',
    text: "You are the last soldier standing. This is Vvilan's last stand.",
    style: 'final-line',
    duration: 6.2,
    voStart: 28.04,
    motion: 'zoom-in',
    fallbackGradient: 'linear-gradient(135deg, #070a10 0%, #1e293b 52%, #f59e0b 100%)'
  }
];
