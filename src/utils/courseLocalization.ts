import { Course, Language } from '../types/chess';

interface CourseEnEntry {
  title: string;
  subtitle: string;
  description: string;
}

interface UnitEnEntry {
  title: string;
  subtitle: string;
}

interface LessonEnEntry {
  title: string;
  subtitle: string;
}

interface LineEnEntry {
  name: string;
  summary: string;
  /** Optional move-index (0-based ply) -> English coaching comment */
  moveComments?: Record<number, string>;
}

const COURSE_EN: Record<string, CourseEnEntry> = {
  'vienna-white': {
    title: 'Vienna Opening',
    subtitle: 'Start from scratch: 2.Nc3, Vienna Gambit Accepted, and full progression into deep lines',
    description:
      'Learn the Vienna Opening step by step: start with short fundamentals (knight out to c3 and crushing 3.f4 exf4!), master the main responses (3...d5 and 2...Nc6), then dive into deep lines, subvariations, and the Frankenstein-Dracula.',
  },
  'caro-kann-black': {
    title: 'Caro-Kann Defense',
    subtitle: 'Start with short core ideas (1...c6 2...d5) and master every variation',
    description:
      'Learn the rock-solid, practical weapon against 1.e4 step by step: start with 4 short basic replies (Advance, Classical, Exchange, Hillbilly), then master the full Advance plans, Classical, Panov Attack, and online gambits.',
  },
  'italian-white': {
    title: 'Italian Game',
    subtitle: 'Classical, tactical, and aimed straight at f7 (1.e4 e5 2.Nf3 Nc6 3.Bc4)',
    description:
      'One of the oldest and most effective chess openings. Master positional Giuoco Piano, the explosive Evans Gambit, and the feared Fried Liver Attack against the Two Knights.',
  },
  'london-white': {
    title: 'London System',
    subtitle: 'Universal, rock-solid, and dangerous with 1.d4 and 2.Bf4',
    description:
      'A reliable system against almost any Black defense. Learn the classic pawn pyramid, the e5 outpost, punishing 2...c5, the h4 attack vs King’s Indian, and the Jobava London.',
  },
  'queens-gambit-white': {
    title: "Queen's Gambit",
    subtitle: 'Classical positional dominance from the center (1.d4 d5 2.c4)',
    description:
      'The strategic opening of world champions. Learn to pressure the Queen’s Gambit Declined, win back the pawn with advantage in the Accepted, and fight the Slav Defense.',
  },
  'ruy-lopez-white': {
    title: 'Ruy Lopez (Spanish Game)',
    subtitle: 'The crown jewel of tournament chess (1.e4 e5 2.Nf3 Nc6 3.Bb5)',
    description:
      'Long-term pressure on the Black center and grandmaster maneuvers. Master the Morphy Defense, the Exchange Variation, and the Anti-Berlin setup.',
  },
  'sicilian-black': {
    title: 'Sicilian Defense',
    subtitle: 'The sharpest, most fighting reply to 1.e4 (1...c5)',
    description:
      'Play for the win from move 1 with asymmetrical counterplay. Learn the legendary Najdorf, the Accelerated Dragon, and how to neutralize Anti-Sicilians (Alapin & Closed).',
  },
  'french-black': {
    title: 'French Defense',
    subtitle: 'Structured counterattack against White’s center (1.e4 e6 2.d4 d5)',
    description:
      'A deep, combative defense that invites White to overextend and then demolishes the pawn chain with ...c5 and ...f6. Covers Advance, Classical, Tarrasch, and Exchange.',
  },
  'kid-black': {
    title: "King's Indian Defense",
    subtitle: 'Explosive kingside counterattack against 1.d4 (1...Nf6 2...g6)',
    description:
      'The hypermodern weapon of Fischer and Kasparov against 1.d4. Concede the center early, castle safely, and launch a relentless ...e5 and ...f5 storm on the White king.',
  },
  'scandinavian-black': {
    title: 'Scandinavian Defense',
    subtitle: 'Simple, practical, and surprising against 1.e4 (1...d5)',
    description:
      'Take White out of their prep on move 1 with clear, easy-to-remember plans. Covers both the classic 3...Qa5 mainline and the modern 3...Qd6 setup.',
  },
};

const UNIT_EN: Record<string, UnitEnEntry> = {
  // Vienna
  'vienna-u1': {
    title: 'Unit 1: Basics & Vienna Gambit Accepted',
    subtitle: 'Short, direct lessons: put the knight on c3, strike with 3.f4!, and punish 3...exf4',
  },
  'vienna-u2': {
    title: 'Unit 2: The Copycat Defense (2...Nc6) & 4.Qg4!',
    subtitle: 'Punish 3...Bc5 with 4.Qg4! and master the positional setup vs 3...Nf6',
  },
  'vienna-u3': {
    title: 'Unit 3: Deep Vienna Gambit (Full 3...d5 Lines)',
    subtitle: 'Now that you know the basics, master the complete 5.Nf3 and 5.Qf3 lines',
  },
  'vienna-u4': {
    title: 'Unit 4: Subvariations, Frankenstein-Dracula & Traps',
    subtitle: 'Against 2...Bc5, Mieses System (3.g3), Hamppe-Muzio, and the wild 4.Qh5!',
  },
  // Caro-Kann
  'ck-u1': {
    title: 'Unit 1: Caro-Kann Fundamentals & Advance Variation',
    subtitle: 'Start with short 4–5 move sequences to internalize the 1...c6 plan',
  },
  'ck-u2': {
    title: 'Unit 2: Classical Variation (3.Nc3 dxe4 4.Nxe4)',
    subtitle: 'The three elite replies: 4...Bf5, Tartakower (4...Nf6), and Karpov (4...Nd7)',
  },
  'ck-u3': {
    title: 'Unit 3: Exchange, Panov Attack & Bayonet',
    subtitle: 'Master the Panov Attack (4.c4), Classical Exchange, and 5.g4 storm',
  },
  'ck-u4': {
    title: 'Unit 4: Sidelines, Fantasy & Online Gambits',
    subtitle: 'Refute the Two Knights, Fantasy Variation, and the viral Alien Gambit',
  },
  // Classics White
  'it-u1': {
    title: 'Unit 1: Giuoco Piano & Evans Gambit',
    subtitle: 'Mainlines against 3...Bc5',
  },
  'it-u2': {
    title: 'Unit 2: Two Knights Defense (3...Nf6)',
    subtitle: 'Launch the Fried Liver Attack (4.Ng5!) and punish 5...Nxd5',
  },
  'lon-u1': {
    title: 'Unit 1: The Classic London Pyramid',
    subtitle: 'Master the d4-e3-c3 pyramid and the unstoppable Ne5 outpost',
  },
  'lon-u2': {
    title: "Unit 2: Against King's Indian & Jobava London",
    subtitle: 'Attack the fianchetto with h4 and learn the tactical Jobava Nc3 + Bf4',
  },
  'qg-u1': {
    title: "Unit 1: Queen's Gambit Declined (2...e6)",
    subtitle: 'Classical Bg5 pressure and the powerful Carlsbad Exchange Variation',
  },
  'qg-u2': {
    title: "Unit 2: Queen's Gambit Accepted (2...dxc4) & Slav (2...c6)",
    subtitle: 'Reclaim c4 with central dominance and neutralize the Slav',
  },
  'rl-u1': {
    title: 'Unit 1: Morphy Defense (3...a6) & Exchange Variation',
    subtitle: 'The pillars of the Ruy Lopez against 3...a6',
  },
  'rl-u2': {
    title: 'Unit 2: Against the Berlin Defense (3...Nf6)',
    subtitle: 'Keep attacking chances alive against the Grandmaster wall',
  },
  // Classics Black
  'sic-u1': {
    title: 'Unit 1: Open Sicilian — Najdorf & Accelerated Dragon',
    subtitle: 'The two most dynamic weapons against 2.Nf3 and 3.d4',
  },
  'sic-u2': {
    title: 'Unit 2: Fighting Anti-Sicilians',
    subtitle: 'Punish the Alapin (2.c3) and handle the Closed Sicilian (2.Nc3)',
  },
  'fr-u1': {
    title: 'Unit 1: Advance & Classical Variations',
    subtitle: 'Demolish the d4-e5 chain with ...c5, ...Nc6, and ...Qb6',
  },
  'fr-u2': {
    title: 'Unit 2: Tarrasch (3.Nd2) & Exchange Variation',
    subtitle: 'Activate your pieces effortlessly against White’s sidelines',
  },
  'kid-u1': {
    title: 'Unit 1: Classical Variation & Kingside Storm',
    subtitle: 'The iconic ...e5, ...Nc6, ...Ne7, and ...f5! maneuver',
  },
  'kid-u2': {
    title: 'Unit 2: Against Sämisch & London System',
    subtitle: 'Strike quickly with ...c5 against solid White setups',
  },
  'scand-u1': {
    title: 'Unit 1: Classic (3...Qa5) & Modern (3...Qd6) Scandinavian',
    subtitle: 'Caro-Kann style solidity with an always-active light-squared bishop',
  },
};

const LESSON_EN: Record<string, LessonEnEntry> = {
  // Vienna
  'vienna-u1-l1': {
    title: 'First Steps: The Vienna Gambit Accepted',
    subtitle: 'Short 4–6 move sequences teaching the real essence of the Vienna',
  },
  'vienna-u1-l2': {
    title: 'Quick Punishments vs Accepted Gambit & 3...d6',
    subtitle: 'Win the queen against 4...Qe7 and dominate passive 3...d6',
  },
  'vienna-u2-l1': {
    title: 'The Deadly 4.Qg4! Attack (vs 3...Bc5)',
    subtitle: 'The most famous Vienna trap when Black leaves g7 undefended',
  },
  'vienna-u2-l2': {
    title: 'Complete Vienna Copycat (3.Bc4 Nf6 4.d3)',
    subtitle: 'How to play when Black defends accurately in the Copycat',
  },
  'vienna-u3-l1': {
    title: 'Classical Vienna Gambit: Full Lines (5.Nf3)',
    subtitle: 'Complete replies against 5...Be7, 5...Bg4, 5...Bb4, and 5...Nc6',
  },
  'vienna-u3-l2': {
    title: 'The Aggressive 5.Qf3 Weapon (Chessly Style)',
    subtitle: 'Immediate pressure on the e4 knight with 5.Qf3!',
  },
  'vienna-u4-l1': {
    title: 'Against 2...Bc5, Mieses System & Hamppe-Muzio',
    subtitle: 'Clean responses to Black’s less common move-2 deviations',
  },
  'vienna-u4-l2': {
    title: 'Frankenstein-Dracula & Master Challenge',
    subtitle: 'The wildest tactical chaos of the Vienna (3.Bc4 Nxe4 4.Qh5!)',
  },
  // Caro-Kann
  'ck-u1-l1': {
    title: 'First Steps: The 4 Core Ideas (4–5 moves)',
    subtitle: 'Learn immediately what to play vs Advance, Classical, Exchange, and 2.Bc4',
  },
  'ck-u1-l2': {
    title: 'Advance Variation: Full Plans & Tal Attack',
    subtitle: 'Master the Short Variation, Bd3 trade, Tal Attack (4.h4 h5!), and 3...c5!',
  },
  'ck-u2-l1': {
    title: 'Classical 4...Bf5 & Tartakower (4...Nf6)',
    subtitle: 'Give your bishop air with 6...h6 and control the whole board',
  },
  'ck-u2-l2': {
    title: 'Karpov Variation (4...Nd7) & Avoiding Smothered Mate',
    subtitle: 'Pure positional play plus the famous 6.Nd6# trap you must know',
  },
  'ck-u3-l1': {
    title: 'Classical Exchange, Panov Attack (4.c4) & Bayonet (5.g4)',
    subtitle: 'Accurate counterplay against White’s sharpest tries',
  },
  'ck-u4-l1': {
    title: 'Two Knights (2.Nc3), Fantasy (3.f3) & Alien Gambit',
    subtitle: 'Final boss tests against the sharpest online weapons',
  },
  // Classics
  'it-u1-l1': {
    title: 'Giuoco Piano, Pianissimo & Evans Gambit',
    subtitle: 'Central control and classic kingside attacks',
  },
  'it-u2-l1': {
    title: 'Fried Liver Attack (4.Ng5!)',
    subtitle: 'Punish 3...Nf6 by targeting the vulnerable f7 square immediately',
  },
  'lon-u1-l1': {
    title: 'Main Setup vs d5 and vs c5',
    subtitle: 'The positions you will reach in 70% of your London games',
  },
  'lon-u2-l1': {
    title: 'Against 1...Nf6 2...g6 & Jobava London',
    subtitle: 'Launch h4 against the fianchetto and learn the Jobava Nb5 threat',
  },
  'qg-u1-l1': {
    title: 'Classical Declined & Exchange Variation',
    subtitle: 'Pressure on d5 and the queenside minority attack',
  },
  'qg-u2-l1': {
    title: 'Against the Accepted & Slav Defense',
    subtitle: 'Punish 2...dxc4 with e4 and prevent ...b5 in the Slav',
  },
  'rl-u1-l1': {
    title: 'Closed Spanish & Exchange Variation',
    subtitle: 'The classic c3-d4 buildup and superior endgames with 4.Bxc6',
  },
  'rl-u2-l1': {
    title: 'Anti-Berlin (4.d3)',
    subtitle: 'Keep the queens on and fight for a rich middlegame',
  },
  'sic-u1-l1': {
    title: 'Sicilian Najdorf (5...a6) & Accelerated Dragon',
    subtitle: 'Fierce counterplay on the c-file and the long dark diagonal',
  },
  'sic-u2-l1': {
    title: 'Against Alapin (2.c3) & Closed Sicilian (2.Nc3)',
    subtitle: 'Effortless equality and immediate central counterattack',
  },
  'fr-u1-l1': {
    title: 'Advance (3.e5) & Classical (3.Nc3)',
    subtitle: 'Relentless pressure on the base of White’s pawn chain at d4',
  },
  'fr-u2-l1': {
    title: 'Against Tarrasch (3.Nd2 c5!) & Exchange (3.exd5)',
    subtitle: 'Open, comfortable piece activity for Black',
  },
  'kid-u1-l1': {
    title: 'Classical Variation (6.Be2 e5!)',
    subtitle: 'Launch the Mar del Plata kingside avalanche with ...f5',
  },
  'kid-u2-l1': {
    title: 'Against Sämisch (5.f3) & London (2.Bf4)',
    subtitle: 'Fast ...c5 counterplay against both solid White systems',
  },
  'scand-u1-l1': {
    title: 'Mainline 3...Qa5 & Modern 3...Qd6',
    subtitle: 'Simple development and a rock-solid pawn structure',
  },
};

const LINE_EN: Record<string, LineEnEntry> = {
  // Vienna lines
  'vienna-basic-accepted-core': {
    name: 'The Essence of the Vienna: 3.f4 exf4 4.e5!',
    summary:
      'The #1 reason to play the Vienna: knight out to c3 keeping the f-pawn free, strike with 3.f4!, and if Black accepts, 4.e5! sends their knight straight back home.',
    moveComments: {
      0: 'Claim the center and open lines for the queen and bishop.',
      1: 'Black mirrors in the center.',
      2: 'The Vienna Opening! Put the knight on c3 (not Nf3) so the f-pawn stays free to launch f4.',
      3: 'Black’s most common reply, attacking e4.',
      4: 'The Vienna Gambit! Offer the f-pawn to deflect Black’s e5 pawn and take over the center.',
      5: 'Black accepts the gambit! This is the most common mistake at club and online level.',
      6: 'The killer punch! Black’s knight on f6 has no safe forward square and must retreat to g8.',
      7: 'Humiliating retreat back to its starting square.',
      8: 'Crucial move! Develop naturally and stop Qh4+, leaving Black completely cramped.',
    },
  },
  'vienna-basic-accepted-center': {
    name: 'Gambit Accepted: Taking the Center with d4',
    summary:
      'After pushing the knight back to g8 and playing 5.Nf3, if Black tries 5...d6 we grab the whole center with 6.d4 and win back f4 with huge advantage.',
    moveComments: {
      2: 'Knight outside on c3 defending e4 and freeing the f-pawn.',
      4: 'Launch the Vienna Gambit.',
      5: 'Black takes the pawn.',
      6: 'Kick the knight back to g8.',
      8: 'Cover h4 and develop.',
      9: 'Black tries to challenge your e5 pawn.',
      10: 'Massive center! Opens the c1 bishop to recapture f4 on the next move.',
      12: 'Pin the e5 pawn against the Black king and prepare Qxe5+ and Bxf4 with a crushing lead.',
    },
  },
  'vienna-basic-declined-intro': {
    name: 'When Black Knows Theory: 3...d5!',
    summary:
      'If Black declines the gambit and strikes back with 3...d5, master the essential first 5 moves: 4.fxe5 Nxe4 5.Nf3.',
    moveComments: {
      2: 'Enter the Vienna.',
      4: 'Vienna Gambit.',
      5: 'Black’s only strong theoretical reply: counterattack in the center.',
      6: 'Capture on e5 while immediately attacking the knight on f6.',
      7: 'Black’s knight jumps into the center to recover the pawn.',
      8: 'Solid foundation! Develop, prevent Qh4+, and prepare d4 and Bd3.',
    },
  },
  'vienna-basic-copycat-intro': {
    name: 'Golden Rule vs Copycat: 2...Nc6 3.Bc4!',
    summary:
      'Learn this 4-move rule: if Black copies you with 2...Nc6 instead of 2...Nf6, develop 3.Bc4 first and prepare f4 with 4.d3.',
    moveComments: {
      3: 'The Copycat Defense: avoids our 4.e5 trick because there is no knight on f6 yet.',
      4: 'Golden rule! Against 2...Nc6 develop 3.Bc4 eyeing f7 before playing f4.',
      5: 'Black develops and covers g7.',
      6: 'Solidify e4, free the c1 bishop, and prepare to launch f4 next.',
    },
  },
  'vienna-accepted-qe7-trap': {
    name: 'The Trap vs 4...Qe7 (Wins the Queen!)',
    summary:
      'When Black tries to pin your e5 pawn with 4...Qe7, unpin with 5.Qe2 and leap in with 7.Nd5! to win the queen via discovered check.',
    moveComments: {
      6: 'Attack the knight on f6.',
      7: 'Black pins the e5 pawn hoping to avoid exf6.',
      8: 'Unpin immediately! Now the f6 knight is trapped again.',
      9: 'The knight must retreat to g8.',
      10: 'Natural development.',
      11: 'Black tries to attack e5.',
      12: 'Lethal fork! Attacks the queen on e7 and threatens Nxc7+.',
      13: 'Black retreats the queen... right into a deadly tactic!',
      14: 'Deflection sacrifice! If Black captures with the queen, a discovered check awaits.',
      16: 'DISCOVERED CHECK from Qe2 while the d6 pawn attacks the Black queen on c7! Winning the queen.',
    },
  },
  'vienna-accepted-ng8': {
    name: 'Gambit Accepted: Winning Back f4 with Total Dominance',
    summary:
      'Complete punishment when Black accepts 3...exf4: pin with 7.Qe2, capture e5 with check, and reclaim f4 with an overwhelming development lead.',
    moveComments: {
      12: 'Central pin: Black cannot comfortably defend e5.',
      14: 'Win back e5 with check while eyeing g7.',
      16: 'Recapture f4 with massive development and space advantage.',
    },
  },
  'vienna-declined-d6': {
    name: 'Against Passive 3...d6',
    summary: 'If Black declines passively with 3...d6, develop harmoniously with Nf3, Bc4, and d3.',
    moveComments: {
      5: 'Solid but very passive defense.',
      6: 'Develop while pressuring e5.',
      8: 'The bishop eyes f7 actively.',
      10: 'Secure the center and prepare castling.',
    },
  },
  'vienna-qg4-qf6': {
    name: 'Crushing 3...Bc5 with 4.Qg4! Qf6 5.Nd5!',
    summary:
      'A classic 10-move crusher: 4.Qg4 attacks g7 and after 4...Qf6, 5.Nd5! wins decisive tempos and traps the Black queen.',
    moveComments: {
      5: 'Common mistake! Develops the bishop leaving g7 undefended.',
      6: 'BOOM! Immediately attacks the undefended g7 pawn.',
      7: 'Defends g7 and threatens Qxf2+, but walks straight into Nd5.',
      8: 'Devastating fork! Attacks the queen on f6 and the c7 royal fork square.',
      10: 'The king is completely safe and Nh3 is coming next.',
      12: 'Develop with tempo attacking the queen and covering the f-file.',
      14: 'Threatens c3 trapping the queen or Rf1. Completely winning!',
    },
  },
  'vienna-qg4-g6': {
    name: 'Against 4.Qg4 g6 (Dark-Square Holes)',
    summary:
      'If Black saves g7 with 4...g6, target f7 with 5.Qf3 and exploit the huge dark-square holes.',
    moveComments: {
      7: 'Saves the pawn but severely weakens f6 and h6.',
      8: 'Threatens Qxf7 checkmate! Forces Black onto the defensive.',
      10: 'Prevents Nd4 and prepares d3 and Bg5.',
    },
  },
  'vienna-qg4-kf8': {
    name: 'Against 4.Qg4 Kf8 (Black Loses Castling)',
    summary:
      'Moving the king to f8 saves g7 at the cost of losing castling rights forever.',
    moveComments: {
      7: 'Black forfeits castling rights.',
      8: 'Renew the mate threat on f7 with tempo.',
      10: 'Dominant position with easy development.',
    },
  },
  'vienna-copycat-bc5': {
    name: 'Classic 5.f4 Plan vs 4...Bc5',
    summary: 'Strike with the thematic 5.f4 and then hunt down Black’s active bishop with Na4.',
    moveComments: {
      8: 'Thematic break! Now the c1 bishop supports the attack and f4 is rock solid.',
      12: 'Masterful maneuver: hunt down Black’s strong c5 bishop.',
      16: 'Bishop pair and a strong center.',
    },
  },
  'vienna-copycat-bb4': {
    name: 'Against the 4...Bb4 Pin (Nge2 Setup)',
    summary: 'Develop the g1 knight to e2 to defend c3, avoid doubled pawns, and keep f4 ready.',
    moveComments: {
      8: 'Protects c3, keeps the f-pawn free, and avoids doubled pawns.',
      12: 'Break the pin comfortably.',
    },
  },
  'vienna-copycat-na5': {
    name: 'Against 4...Na5 (Hunting Our Bishop)',
    summary: 'Don’t waste time retreating the bishop: play Nge2 and recapture dxc4 to control d5.',
    moveComments: {
      8: 'Keep developing without losing tempos.',
      10: 'Recapture toward the center controlling the key d5 square.',
    },
  },
  'vienna-gambit-be7': {
    name: 'Mainline vs 5...Be7',
    summary: 'Grab the center with d4, aim at h7 with Bd3, and open the f-file after castling.',
    moveComments: {
      10: 'Claim a strong center and open the c1 bishop.',
      12: 'Aim straight at h7 and pressure the e4 knight.',
      14: 'Reinforce d4 and open both the b- and f-files.',
      16: 'Safe king and a rook ready on the open f-file.',
    },
  },
  'vienna-gambit-bg4': {
    name: 'Against the 5...Bg4 Pin (6.Qe2 & O-O-O)',
    summary: 'Unpin with 6.Qe2, recapture dxc3 to open lines, and castle queenside to launch an attack.',
    moveComments: {
      10: 'Pressure the e4 knight and prepare queenside castling.',
      12: 'Open the c1 bishop diagonal and the d-file.',
      16: 'Opposite-side castling! Your rook pressures d5 and you have a fierce kingside attack.',
    },
  },
  'vienna-gambit-bb4': {
    name: 'Against the 5...Bb4 Pin',
    summary: 'Same thematic plan with 6.Qe2, dxc3, Bf4, and O-O-O with the bishop pair.',
    moveComments: {
      10: 'Attack e4 forcing Black to give up the bishop.',
      16: 'Bishop pair and direct pressure on d5.',
    },
  },
  'vienna-gambit-nc6': {
    name: 'Against 5...Nc6 (Pressure with 6.Bb5)',
    summary: 'Pin the c6 knight with 6.Bb5 and gain a crucial tempo with d4.',
    moveComments: {
      10: 'Pin the knight, neutralizing its central control.',
      12: 'Central strike gaining a tempo on the bishop.',
      18: 'Strong center and an open f-file.',
    },
  },
  'vienna-qf3-nxc3': {
    name: '5.Qf3 against 5...Nxc3',
    summary: 'Chessly’s signature weapon: 5.Qf3 pressures e4 and sets up d4, Bd3, and Ne2.',
    moveComments: {
      8: 'Attack the e4 knight twice immediately.',
      14: 'The bishop aims straight at h7 like a laser.',
      16: 'Ready for O-O and a direct kingside attack.',
    },
  },
  'vienna-qf3-f5': {
    name: '5.Qf3 against 5...f5',
    summary: 'Undermine e4 with 6.d3 and punish Black’s kingside weaknesses with Qg3.',
    moveComments: {
      10: 'Immediately challenge the knight on e4.',
      14: 'Pressure g7 and disrupt Black’s kingside development.',
    },
  },
  'vienna-qf3-nc6': {
    name: '5.Qf3 against 5...Nc6 (Bb5 Tactic)',
    summary: 'Pin with 6.Bb5 stopping Nd4 and reach a favorable endgame against Black’s isolated e4 pawn.',
    moveComments: {
      10: 'Stop Nd4 by pinning the knight.',
      18: 'Rapid development and clear structural advantage.',
    },
  },
  'vienna-bc5-na4': {
    name: 'Against 2...Bc5: Hunting the Bishop with 4.Na4!',
    summary: 'Develop 3.Nf3 and after 3...d6 hunt down Black’s best bishop with 4.Na4! to claim the bishop pair.',
    moveComments: {
      6: 'Force the c5 bishop off the board and secure the bishop pair.',
      10: 'Open the center for your two bishops.',
    },
  },
  'vienna-bc5-nxe5': {
    name: 'Center Fork Trick vs 2...Bc5 3.Nf3 Nc6',
    summary: 'Temporary knight sacrifice 4.Nxe5! winning back the piece with the 5.d4 fork.',
    moveComments: {
      6: 'Tactical trick! After Nxe5, d4 forks both minor pieces.',
      8: 'Central pawn fork recovering the piece with extra space.',
    },
  },
  'vienna-mieses-g3': {
    name: 'Mieses Variation (3.g3) — Positional Option',
    summary: 'A solid, venomous fianchetto option placing the bishop on the long g2 diagonal.',
    moveComments: {
      4: 'Mieses Variation: the bishop will dominate from g2.',
      8: 'Attack d5 while activating the bishop.',
      10: 'Control d4 and open the b-file.',
    },
  },
  'vienna-hamppe-muzio': {
    name: 'Hamppe-Muzio Gambit (2...Nc6 3.f4 exf4 4.Nf3 g5)',
    summary: 'Romantic knight sacrifice with 6.Bc4 to blow open every line toward f7.',
    moveComments: {
      10: 'Hamppe-Muzio sacrifice aiming straight at f7!',
      12: 'Wide-open f-file and a fierce attack on the Black king.',
    },
  },
  'vienna-frankenstein-main': {
    name: 'Frankenstein-Dracula: 4.Qh5 Nd6 5.Bb3 Attack',
    summary: 'The legendary tactical fireworks 4.Qh5, 6.Nb5!, and 8.Qd5! winning the rook on a8.',
    moveComments: {
      5: 'Welcome to the legendary Frankenstein-Dracula Variation!',
      6: 'Threatens both Qxf7# checkmate and Qxe5+!',
      10: 'Threatens Nxd6+ (reopening Qxf7#) and Nxc7+.',
      12: 'Renews the Qxf7# mate threat.',
      14: 'Unstoppable queen renewing Qf7# and Nxd6+!',
      16: 'Royal fork on the king and the a8 rook!',
      18: 'Clean rook won in a tactical masterpiece!',
    },
  },
  'vienna-frankenstein-g6-blunder': {
    name: 'Instant Punishment vs 4...g6??',
    summary: 'If Black panics with 4...g6??, 5.Qxe5+ forks the king and the h8 rook immediately.',
    moveComments: {
      7: 'Grave blunder: leaves e5 undefended.',
      8: 'Double attack on the king and the h8 rook!',
      10: 'Free rook on move 6.',
    },
  },
  'vienna-vs-f5': {
    name: 'Punishing the Premature 2...f5? Gambit',
    summary: 'Accept the pawn and hold the advantage cleanly with g4 and Bg2.',
    moveComments: {
      8: 'Extra pawn and total control of the long diagonal.',
    },
  },

  // Caro-Kann lines
  'ck-basic-advance': {
    name: 'Core 1: Against the Advance (3.e5 Bf5 & c5!)',
    summary:
      'Golden rule against 3.e5: get your bishop out to f5 BEFORE playing e6, then strike White’s center with c5!.',
    moveComments: {
      0: 'White claims the center.',
      1: 'Caro-Kann! Prepare 2...d5 with pawn support without locking in the c8 bishop.',
      3: 'Challenge White’s center immediately.',
      4: 'Advance Variation.',
      5: 'Key move! Develop the bishop outside the pawn chain before closing with e6.',
      7: 'Reinforce d5 and open the diagonal for the f8 bishop.',
      9: 'The thematic break! Attack the base of White’s center at d4.',
    },
  },
  'ck-basic-classical': {
    name: 'Core 2: Against the Classical (3.Nc3 dxe4 4.Nxe4 Bf5)',
    summary: 'When White defends e4 with 3.Nc3, capture dxe4 and develop the bishop to f5 with tempo.',
    moveComments: {
      4: 'Classical Variation.',
      5: 'Resolve the central tension.',
      7: 'Develop the bishop with tempo on the e4 knight.',
      9: 'Active bishop and an ultra-solid position.',
    },
  },
  'ck-basic-exchange': {
    name: 'Core 3: Against the Exchange (3.exd5 cxd5)',
    summary: 'Recapture cxd5 opening the c-file and develop Nc6 and Nf6 pressuring d4.',
    moveComments: {
      4: 'Exchange Variation.',
      5: 'Open the c-file for your rooks.',
      7: 'Attack d4 right away.',
      9: 'Natural development; next bring the bishop to g4 or f5.',
    },
  },
  'ck-hillbilly-refute': {
    name: 'Core 4: Quick Refutation vs Hillbilly Attack (2.Bc4 d5!)',
    summary: 'Very common online: strike back with 2...d5! gaining a tempo and block Qh5 with g6.',
    moveComments: {
      2: 'The Hillbilly Attack trying to cheese f7.',
      3: 'Instant counterstrike hitting the bishop with tempo!',
      5: 'Win the central pawn cleanly.',
      6: 'White threatens mate on f7.',
      7: 'Block the mate and kick White’s queen away.',
    },
  },
  'ck-adv-short': {
    name: 'Full Short Variation (5...c5! 6.Be3 cxd4)',
    summary: 'Open the c-file after c5 and route your knights to e7 and c6 to pressure d4 and e5.',
    moveComments: {
      11: 'Open the c-file.',
      13: 'The knight heads for c6 or g6 to attack e5.',
      15: 'Active pressure across White’s entire center.',
    },
  },
  'ck-tal-h5': {
    name: 'Stopping the Tal Attack (4.h4 h5!)',
    summary: 'When White plays 4.h4 threatening g4 to trap your bishop, stop it cold with 4...h5!.',
    moveComments: {
      6: 'The Tal Attack: threatens g4 trapping the bishop.',
      7: 'Stops g4 cold and locks down the f5 square.',
      13: 'Active counterattack hitting both b2 and d4.',
      15: 'Tear down White’s center.',
    },
  },
  'ck-adv-bd3': {
    name: 'Against 4.Bd3 (Trading Light-Squared Bishops)',
    summary: 'Happily trade bishops on d3 and immediately strike with c5 and Qb6.',
    moveComments: {
      7: 'Trade off the light-squared bishops without hesitation.',
      15: 'Double pressure on d4 and b2.',
    },
  },
  'ck-botvinnik-c5': {
    name: 'Dynamic Alternative: Botvinnik-Carls (3...c5!)',
    summary: 'Strike the center on move 3 before developing the bishop for ultra-dynamic play.',
    moveComments: {
      5: 'Botvinnik-Carls! Hit d4 on move 3.',
      7: 'Recover c5 comfortably with the f8 bishop.',
    },
  },
  'ck-classical-bf5': {
    name: 'Classical Mainline (6.h4 h6! 7.Nf3 Nd7)',
    summary: 'The gold standard: 6...h6 creates the h7 retreat for your bishop and Nd7 covers e5.',
    moveComments: {
      11: 'Essential move! Creates the h7 escape square for your bishop.',
      19: 'Impenetrable fortress; follow up with Ngf6, Be7, and O-O.',
    },
  },
  'ck-tartakower-nf6': {
    name: 'Tartakower / Korchnoi Variation (4...Nf6 5.Nxf6+ exf6)',
    summary: 'Lightning-fast development and an open e-file for your rooks.',
    moveComments: {
      7: 'Tartakower Variation.',
      9: 'Open the f8 bishop and the e-file.',
      15: 'In-between check seizing the open e-file.',
      17: 'Defends h7 while gaining kingside space.',
    },
  },
  'ck-karpov-main': {
    name: 'Karpov Variation (4...Nd7 5.Nf3 Ngf6)',
    summary: 'Recapture with the knight on f6 keeping an immaculate pawn structure.',
    moveComments: {
      7: 'Prepares Ngf6.',
      15: 'Flawless pawn structure.',
    },
  },
  'ck-karpov-smothered-avoid': {
    name: 'Avoiding the Smothered Mate Trap (5.Qe2!)',
    summary: 'WATCH OUT! After 4...Nd7 5.Qe2, playing 5...Ngf6?? loses instantly to 6.Nd6#. Always play 5...e6!.',
    moveComments: {
      8: 'Classic trap! Threatens 6.Nd6# smothered mate if you play Ngf6??.',
      9: 'Correct! Opens the bishop to d6 and gives the king an escape square on e7.',
    },
  },
  'ck-exchange-main': {
    name: 'Full Exchange Variation (6...Bg4 7.Qb3 Qd7)',
    summary: 'Carlsbad structure: defend b7 cleanly with Qd7 and challenge the f4 bishop via Bd6.',
    moveComments: {
      13: 'Defend b7 cleanly and connect your rooks.',
    },
  },
  'ck-panov-e6': {
    name: 'Against the Panov Attack (4.c4 Nf6 5.Nc3 e6)',
    summary: 'Pin with Bb4, blockade d5 with the knight, and target White’s isolated queen pawn.',
    moveComments: {
      11: 'Pin c3 and prepare fast castling.',
      13: 'Blockade the square in front of the isolated d4 pawn.',
    },
  },
  'ck-adv-bayonet': {
    name: 'Against the Bayonet Attack (3.e5 Bf5 4.Nc3 e6 5.g4)',
    summary: 'Retreat calmly and counterattack in the center with c5!.',
    moveComments: {
      11: 'Classic rule: meet a flank attack with a central counterstrike.',
      13: 'Stop White’s h5 push and create h7 for the bishop.',
    },
  },
  'ck-two-knights-bg4': {
    name: 'Two Knights Attack (2.Nc3 d5 3.Nf3 Bg4)',
    summary: 'Pin with Bg4, trade bishop for knight, and build an unbreakable dark-square fortress.',
  },
  'ck-fantasy-dxe4': {
    name: 'Against the Fantasy Variation (3.f3 dxe4 4.fxe4 e5!)',
    summary: 'Blow open the center immediately with 4...e5! exploiting the weakened e1-h4 diagonal.',
    moveComments: {
      7: 'Immediate central counterstrike hitting d4 and eyeing Qh4+!',
      9: 'Pin the knight piling maximum pressure onto d4.',
    },
  },
  'ck-alien-gambit': {
    name: 'Refuting the Alien Gambit (5.Ng5 h6 6.Nxf7)',
    summary: 'Accept the free knight calmly, shut down the diagonal with e6, and consolidate a full piece ahead.',
    moveComments: {
      10: 'The viral Alien Gambit!',
      11: 'Accept the piece with ice-cold calm.',
      13: 'Key move! Shut down the a2-g8 diagonal.',
      17: 'Prepare Kg8 safely a full piece up.',
    },
  },

  // Classic White & Black lines
  'it-giuoco-main': {
    name: 'Classical Giuoco Piano (4.c3 Nf6 5.d4)',
    summary: 'Prepare the central d4 strike with 4.c3 to blast open lines against the Black king.',
  },
  'it-pianissimo': {
    name: 'Modern Giuoco Pianissimo (4.c3 Nf6 5.d3)',
    summary: 'Grandmaster positional buildup: Nbd2-f1-g3 and long-term kingside pressure.',
  },
  'it-evans-gambit': {
    name: 'Evans Gambit (4.b4! Bxb4 5.c3)',
    summary: 'Sacrifice the b-pawn to gain explosive tempos and build an overwhelming center.',
  },
  'it-fried-liver-sacrifice': {
    name: 'Fried Liver Sacrifice (5...Nxd5?! 6.Nxf7!)',
    summary: 'When Black recaptures with the knight on d5, sacrifice on f7 and drag the Black king into the center.',
  },
  'it-polerio-na5': {
    name: 'Against Theoretical 5...Na5 (Polerio Defense)',
    summary: 'Check on b5, keep your extra pawn safely, and castle.',
  },
  'lon-main-bd6': {
    name: 'Mainline vs ...Bd6 (Open h-file)',
    summary: 'Retreat to g3 when challenged: if Black takes Bxg3, hxg3 opens the h-file for an attack.',
  },
  'lon-vs-c5-qb6': {
    name: 'Against Fast 2...c5 & ...Qb6',
    summary: 'Meet ...Qb6 calmly with Qb3: trading queens opens the a-file for your rook.',
  },
  'lon-vs-kid-h4': {
    name: "London vs King's Indian (Nc3 + Qd2 + h4!)",
    summary: 'Switch plans against the fianchetto and storm the kingside with h4-h5.',
  },
  'lon-jobava-main': {
    name: 'Jobava London (2.Nc3 & 3.Bf4)',
    summary: 'The sharpest tactical version of the London, threatening Nb5 on c7 immediately.',
  },
  'qg-qgd-exchange': {
    name: 'Exchange Variation (4.cxd5 exd5 5.Bg5)',
    summary: 'Fix the Carlsbad structure for a queenside minority attack (b4-b5) or central e4 break.',
  },
  'qg-qgd-classic': {
    name: 'Classical 4.Bg5 Be7 5.e3',
    summary: 'Maintain central tension and keep Black’s c8 bishop bottled up.',
  },
  'qg-qga-e4': {
    name: "Queen's Gambit Accepted (3.e4!)",
    summary: 'If Black surrenders the center with 2...dxc4, seize full central control with 3.e4! and recapture Bxc4.',
  },
  'qg-slav-main': {
    name: 'Against the Slav Defense (2...c6 3.Nf3 Nf6 4.Nc3)',
    summary: 'Prevent ...b5 with 5.a4 and reclaim the c4 pawn with central advantage.',
  },
  'rl-closed-main': {
    name: 'Closed Ruy Lopez (5.O-O Be7 6.Re1)',
    summary: 'Defend e4 with 6.Re1, prepare c3-d4, and keep the famous Spanish bishop alive on b3.',
  },
  'rl-exchange': {
    name: 'Exchange Variation (4.Bxc6 dxc6 5.O-O)',
    summary: 'Bobby Fischer’s pragmatic weapon: damage Black’s structure for a winning 4-vs-3 kingside majority.',
  },
  'rl-anti-berlin': {
    name: 'Modern Anti-Berlin (4.d3 Bc5 5.c3)',
    summary: 'Sidestep the dry Berlin endgame with 4.d3 and keep attacking chances alive.',
  },
  'sic-najdorf-e5': {
    name: 'Sicilian Najdorf vs English Attack (6.Be3 e5!)',
    summary: 'The elite setup of Fischer and Kasparov: 5...a6 covers b5 and 6...e5 seizes central space.',
  },
  'sic-accel-dragon': {
    name: 'Accelerated Dragon (2...Nc6 & 4...g6)',
    summary: 'Fast fianchetto on g7 without spending a tempo on d6, preparing the thematic ...d5! break.',
  },
  'sic-alapin-d5': {
    name: 'Against the Alapin (2.c3 d5!)',
    summary: 'Strike the center immediately with 2...d5! since White’s knight can no longer go to c3.',
  },
  'sic-closed-g6': {
    name: 'Against the Closed Sicilian (2.Nc3 Nc6)',
    summary: 'Botvinnik setup with g6, Bg7, d6, and crushing queenside counterplay with Rb8 and b5.',
  },
  'fr-advance-qb6': {
    name: 'Advance Variation (3.e5 c5! 4.c3 Nc6 5.Nf3 Qb6)',
    summary: 'Classic French counterplay: pile pawn, knight, and queen onto White’s d4 base.',
  },
  'fr-classical-nf6': {
    name: 'Classical Variation (3.Nc3 Nf6 4.Bg5 Be7)',
    summary: 'Force 5.e5 and immediately undermine the White center with ...c5 and ...f6.',
  },
  'fr-tarrasch-c5': {
    name: 'Against Tarrasch (3.Nd2 c5!)',
    summary: 'Since 3.Nd2 does not pressure d5, open the center right away with 3...c5!.',
  },
  'fr-exchange': {
    name: 'Against the Exchange Variation (3.exd5 exd5)',
    summary: 'Symmetrical structure where your c8 bishop is freed from move 3.',
  },
  'kid-classical-mar-del-plata': {
    name: 'Mar del Plata Attack (7.O-O Nc6 8.d5 Ne7)',
    summary: 'The most famous King’s Indian plan: once White closes with d5, reroute knights and storm with ...f5-f4.',
  },
  'kid-vs-samisch': {
    name: 'Against the Sämisch Attack (5.f3 O-O 6.Be3 c5!)',
    summary: 'Strike immediately with 6...c5! to unleash the g7 bishop before White consolidates.',
  },
  'kid-vs-london': {
    name: "King's Indian vs London System (2.Bf4)",
    summary: 'Clean setup against the London: castle quickly, play d6, and break with c5 or e5.',
  },
  'scand-qa5-main': {
    name: 'Mainline Scandinavian (3...Qa5 4.d4 Nf6)',
    summary: 'Place the queen safely on a5, develop Bf5, and build a rock-solid c6+e6 fortress.',
  },
  'scand-qd6': {
    name: 'Modern Scandinavian (3...Qd6)',
    summary: 'Popularized by GM Tiviakov: controls e5 and avoids Bd2 discovery tricks.',
  },
};

/**
 * Returns a localized copy of a Course in Spanish ('es') or English ('en').
 * Never mutates IDs, SAN moves, FENs, or arrows, so all SRS/progress stays 100% intact.
 */
const localizedCourseCache = new WeakMap<Course, Course>();

export function localizeCourse(course: Course, language: Language): Course {
  if (language === 'es' || course.isCustom) return course;

  const cached = localizedCourseCache.get(course);
  if (cached) return cached;

  const cEn = COURSE_EN[course.id];
  const localized: Course = {
    ...course,
    title: cEn?.title ?? course.title,
    subtitle: cEn?.subtitle ?? course.subtitle,
    description: cEn?.description ?? course.description,
    units: course.units.map((u) => {
      const uEn = UNIT_EN[u.id];
      return {
        ...u,
        title: uEn?.title ?? u.title,
        subtitle: uEn?.subtitle ?? u.subtitle,
        lessons: u.lessons.map((l) => {
          const lEn = LESSON_EN[l.id];
          return {
            ...l,
            title: lEn?.title ?? l.title,
            subtitle: lEn?.subtitle ?? l.subtitle,
            lines: l.lines.map((ln) => {
              const lnEn = LINE_EN[ln.id];
              if (!lnEn) return ln;
              return {
                ...ln,
                name: lnEn.name,
                summary: lnEn.summary,
                moves: ln.moves.map((m, plyIdx) => {
                  const translatedComment = lnEn.moveComments?.[plyIdx];
                  if (translatedComment) {
                    return { ...m, comment: translatedComment };
                  }
                  // If there is no English override for a Spanish-only move comment, omit Spanish text in EN mode
                  return m.comment ? { ...m, comment: undefined } : m;
                }),
              };
            }),
          };
        }),
      };
    }),
  };

  localizedCourseCache.set(course, localized);
  return localized;
}
