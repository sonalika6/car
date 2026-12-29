// ============================================================
//  EVERYTHING YOU NEED TO PERSONALISE IS IN THIS FILE.
//  Change the words between the quote marks, save, refresh.
//  Tip: if your text needs a " inside it, type \" instead.
// ============================================================

const CONTENT = {
  name: "Himanish",
  gameName: "Boobie GP",
  numberPlate: "BOOBIE",          // on the back of his LFA, 7 letters max

  // You! The character who explains the game at the start.
  me: {
    name: "Your Boobie",
    hair: "curly",           // long, short, curly or bun
    hairColour: "#2a171c",
    skin: "#a26a48",
    top: "#d62f45",
    glasses: false
  },

  // What you say, one message box each. "touch" is used on phones instead.
  guide: [
    { text: "Hi Boobie! It's me. I made this whole world just for you." },
    { text: "This is your LFA. Move the mouse or use the arrow keys to steer.", touch: "This is your LFA. Slide your finger to steer." },
    { text: "Drive over the coloured notes to play the song." },
    { text: "Mean words will come at you. Hold click or space to blast them!", touch: "Mean words will come at you. Hold your finger down to blast them!" },
    { text: "Grab the golden picks. I hid a secret message in every one." },
    { text: "And you can't lose, because I'm right here with you. Ready?" }
  ],

  // What you say when a sad word hits him. They take turns.
  cheers: ["Ayo, keep going! You're doing great!", "Ayo, shake it off! I'm right here.", "Ayo, keep going! I believe in you!"],

  // Online version: original music made by the game itself, no recordings.
  songs: [
    { bars: 14, speed: 10, style: "chug" },
    { bars: 26, speed: 9 }
  ],
  letterSong: 0,

  // The discouraging words he shoots down. Two short words at most.
  badWords: ["GIVE UP", "TOO SLOW", "WHY BOTHER", "NOT ENOUGH", "TOO LATE", "YOU CAN'T", "QUIT", "NO CHANCE", "TOO HARD", "JUST STOP", "NO WAY", "GO BACK"],

  // What each broken word turns into, one list per level. 24 letters max each.
  kindWords: [
    ["CHARPATA GANG", "AAYEIN", "SAMBHAL", "WOW", "AAICHGAVAT", "SKRRRT", "DANGER", "LESGO BC",
     "HEADSHOT", "BOOBIE OP", "GG EZ", "FULL SPEED"],
    ["KEEP GOING", "I'M PROUD OF YOU", "YOU'VE GOT THIS", "I BELIEVE IN YOU", "YOU ARE ENOUGH", "ONE DAY AT A TIME", "I'M ON YOUR TEAM", "LOOK HOW FAR YOU'VE COME"]
  ],

  // The final boss, and what appears when he beats it.
  bossWord: "SELF DOUBT",
  bossBeaten: "YOU WON!",

  // Golden picks: six hidden messages, three per level.
  // To add a photo, put it in the "photos" folder and write
  // photo: "photos/yourfile.jpg"
  picks: [
    { text: "You are very cherished.", photo: "" },
    { text: "You are very loved.", photo: "" },
    { text: "You are not a disappointment.", photo: "" },
    { text: "I see your efforts and appreciate them dearly.", photo: "" },
    { text: "Have faith in me and trust me, everything will be fine.", photo: "" },
    { text: "I love you so much, booba.", photo: "" }
  ],

  // Roadside billboards. Three short lines at most, 11 letters a line.
  billboards: [
    "BOOBIE WORLD TOUR",
    "V10 TUNED BY YAMAHA",
    "9000 RPM CLUB",
    "PLAYER 1 READY",
    "NEXT EXIT ENCORE"
  ],

  // The letter at the very end. Each line in quotes is a paragraph.
  letter: {
    greeting: "Boobie,",
    paragraphs: [
      "I know how hard and heavy it has been. So before anything else, please remember this: you are cherished, and you are so, so loved.",
      "You are not a disappointment. You never were. You are precious, and I am the lucky one, because I get to have you.",
      "The way you play. The way you drive. Your jokes, and you with your Monster like it's the best thing in the world. All your little things make life brighter, and the world is so much better with you in it.",
      "Your eyes deserve to be looked into for a long, long time. And your hands deserve to be held, most of all on the days they forget to be gentle with you.",
      "When you can only see the worst version of yourself, please don't doubt who you are. Borrow my eyes. I still see you, handsome.",
      "Loving you has always been a privilege. Have faith in me. Trust me. We'll take it one day at a time, and everything is going to be fine.",
      "Let me love you today, and tomorrow, and through every ordinary, beautiful day after that. You deserve every one of them.",
      "You're my hero, you know. You always have been.",
      "Ruhun ruhum, ruhum ruhun olsun."
    ],
    signoff: "Your Boobie is waiting right here."
  }
};
