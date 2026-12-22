# Game feel: fast, readable, in control

Players judge a game in its first minute, mostly on a phone, by how it *feels*: does something happen straight away,
do the controls do what I meant, can I tell what is going on without reading? Passing tests and layout checks proves
none of this. These rules come from real complaints about finished games ("slow", "too much text", "controls feel
off", "shallow", "text too big on my phone") and the fixes that worked.

## 1. Action in the first seconds

- The first real action (a jump, a throw, a cast, a move) is possible **within 3 seconds** of pressing Play, and the
  first reward (a catch, a hit, a point) comes **within about 8 seconds**. No intro text, no long camera move first.
- No dead time: speed up or skip waiting (an AI thinking, a long animation, an empty stretch). If the player waits more
  than about 2 seconds with nothing to decide, shorten it or let a tap skip it.
- Measure it with the robot player (see "Pace" below) rather than guessing.

## 2. Show, don't tell

- Teach by doing: the first task is one short line at a time ("Tap the water"), shown next to the thing to touch,
  and it moves on as soon as the player does it.
- On screen during play: **at most a few words at a time**. Icons, arrows, colour, rings and short labels instead of
  sentences. The browser check flags more than about 30 words of text during play.
- No paragraphs on the title or level cards. Rules and stories go in an info card the player opens if they want.
- A win or loss says **why** in a few words ("Out of corks", "Two left standing") and shows the next step.

## 3. Readable on a phone

- Text in the HUD and on cards: **11 to 16 CSS px** on phones. Big numbers (a score, a countdown) can be larger, but
  mark them `data-qa-big` so the check knows they are meant to be. The browser check flags HUD text over 20 px and any
  text under 11 px.
- Add `html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }`. Without it, phones enlarge text by
  themselves and the layout you tested is not the one the player sees.
- Live info at a glance: what is happening, what to do next, what is at stake (time, lives, score, the target) in
  fixed places, always the same colour and icon.

## 4. Controls that do what was meant

- **Touch the exact spot** to act there: tap where to cast, throw, move or aim. Never "tap anywhere" to do something
  that has a position. Draw the aim (a ring, a line) under the finger while it is down, lifted a little above it so the
  finger does not hide it.
- **Thumb buttons that say what they do now:** round, at least 64-80 px, in the corners a thumb reaches, labelled
  with the action of this moment ("Cast", "Strike!", "Reel", "Let go"). No hidden gestures (hold-to-swing, double
  tap, long press) without a visible button that does the same.
- Act on the press, not on the next frame or on release, unless release is the action (a slingshot).
- Every role the player has must be playable and checked: defending as well as attacking, catching as well as
  throwing. If the robot can only test one side, test the other by hand in the browser.
- Juice confirms input within 100 ms: a sound, a flash, a shake, a vibration on phones.
- The keyboard covers everything on PC (arrows to aim, Space for the main action, Enter to repeat, P pause, Esc back).

## 5. Depth, not one trick

- Each world adds a new idea that changes decisions (a new hazard, tool or rule), not just bigger numbers.
- There is something to get better at: timing windows, risk and reward (bigger catch, harder fish), combos, routes.
- A round is short (1-3 minutes) and ends with a clear "one more try" reason: a near miss, a star missed, a new
  unlock in sight.

## Pace: measure it

Have the robot player record times, then check them in a test:

| Measure | Healthy |
|---|---|
| Play pressed → first action possible | ≤ 3 s |
| Play pressed → first reward | ≤ 8 s |
| Longest stretch with nothing to decide | ≤ 2 s (or skippable) |
| Round length | 1-3 min |
| Rewards per minute (catches, hits, points) | 4+ for an arcade game |

## Before calling it done

- [ ] First action within 3 s and first reward within 8 s of Play (measured)
- [ ] No more than a few words on screen during play; no paragraphs anywhere but the info card
- [ ] HUD text 11-16 px on phones; `text-size-adjust: 100%` set
- [ ] Every positional action happens where the finger touches; thumb buttons are labelled with what they do now
- [ ] Every role is playable (attack and defence); juice on every input
- [ ] The browser check passes, *and* you have played it at a phone size yourself and looked at the screenshots
