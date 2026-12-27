# The game

A short RPG that teaches what to say in Hokkien in real situations. Eight scenes can be played:

- **The food centre at 505 Jurong West, Singapore.** The player's grandmother (阿媽) wants dinner; the player buys it
  from the hawker (頭家) and the drinks stall (安娣).
- **The wet market at 505 Jurong West.** Through a doorway from the food centre. The player asks five sellers what
  things are, how to cook them and what they cost, then buys or not.
- **Changi Airport, Singapore.** Take the bus from Block 505. The player checks in, then finds the right gate from what
  the staff say. Flights home land here too.
- **Taoyuan Airport, Taiwan.** The player shows a passport, asks the way, and buys an MRT ticket to Taipei or
  to the high-speed rail station. Fly there from Changi.
- **The high-speed rail station, Taoyuan.** The player finds the counter, buys a ticket to Tainan and goes 樓跤 to the
  train. Take the MRT from the airport.
- **A night market, Taipei.** The signs have no English, so the player asks what things are, avoids oysters, describes
  the 菜頭粿 from home, and asks for a seat. Take the MRT from the airport.
- **A Mazu temple, Tainan.** The player asks which door to use, learns how to worship or asks to look around, and carries
  things to where they are told. Take the high-speed rail from its station.
- **A clinic, Singapore.** The player takes 阿媽 there after dinner. Take the bus from Block 505.

The other places on the map are not built.

It is published at `/game/` as a preview, behind the same courtesy lock as the Translator (`shared/web-access-gate.js`).
The page is noindexed, left out of the sitemap and not linked from the site. The lock runs in the browser and is not
real security: the game's files can still be fetched directly, and its source is in this repository.

## Playing it

1. Build the site: `python -X utf8 tools/build_site.py`
2. Serve it: `python -m http.server 8765 --directory _site`, then open http://localhost:8765/game/

After changing the game, run `python -X utf8 tools/build_pasar.py` to refresh it without building the whole site.

Walk in any direction with the arrow keys, WASD or the on-screen joystick, or tap a spot to walk there.
Press Enter beside someone, or tap them, to talk.
The joystick is at the bottom centre on phones and tablets. On a phone held sideways it is at the right, because the
centre would cover the player, and the header moves to the left side. On touch screens, **Settings** can put the joystick on the left.

To travel, walk to the bus, station or check-in counter in each location and say where you're going (`RIDES` in
`game.js`). The world map shows the way (`wayTo`) but doesn't take you there. The food centre and the wet market are one
building, joined by a doorway. Every way into another area has a portal (`portal` in `PEOPLE`): stepping inside goes through the doorway, or starts the
conversation at a station or gate. Any new location needs its own bus or station, and a cat if pets are allowed there.
Traffic keeps left in Singapore and right in Taiwan. The kerb is always on the far side of the road, so vehicles beside it
face right in Singapore and left in Taiwan.

Petting a cat is the only way to save. Cats live only where pets are allowed (`CATS` in `game.js`): the hawker centre, the
wet market, the night market and outside the temple, but not the clinic, the airports, the station or the trains. Leaving the page
brings the player back to their last save, or to the start of a new game if there is none. **Saves** keeps copies of the
last save in up to four files. All of it is in the browser's storage on that device.

## Version number

The lock screen and the line under the game show the version, such as 0.1 beta. Every update to the game raises it
in both places in `apps/pasar/index.html`:

- **First number:** a big update. The others start again from 0, so 0.3.2 becomes 1.0.
- **Second number:** a minor update. 0.1.1 becomes 0.2.
- **Third number:** a bug fix, left out when there is none. 0.1 becomes 0.1.1.

## How it is made

- `apps/pasar/dialogue.txt`: every line, order piece, shop sign and place name. Edit the Hokkien and English here.
- `apps/pasar/story.json`: the words those lines use, with their citation readings and meanings.
- `apps/pasar/game.js`: the market, the conversations and what each reply leads to. The market is a flat map
  where `y` is also depth: things are drawn in order of their base line, and `solid()` marks the ground
  each one blocks. 頭家 must stay to the right of 阿媽 and 安娣 to the left, because the dialogue gives those
  directions.
- `apps/pasar/map.js`: the map (the Map button or M), which opens on the area the player is in and zooms out to the world with **Zoom out** or
  a right click: the areas, their places and the drawings. You can
  start from Singapore or Taipei. The map looks the same for both; only the descriptions and directions change. Only the food centre, the wet market, the clinic, Taoyuan
  Airport, the night market and the temple can be entered, and only when starting from Singapore. [The storyline](pasar-storyline.md) says what happens in each place.
- `apps/pasar/changi.js`, `clinic.js`, `airport.js`, `hsr.js`, `night.js` and `temple.js`: the drawings of Changi, the clinic,
  Taoyuan's arrivals hall, the high-speed rail station, the night market and the temple. `SCENES` in `game.js` gives each scene its starting point,
  title and money, and `PEOPLE` says who is in it.
- `apps/pasar/train.js`: the MRT and high-speed rail carriages, which the player rides in between places.
- `apps/pasar/money.js`: the notes and coins, which the player drags or taps onto the counter to pay (`counter` in
  `game.js`). They are simplified game money, not copies of the real designs.
- `apps/pasar/transport.js`: the bus at each stop, and the pictures shown during a ride. Singapore's bus is the green one.
- `apps/pasar/music.js`: an original tune for each scene, written as notes and played by the browser. It drops in a
  conversation and lower still while someone speaks. **Settings** turns it off. A new scene needs a tune in `TUNES`.
  The high-speed rail station and both trains play a real recording instead (`RECORDINGS`): 40-second loops cut from field
  recordings by Wu Tsan-Cheng (吳燦政) on the Internet Archive, under CC BY 3.0. **Settings** must keep crediting them.
- `tools/build_pasar.py`: checks each word against the dictionary, works out the sandhi inside each tone
  group, and attaches the recordings. It stops if a word, reading or recording is missing.

Readings are stored with Taipei sandhi digits like the rest of the repository. Whatever the reader's site preference,
people in Taiwan (`TAIPEI_SPEAKERS` in the build script) are shown and heard with Taipei sandhi, and everyone else, the
player included, with Singapore sandhi.

## The place

The scene is drawn from photographs of 505 Jurong West taken from 2024 to 2026, and squeezed to fit a game. It is
seen from the service road.

- **Front:** the yellow four-language sign, the cream front with yellow awning strips, the roof vents, the ringed
  columns, the hydrant and the striped kerb.
- **Food centre:** the row of lit stall signs under silver ducts, the grey tiles, the lanterns, and the fixed tables with
  round stools (orange and blue).
- **Wet market:** tiled counters under red lamps, baskets of goods, a wet floor and drain, and the fruit sellers outside. `roof()` fades when the player walks in.
- **Around it:** Block 503 and the fruit sellers' tree on the left, Block 506 and the steps on the right.

The stall names, stallholders and customers are invented. Do not put real stall names, unit numbers or shop
brands in the game. Which stall stands where is not taken from the real floor plan.

Photographs used: [entrance sign and food centre](https://sethlui.com/505-jurong-west-market-food-centre-guide-singapore/),
[orange tables after the 2024 renovation](https://www.theonlinecitizen.com/2024/12/12/complaints-of-cramped-seating-and-poor-planning-arise-after-jurong-west-hawker-centre-renovation),
[wet market aisle, tree and Block 503](https://visitjurong.com/shop/505-jurong-west-market-food-centre). The block layout
is from [OpenStreetMap](https://www.openstreetmap.org/#map=19/1.34985/103.71855).

## How people talk

The stall conversations follow how ordering is described at Singapore hawker centres: short turns, no welcome, no
names and no small talk. The stallholder asks what you want, then only what the order left out (black or white,
chilli, eating here or packing, hot or cold), then says the price. Calling them 頭家 or 安娣 and saying thanks are
optional and earn hearts. 食飽’쀄 is kept for 阿媽.

Sources: [ordering at a hawker centre](https://trevallog.com/how-to-order-food-in-hawker-centre-singapore/),
[laws of hawker centres](https://www.huffpost.com/kf-seetoh/laws-of-singapore-hawker-centres_b_1837600.html),
[a hawker centre lesson](https://www.aula54.com/en/english-by-countries/singlish-for-living-and-working-in-singapore-b2-c1/03-ordering-local-food-at-a-hawker-centre-with-confidence),
[black and white carrot cake](https://en.wikipedia.org/wiki/Chai_tow_kway) and
[Singaporean Hokkien](https://en.wikipedia.org/wiki/Singaporean_Hokkien). None is a recording of a real
exchange, so Haru's ear decides.

## The airport

The hall is invented and squeezed to fit. As in real life, only the MRT stops at the airport, and the high-speed rail has
its own station a short MRT ride away. The [MRT fare to Taipei](https://travel.tycg.gov.tw/en/traffic/airportmrt) (NT$160)
and the 35-minute journey are real. The NT$35 fare to the high-speed rail
station and the NT$1,190 fare to Tainan have not been confirmed. A game saved before 0.3 with an airport-bought ticket to
Tainan gets the money back.

## On the trains

Every MRT and high-speed rail ride goes through a carriage (`rideOn` in `game.js`), and a longer journey goes through each
one in turn. `stops` in `RIDES` says where to get off each train, and `state.trip` holds the ride so far. The quests can
be done in any order or skipped. Nothing ends the ride but getting off at the right stop.

- **MRT:** offer an old lady the empty seat (she refuses once, to be polite), ask how many stops are left, and count them
  at the doors. The number changes from ride to ride.
- **High-speed rail:** ask the conductor for the seat number (5, 8 or 10), ask the person sitting there to move, buy a
  bento and eat it in the seat, talk to the passenger in seat 7, and listen at the doors for the right city.

Where there is a clip of the real Hokkien announcement (`CLIPS` in `game.js`, `say-*.mp3`), it is played instead of the
game's own voice: on arriving, when the MRT doors open and close, and on boarding the high-speed rail. Haru
typed out their words (section 27d of `dialogue.txt`). Taichung and the night market have no clip. The MRT clips come from
[@ShippoHsuVlog](https://hippoinwindow20.github.io/tymetro/), who asks for a link and an email before public use. The
high-speed rail clips come from [EVERYTHING TAIWAN TRAIN](https://www.youtube.com/watch?v=n-Q35EAFEIo) and carry no
permission. If anyone objects, empty `CLIPS` and delete the files and section 27d.

The carriages, the NT$100 bento and the trolley are invented, and the trains skip most real stops. All the lines
are drafts from 0.4 for Haru to check (sections 27b and 27c of `dialogue.txt`).

## The night market

It is invented, not a real market. 豆花, 蚵仔煎 and 鹹酥雞 share one conversation (`talkStall`), in which the player asks
any of four questions before ordering or turning it down. The 菜頭粿 stall has its own.

## The temple

It is invented, not a real temple. Going in on the right and out on the left, and keeping the middle door for the gods,
is [usual in Taiwan](https://taiwanese-gods.pages.dev/en/culture/rituals/temple-etiquette). The order of worship (one
stick of incense, say where you are from, ask for safety, bow three times) is simplified and needs Haru's check, because
customs differ between temples. `TASKS` in `game.js` lists what to set out and where each thing goes.

## Words Haru has chosen

In Singapore, at the airports and in Taipei, people say 感謝 for thanks. 多謝 is only used at the Tainan temple. The drinks
stall auntie is 安娣, “what” is 什物 and “this” is 제ˋ. “Want” is 愛 in Singapore and 欲 in
Taiwan, so “do you want … or not?” is 愛 … ’매? in Singapore and 欲 … ’뽀ˊ? in Taiwan. Other yes-or-no questions end in ’뽀ˊ. Singapore shop signs spell 大 Toa, 發 Hoat
and 古早 Kor Cha.

## Vetting the Hokkien

All the dialogue is in [`apps/pasar/dialogue.txt`](../apps/pasar/dialogue.txt), in the order it comes up in
the game. It is a draft: every word and reading is in the dictionary, but the sentences, tone groups and
English were written for the game.

**The dialogue editor** is the easiest way to change it. Open **Game Dialogue Editor** in Tangliengim Editors
(`npm run editor`): it lists every line by scene, with a search box, and **Save to the game** writes `dialogue.txt`, works
out the readings and adds any dictionary word the game didn't use yet. If a word has several readings it asks which one,
and a line with a problem is kept back while the rest are saved. The same page is on the website at `/game/editor/`, where
it can't save: changes stay in that browser until **Copy changes** copies them out.
It has its own password, held as a SHA-256 digest in `apps/pasar/editor/editor.js`. Like the game's, that is only a
courtesy lock, since everything on the page is in this public repository. Saving is done by `tools/pasar_editor.py`.

After changing the file by hand instead, run `python -X utf8 tools/build_pasar.py --readings` to fill in its Reading
lines again, then `python -X utf8 tools/build_pasar.py`. A corrected Reading that differs from the dictionary stops the build and is
named, so it can be settled in the dictionary or the word list first. So does a word that is not yet in
`story.json`.

Scenes still being vetted go below the `# ==== DRAFTS ====` line, which the game ignores. Move a
scene above the line when it is built.

The **New words** at the end of the built lines are used in the game before they are in the dictionary, with a guessed
Hanri and reading for Haru to check. Once a word is approved, add it to the dictionary and to `story.json`, and delete its
`[word.…]` entry. A line using a syllable that was never recorded is silent and says “No recording yet”.

**Names and quest bubbles.** Each person has a name tag: their own name from the `[name.…]` lines, with their title below
it, from `PEOPLE` in `game.js`. A title says what the person does, not where they are. A bubble above someone shows whose turn it is, from `questMark()`: `!` for the next thing to do and
`?` for something to bring back. It leaves out anything the player is meant to work out by listening.

**The clinic** (`clinic.js`, and the clinic section of `game.js`) follows dinner: talk to 阿媽 again. `state.clinic.stage`
holds the step the visit has reached, and she walks behind the player until they are back at the food centre.
