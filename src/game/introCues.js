// Timestamped story cues synced to public/assets/intro-voiceover.mp3 and public/assets/intro-bg.mp4
export const INTRO_DURATION = 33.87;

export const INTRO_CUES = [
  {
    id: 'line1',
    text: 'Vvilan was once a nation of peace and prosperity, rich in resources the world wanted.',
    style: 'normal',
    start: 0.85,
    end: 5.95,
    actTag: '01 // PROSPERITY'
  },
  {
    id: 'line2a',
    text: 'The Backwalls — a mercenary faction — saw opportunity, not war. They infiltrated quietly:',
    style: 'normal',
    start: 6.12,
    end: 13.10,
    actTag: '02 // INFILTRATION'
  },
  {
    id: 'line2b',
    text: "bribing police, corrupting politicians, buying loyalty piece by piece, until the nation's own institutions turned against its people.",
    style: 'normal',
    start: 13.25,
    end: 20.80,
    actTag: '02 // BETRAYAL'
  },
  {
    id: 'line3',
    text: 'By the time anyone noticed, it was too late. The hollowed-out nation fell in a single, brutal night.',
    style: 'normal',
    start: 20.96,
    end: 27.80,
    actTag: '03 // COLLAPSE'
  },
  {
    id: 'line4',
    text: 'You are the last soldier standing.',
    style: 'emphasis',
    start: 28.04,
    end: 30.52,
    actTag: '04 // SURVIVOR'
  },
  {
    id: 'line5',
    text: "This is Vvilan's last stand.",
    style: 'final-line',
    start: 30.72,
    end: 33.85,
    actTag: '05 // LAST STAND'
  }
];
