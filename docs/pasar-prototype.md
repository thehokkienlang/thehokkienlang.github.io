# The game

A short RPG that teaches what to say in Hokkien in real situations. These scenes can be played:

- **The food centre at 505 Jurong West, Singapore.** The player's grandmother (阿媽) keeps a table for lunch; the player buys it
  from the hawker (頭家) and the drinks stall (安娣), and eats it with her at the table she has kept. The fishball noodle seller is grumpy (`talkNoodles`):
  the player picks 魚圓麵 or 肉脞麵, the noodles, soup or dry, chilli and vinegar, and gets an extra fishball for thanking him.
- **The wet market at 505 Jurong West.** Through a doorway from the food centre. The player asks each of five
  sellers what something is, how to cook it or what it costs, then buys or not. After lunch the player can also bring
  阿媽, who is making fish soup: they bargain for the fish, say what they are cooking, and buy two portions of vegetables.
- **阿媽's flat, Block 503, Singapore.** The story starts here. 阿媽 says what she wants for lunch, then goes down to keep a table.
  There is a TV to watch, a cat to save with, and her bedroom to look round.
- **The void deck of Block 503.** Through a portal at the far left of the hawker centre: letterboxes, stone chess tables, benches, a cat
  and the lift.
- **The supermarket in Block 503.** Through the glass doors in the void deck. The player looks round, takes food from the shelves into a basket (`state.basket`), and can do 阿媽's shopping
  here, at the wet market, or partly at each. The staff stop anyone who tries to leave without paying (`leaveMart`).
  The till and the self-checkout both take cash and [CDC vouchers](https://vouchers.cdc.gov.sg/residents/faq) (`payAtMart`). The player has $200 of them. They give no change, so they are used first, up to the price, and cash pays the rest. Its name is made up. The inside is put together from [photographs of several](https://commons.wikimedia.org/wiki/Category:Interiors_of_supermarkets_in_Singapore).
- **The bus stops on Jurong West Avenue 1.** Along the covered walkway behind the fruit seller. The bus leaves from Blk 454, across the road, so the
  player presses the button and waits for the green man. Buses home stop on the near side, at Blk 502.
- **The bus.** Every bus ride is a map. The bell rings before the stop, or sooner if the player presses it, and then the doors open.
- **The corridor and the lift of Block 503.** Neighbours call out to the player as they pass. The lift is a small map of its own, and
  breaks down on the way home from the clinic.
- **Changi Airport, Singapore.** Take the 502 from Blk 454 and change to the 36 at Promenade. The player checks in, then finds the right gate from what
  the staff say. Flights home land here too.
- **The plane.** The flight attendant says which seat is the player's, and it takes off once they sit there. Drinks come round, the passenger in front
  chats, and the player can sleep until it lands (`runPlane` in `game.js`).
- **Taoyuan Airport, Taiwan.** The player shows a passport, asks the way, and buys an MRT ticket to Taipei.
  Fly there from Changi.
- **Taipei Station.** The only place to change trains: the MRT to the airport and to Shuanglian, and the fast train to
  Tainan. The player also gives a lost passenger directions.
- **Shuanglian Station, Taipei.** The player asks which exit is for the night market.
- **Ningxia Night Market, Taipei.** The signs have no English, so the player asks what things are, avoids oysters, describes
  the 菜頭粿 from home, and asks for a seat. Walk there from Shuanglian Station.
- **Tainan HSR Station.** The player carries an old man's suitcase to the taxi stand. A taxi goes to the temple or the opera.
- **A Mazu temple, Tainan.** The player asks which door to use, learns how to worship or asks to look around, and carries
  things to where they are told. Take a taxi from Tainan HSR Station.
- **Jurong Polyclinic, Singapore.** The player takes 阿媽 there after lunch. Take the 99 from Blk 454.
  The bus back stops across Jurong East Avenue 1. The lights are between the two stops, as on [OpenStreetMap](https://www.openstreetmap.org/#map=19/1.3494/103.7307).
  The front of the building is made up, apart from its three storeys and address: no free photograph could be found.

The other places on the map are not built.

It is published at `/game/` as a preview, behind the same courtesy lock as the Translator (`shared/web-access-gate.js`).
**Remember password** keeps the password in that browser, as plain text, and fills it in next time. The visitor still presses Enter.
The page is noindexed and left out of the sitemap. A controller icon in the header links to it. The lock runs in the browser and is not
real security: the game's files can still be fetched directly, and its source is in this repository.

## Playing it

1. Build the site: `python -X utf8 tools/build_site.py`
2. Serve it: `python -m http.server 8765 --directory _site`, then open http://localhost:8765/game/

After changing the game, run `python -X utf8 tools/build_pasar.py` to refresh it without building the whole site.

Walk in any direction with the arrow keys, WASD or the on-screen joystick, or tap a spot to walk there.
Press Enter or Shift beside someone, or tap them, to talk. Shift also goes on to the next line.
The joystick is at the bottom centre on phones and tablets. On a phone held sideways it is at the right, because the
centre would cover the player. On touch screens, **Settings** can put the joystick on the left.

To travel, walk to the bus, taxi, station or check-in counter in each location (`RIDES` in `game.js`). **Bus drivers never ask where the player is going.** A bus
has a number and a route, and the player chooses it from the route guide on the pole (`ROUTES`). Singapore has the buses. For now every trip in Taipei is
by MRT, and every trip in Tainan by taxi, whose driver does ask. The world map shows the way (`wayTo`) but doesn't take you there. The food centre and the wet market are one
building, joined by a doorway. Every way into another area has a portal (`portal` in `PEOPLE`): stepping inside goes through the doorway, or starts the
conversation at a station or gate. Any new location needs its own bus, taxi or station, and a cat if pets are allowed there.
Traffic keeps left in Singapore and right in Taiwan. The kerb is always on the far side of the road, so vehicles beside it
face right in Singapore and left in Taiwan.

No card opens on arriving somewhere. One person in each place tells the player about it, only if asked (`INTROS` in `game.js`), and the name of the place
says who. The controls are in **Settings**, under **How to play** (`howToPlay`), as pictures that change for a touch screen. While the game loads, a cat walks to its bowl (`openGame` in `gate.js`), in front of everything until the title screen is open. The files start downloading, all at once, with the first letter of the password.

There is no header. The name of the map, the current task and the money are at the top left, over the game, and the map, the
quests, the notebook and the settings are icons at the top right. The quest list (`QUESTS` in `game.js`) shows what is in
progress, available and completed, and a new quest needs an entry there. A finished quest isn't offered again until its giver has no
others left (`GIVES`). Then they have a grey light bulb, and offer it again in grey when the player talks to them (`offerAgain`). Quests that start
afresh on each ride or visit are in grey too once done. Finishing a quest shows “Quest complete” (`cheer`), which fades by itself,
so don't add an ending card. Put a comment on how it went in `OUTCOME`, and phrases to hear again in `LEARNT`. Every map has a name (`line` and `place` in `SCENES`), which also
shows large for a moment on arriving.

Petting a cat opens the save files, and is the only way to save. Games can be loaded and deleted there and from **Load game** on the title screen. Cats live only where pets are allowed
(`CATS` in `game.js`): the flat, its bedroom, the corridor, the void deck, the hawker centre, the wet market, the night market and outside the temple. Every
visit opens on the title screen (`homePage`), with **New game**, **Load game** and **Settings**. A mute button and a volume slider (`soundControl`) are in its corner, in the column of icons during the game, and in
**Settings**. They cover everything you hear: music, speech, signals and the TV. A new game starts by choosing a character (`HEROES`):
the Singaporean boy, or the Taiwanese girl, who can be picked but not played until her story is written (`later`). The background
(`title.js`) shows both places on the title screen, and only the character's own place here. It has its own drawings and its own tune (`title` in
`music.js`). Leave out the Merlion: its use needs permission from the Singapore Tourism Board. `state.hero`, `state.name` and `state.home` keep the choice. Saving over a file, loading
another and deleting one all ask first (`warn`). The files are
in the browser's storage on that device.

**The notebook** (`notebook.js`) is a book that fills the screen: two pages side by side, or one on a narrow screen. It has
the words the player has met, the fun facts they have come across, and lined pages where they write their own notes. A fact (`FACTS`) is
written in when the player comes across it, with a message that fades by itself, and shows as “?” with a place to look until then. Haru
checks each fact before it is published. `say` names the words or lines to hear; lines only for this are in section 39 of `dialogue.txt`.
Facts, notes and the player's name are in the browser's storage, apart from the save files, so neither a new game nor an older file
changes them. **Title screen** (`toTitle`) is in the settings during a game, and is the way to start again.

## Version number

The lock screen and the line under the game show the version, such as 0.11.8 beta. For now, every update to the game raises it by 0.0.1,
however big the update is, in both places in `apps/pasar/index.html`. Check what `main` has first, because another update may have used the next number.

## How it is made

- `apps/pasar/dialogue.txt`: every line, order piece, shop sign and place name. Edit the Hokkien and English here.
- `apps/pasar/story.json`: the words those lines use, with their citation readings and meanings.
- `apps/pasar/game.js`: the market, the conversations and what each reply leads to. The market is a flat map
  where `y` is also depth: things are drawn in order of their base line, and `solid()` marks the ground
  each one blocks. 頭家 must stay to the right of 阿媽 and 安娣 to the left, because the dialogue gives those
  directions.
- `apps/pasar/map.js`: the map (the Map button or M), which opens on the area the player is in and zooms out to the world with **Zoom out** or
  a right click: the areas, their places and the drawings. On the world map you pick the land, which opens its own map at once: Singapore, or the outline of Taipei or
  Tainan (`SHAPES`, simplified from OpenStreetMap, which **Credits** in Settings must keep naming). On the closer maps you pick a scroll. Every map in the game has a dot there: a place can have several under one name (`more`), such as
  the flat and the void deck, or a station and its platforms. The dot for where the player is blinks, with an arrow over it (`mapSpot`). The map knows nothing of journeys: each place has one description, whoever is playing. The sheets are wide (`SIZE`), with the words under them, or beside them on a phone held sideways; on a phone held upright the map slides sideways (`fitMap`).
  Mountains stand on land, clear of the sea. Tainan's places lie in their real directions from each other, from OpenStreetMap, but not to scale. Only the flat, the food centre, the wet market, the clinic, Taoyuan
  Airport, the stations, the two markets, the temple, the opera and 阿公's home can be entered. [The storyline](pasar-storyline.md) says what happens in each place.
- `apps/pasar/changi.js`, `clinic.js`, `airport.js`, `hsr.js`, `night.js` and `temple.js`: the drawings of Changi, the clinic,
  Taoyuan's arrivals hall, the two high-speed rail stations, the night market and the temple. `SCENES` in `game.js` gives each scene its starting point,
  title and money, and `PEOPLE` says who is in it.
- `apps/pasar/shuanglian.js`: Shuanglian MRT station, for the night market and the morning market.
- `apps/pasar/morning.js`: the morning market beside it.
- `apps/pasar/opera.js`: the opera stage in Tainan.
- `apps/pasar/platform.js`: the platforms, one for each train the player can take.
- `apps/pasar/flat.js`: 阿媽's flat and bedroom.
- `apps/pasar/longshan.js` and `ximen.js`: two stations on the Blue Line, and Ximending outside Ximen's Exit 6, with the [rainbow crossing](https://zh.wikipedia.org/wiki/臺北彩虹斑馬線) (six colours, with a letter of TAIPEI on each) drawn from [photographs](https://commons.wikimedia.org/wiki/Category:Ximen_Station). Its adverts are made up.
  A train that calls at Ximen waits for `DWELL` seconds and goes on with whoever is still aboard (`onward` in `RIDES`).
- `apps/pasar/gong.js`: 阿公's home in Taipei.
- `apps/pasar/escalator.js`: the escalators and ticket machines in the stations.
- `apps/pasar/block.js`: her block: the void deck, the corridor and the inside of the lift.
- `apps/pasar/train.js`: the MRT and high-speed rail carriages, one for each trip in `RIDES`. A return trip has a map of its
  own, never the same one again.
- `apps/pasar/plane.js`: the cabin of the plane, which is used for both flights, by day on the way there and in the evening on the way back. The airline is made up.
- `apps/pasar/money.js`: the notes and coins, which the player drags or taps onto the counter to pay (`counter` in
  `game.js`). They are simplified game money, not copies of the real designs.
- `apps/pasar/transport.js`: the bus or taxi at each stop, and the pictures shown during a ride.
- `apps/pasar/notebook.js`: the notebook, its facts and their drawings.
- `apps/pasar/music.js`: an original tune for each scene, written as notes and played by the browser. It drops in a
  conversation and lower still while someone speaks. **Settings** turns it off. A new scene needs a tune in `TUNES`.
  Two instrumental arrangements of 《望春風》 play instead of the tune (`ARRANGEMENTS`): a calm one on the title screen
  (`calm-spring-breeze.mp3`, a soft opening heard once and then a loop of 120 seconds) and a cheery one in the hawker centre, the wet market, the morning market and the
  night market (`cheery-spring-breeze.mp3`, 60 seconds). It goes on without a break from one market to the next. Each file goes
  on past the end of its loop, so the loop has no gap. The scene's own tune plays if the file cannot load.
  Taipei Station and both trains play a real recording instead (`RECORDINGS`): 40-second loops cut from field
  recordings by Wu Tsan-Cheng (吳燦政) on the Internet Archive, under CC BY 3.0. **Credits** in Settings (`credits()`) must keep naming them.
- `tools/build_pasar.py`: checks each word against the dictionary, works out the sandhi inside each tone
  group, and attaches the recordings. It stops if a word, reading or recording is missing.

Readings are stored with Taipei sandhi digits like the rest of the repository. Whatever the reader's site preference,
people in Taiwan (`TAIPEI_SPEAKERS` in the build script) are shown and heard with Taipei sandhi, and everyone else, the
player included, with Singapore sandhi. Signs, labels and the names of places follow where they are: those in Taiwan (`TAIWAN_SIGNS`) have Taipei sandhi.
So people keep their own accent, and written things follow the place. A new sign or place in Taiwan goes in that list.

“Where” is 底落 in the Singapore scenes and 底位 in the Taiwan ones, including the player's own lines there.
“Here” is 這兜 for people in Singapore and for the player everywhere, and 쟈 for people in Taiwan.
In the same way, “there” is 彼兜 in Singapore and 햐 in Taiwan.

The dictionary's `singapore` and `taiwan` categories mark the words that are said in only one of them. The build stops if somebody in Singapore says a Taiwan word
or the other way round, and if the player mixes the two in one line (`misplaced` in the build script).

**Paying.** If the player can't pay, the sale waits (`held` in `game.js`). Talking to the seller again with enough money goes straight to paying. Without enough, the
conversation starts again, so that the player can ask for something cheaper. This is not kept in save files.

## The place

The scene is drawn from photographs of 505 Jurong West taken from 2024 to 2026, and squeezed to fit a game. It is
seen from the service road.

- **Front:** the yellow four-language sign, the cream front with yellow awning strips, the roof vents, the ringed
  columns, the hydrant and the striped kerb.
- **Food centre:** the row of lit stall signs under silver ducts, the grey tiles, the lanterns, and the fixed tables with
  round stools (orange and blue).
- **Wet market:** tiled counters under red lamps, baskets of goods, a wet floor and drain. It is all indoors (`wetHall`).
- **Around it:** the foot of 阿媽's block, 503, with the way in to its void deck, and a big tree on the left, the covered walkway to the bus stops, Block 506, the fruit seller and the steps on the right.

The stall names, stallholders and customers are invented. Do not put real stall names, unit numbers or shop
brands in the game. 阿媽's block is Block 503, which has four storeys (HDB's records), white brick, pink and green balconies and a
grey and cream tower for Lift A. The ground floor of the real one is shops: its void deck is made up. Which stall stands where is not taken from the real floor plan.

Photographs used: [entrance sign and food centre](https://sethlui.com/505-jurong-west-market-food-centre-guide-singapore/),
[orange tables after the 2024 renovation](https://www.theonlinecitizen.com/2024/12/12/complaints-of-cramped-seating-and-poor-planning-arise-after-jurong-west-hawker-centre-renovation),
[wet market aisle, tree, Block 503 and its Lift A](https://visitjurong.com/shop/505-jurong-west-market-food-centre). The block layout
is from [OpenStreetMap](https://www.openstreetmap.org/#map=19/1.34985/103.71855).

## The bus stops and the bus

The road is drawn looking north, from [OpenStreetMap](https://www.openstreetmap.org/#map=19/1.35075/103.71830): the stop for Blk 454 (28409) is on the far side
and the one for Blk 502 (28401) on the near side, with a signal crossing between them and a covered walkway to the market beside Blk 502. Traffic keeps
left, so buses at Blk 454 go east, to Jurong East. The numbers on each pole, and on those at Jurong Polyclinic (28499) and Changi Airport Terminal 1 (95029), are
the services listed there. The local map puts Block 505, Block 503 and the bus stop where they are to each other. The routes are real too, from the same map: the 99 stops at Jurong Polyclinic and comes
back to Blk 502. No bus goes straight from Jurong West to Changi, so the player takes the 502 and changes to the 36 at Promenade, where both stop. The lights change on their own, and sooner
once the button is pressed. Cars wait for anyone still on the road.

The bus in Singapore is a double-decker drawn from [a photograph of the upper deck of one](https://commons.wikimedia.org/wiki/File:SBS3317T_Go-Ahead_Singapore_2_upper_deck_16-05-2024.jpg)
(red seats with black handles, magenta poles with yellow bell boxes, a dark floor) and [a description of its layout](https://landtransportguru.net/volvo-b9tl-wright/) (stairs behind the
driver, two-leaf doors, yellow priority seats). You always look at the side with the doors. The driver and the stairs are on the other side of a real bus, so they are at
the front of the picture with only their tops showing. Do not
name a bus company. Downstairs, from the back: five seats across, four facing them, four back to back with those, three along each side facing the aisle, and four lower ones
before the door, and four more sideways ones between the doors, on the left only (laid out as Haru described, and as close together as in the photo Haru sent). The box over the front wheel and the card readers, two at each door, are from [photographs of a Volvo B9TL](https://landtransportguru.net/volvo-b9tl-wright/). The engine is behind the back row, so this deck is shorter than the upper one. Where seats face each other, the player can put their feet on the seat opposite (`putFeetUp`). The bell is `say-bus-bell.mp3`, from [Myinstants](https://www.myinstants.com/en/instant/singapore-bus-smrt-bell-53417/), and the escalator
clip is from [KHC (Kaisoou 開首)](https://www.youtube.com/watch?v=_TFejXjkHjQ). Haru supplied both. Neither has a confirmed reuse licence.
The cat is [Meow domestic cat](https://commons.wikimedia.org/wiki/File:Meow_domestic_cat.ogg) by Smser, under CC0.

## Signs and hints

The player is meant to explore. Do not add arrows, signs or labels only to steer them: a sign belongs in a scene if the real place has one. The hint in the
corner says what to do, not how. People explain how (`INTROS` and strangers such as `waiting` and `fellow` in `game.js`).
Every sign that is only in English can be tapped to see its Hokkien (section 39 of `dialogue.txt`).

## How people talk

The stall conversations follow how ordering is described at Singapore hawker centres: short turns, no welcome, no
names and no small talk. The stallholder asks what you want, then only what the order left out (black or white,
chilli, eating here or packing, hot or cold), then says the price. Calling them 頭家 or 安娣 and saying thanks are
optional and earn hearts. 食飽’쀄 is kept for 阿媽.

Nobody offers more than three replies at a time. Each wet market seller has one question to ask, a different one on each visit,
and the night market stalls bring up their questions one after another. People who do the same job greet, thank and
turn away the player in words of their own (section 38b of `dialogue.txt`, `own` in `game.js`). Short facts, such as prices, may repeat.

Sources: [ordering at a hawker centre](https://trevallog.com/how-to-order-food-in-hawker-centre-singapore/),
[laws of hawker centres](https://www.huffpost.com/kf-seetoh/laws-of-singapore-hawker-centres_b_1837600.html),
[a hawker centre lesson](https://www.aula54.com/en/english-by-countries/singlish-for-living-and-working-in-singapore-b2-c1/03-ordering-local-food-at-a-hawker-centre-with-confidence),
[black and white carrot cake](https://en.wikipedia.org/wiki/Chai_tow_kway) and
[Singaporean Hokkien](https://en.wikipedia.org/wiki/Singaporean_Hokkien). None is a recording of a real
exchange, so Haru's ear decides.

## The airports

Each airport is split into rooms, and each room has its own job: three at Changi and five at Taoyuan. All of them are squeezed to fit.

- **Changi, Terminal 1** (`changi.js`): the basement bus stop (`changiStop`), the departure hall with check-in (`changi`) and the gates (`changiGates`). Terminal 1 is used
  because it faces Jewel: on [OpenStreetMap](https://www.openstreetmap.org/#map=18/1.36060/103.98975) the waterfall is about 140 m from its public hall, straight across
  the road, and the other terminals are farther away and to one side. No photograph of the waterfall seen from inside the hall was found, so that view is worked out from the
  map. [Kinetic Rain](https://en.wikipedia.org/wiki/Kinetic_Rain) hangs in the real hall, and the Water Lily Garden is past the real gates. The rest is from
  [photographs](https://commons.wikimedia.org/wiki/Category:Singapore_Changi_Airport_Terminal_1).
- **Taoyuan, Terminal 1** (`airport.js`): passport control (`airportEntry`), an escalator down to the luggage hall (`airportBags`), the arrivals hall with the MRT (`airport`), the departure hall with check-in
  (`airportDepart`) and the gate for Singapore (`airportGate`). The snack machine at the gate (`buySnack`) sells a famous snack whose name is partly covered on purpose. It is drawn as strokes, not text, so it has no reading. Scoot flies between the two Terminal 1s. The slatted roof, marble pillars and timber desks are from
  [the architects' photographs](https://www.archdaily.com/771071/regeneration-of-taoyuan-international-airport-terminal-1-norihiko-dan-and-associates) and
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Interior_of_Taiwan_Taoyuan_International_Airport_Terminal_1).

As in real life, only the MRT stops at the airport. The [MRT fare to
Taipei](https://travel.tycg.gov.tw/en/traffic/airportmrt) (NT$160) and the 35-minute journey are real. A game saved before
0.3 with an airport-bought ticket to Tainan gets the money back, and one saved before 0.10 at the passport desk opens in `airportEntry`.

The luggage hall is drawn from [photographs taken there in March 2024](https://commons.wikimedia.org/wiki/Category:Baggage_carousels_in_Taiwan). No photograph of the
passport desks was found, so their layout is the usual one, with the ceiling and floor of the corridor that leads to them.

## On the trains

Each ride is a train of its own, named after where it goes, such as “High-speed rail to Tainan” (`boardTrain` in `game.js`).
It goes straight there: it leaves, runs for a while, slows into the station and opens its doors, and stepping out puts the
player at the destination (`runTrain`). At the doors the player can skip ahead to the station, once they have been shut for three seconds (`SKIP_AFTER`). `state.trip` holds the ride.
Each quest is on one train only (`WANTS`), and can be skipped.

- **Airport to Taipei Station:** if you told the check-in clerk at Changi that you have luggage (`state.luggage`), get your own suitcase up onto the top shelf of the luggage rack. It is heavy, so press the
  button again and again (`liftCase`): it sinks between presses, but less after a while, so that slow pressers can finish too.
- **Taipei Station to Shuanglian:** ask how many stops are left.
- **Taipei to Tainan:** ask the attendant for your seat (5, 8 or 10). The passenger sitting there won't move, so go
  through three more carriages to the conductor, asking the owners of suitcases in the aisle to let you through. Then a
  calm answer gets the seat back, and a fight ends in a fine that the player pays (`talkSeat`, `settle` and `brawl`;
  `trip.dispute` and `trip.car` hold where things stand). The player can start the fight before fetching the conductor
  too. The train doesn't arrive during the quarrel unless the player skips ahead. The NT$300 fine is invented.
- **Tainan to Taipei:** buy a bento and eat it in your seat, and talk to the passenger in seat 7.
- **Taipei Station to the airport:** offer an old lady your seat. She refuses once, to be polite.
- **Shuanglian to Taipei Station:** nothing, as it is a short ride back.

Where there is a clip of the real Hokkien announcement (`CLIPS` in `game.js`, `say-*.mp3`), it is played instead of the
game's own voice. Section 27d of `dialogue.txt` contains the clips with Hokkien text and English captions. A clip whose words are not typed out yet goes in `WORDLESS` in `game.js`, and shows only its English. The words of `clip.escalator` are from [a blog](https://blog.louie.lu/2019/07/24/taipei-mrt-handrail-voice/), checked by Haru. The [Red and Blue Line clips](https://hippoinwindow20.github.io/trtc/) and Airport MRT clips come from
[@ShippoHsuVlog](https://hippoinwindow20.github.io/tymetro/), who asks for a link and an email before public use. The
high-speed rail clips come from [EVERYTHING TAIWAN TRAIN](https://www.youtube.com/watch?v=n-Q35EAFEIo) and carry no
permission. If anyone objects, empty `CLIPS` and delete the files and section 27d.

The six carriages are drawn from photographs and squeezed to fit:

- **High-speed rail** ([photographs](https://commons.wikimedia.org/wiki/Category:Train_seats_in_THSR_700T)): teal patterned
  seats, headrest covers and one window to a row on the way to Tainan, by day. On the way to Taipei, in the evening, the newer blue seats, a
  luggage rack and the doors at the other end.
- **Airport MRT** ([express](https://commons.wikimedia.org/wiki/Category:Taoyuan_Metro_2000_series),
  [commuter](https://commons.wikimedia.org/wiki/Category:Taoyuan_Metro_1000_series)): the express to Taipei, with purple pairs of
  seats, a luggage rack and flight screens, and the commuter train to the airport, with lilac benches and ringed poles.
- **Red Line** ([photographs](https://commons.wikimedia.org/wiki/File:C371-longitudinal.JPG)): cream walls, aqua seats, navy
  priority seats and a tunnel outside. Long benches to Shuanglian, and seats that face each other on the way back.

The visible doors are on the left for trains moving right (both Red Line rides and HSR Tainan).
Both Airport MRT rides and HSR Taipei use right-side doors in the game. Each metro plays its own closing-door announcement. The Red and Blue Lines share the Hokkien part of a longer Taipei Metro recording
(`close.mp3`), which also has Mandarin, English and Hakka.
The Blue Line uses the same Ximen transfer call in both directions. Longshan Temple has a name-only call.
At Taipei Main the Blue Line announces the Tamsui-Xinyi Line and the Red Line announces the Bannan Line.
The Red Line omits the door-side call and passes Zhongshan halfway through the ride, so the passenger's answer changes from two stops to one.

The Airport MRT transfer call and the HSR luggage and gap reminder start during the approach. Skipping ahead before
they start keeps the station and door calls. Both HSR arrivals use the same reminder cut from the Tainan announcement.
The airport warning and HSR bells are original game signals in `music.js`.
The Airport MRT ambience is a filtered mix of the Taipei Metro recording.

The passengers, the NT$100 bento and the trolley are invented, and the trains skip the stops in between. All the lines
are drafts from 0.4 for Haru to check (sections 27b and 27c of `dialogue.txt`).

## The flat

阿媽's home is an older HDB flat upstairs from the hawker centre (`flat.js`), drawn after homes in Channel 8 dramas: the family
photographs on a beige wall in [118](https://contentdistribution.mediacorp.sg/products/118), the wooden dining table, rattan
chairs and gold curtains of [a family dinner](https://goodyfeed.com/10-best-channel-8-dramas-every-singaporean-re-watch/), and
the olive cabinets, white tiles and shelf of bottles in [吃饱没? Eat Already?](https://www.mewatch.sg/episode/Eat-Already-E3-58447).
Nothing is copied from them. The metal gate, window grilles, altar and teak sofa are from photographs of older flats. The TV
plays the official 30-second trailer of 《吃饱没?》 from [govsg](https://www.youtube.com/watch?v=Zs3MizmQD6M) in YouTube's own player (`DRAMA` in
`game.js`), right on the screen of the set. YouTube asks for a player of at least 200 × 200 pixels, and in a small window it is already a little lower, so don't
make the TV smaller. Don't copy the footage into the repository. YouTube is only contacted once the TV is on,
and if a clip can't be played the TV is spoiled: static, and a note. Ā-kông's TV works the same way, with a teaser of [《俗女養成記2》](https://www.youtube.com/watch?v=YVKueH2i5eg) from
公視台語台, Taiwan's Hokkien channel (`TAIWAN_DRAMA`). Each set has its own `SCREEN`. His is a modern flat screen, because an old set big enough for YouTube's player looked ridiculous.

阿媽 is there, except while she keeps a table in the hawker centre (`dining`) and when she comes along to the clinic. 轉厝 (`me.goHome`) means going to her flat, and nothing else.
Anywhere else, the player names the place: 去小販中心, 去新加坡.

The wet market is all indoors (`wetHall`), so its nearest bus stop is by the hawker centre. Singapore's bus stops have a
shelter and a pole with the real bus numbers (`shelter` and `pole` in `transport.js`). The one under Changi Airport has only a bench.

## 阿公's home

An old friend of the family lives in Taipei with his granddaughter, who is the girl on the character screen. `gong.js` is a flat in a walk-up block that hasn't changed since the
1980s. Haru asked for the look of the game [Devotion](https://en.wikipedia.org/wiki/Devotion_(video_game)) (還願), which is set in one: a red iron door, terrazzo, an old
radio, [certificates and photographs on the wall](https://uptogo.com.tw/%E7%A4%BE%E6%9C%83/%E9%82%84%E9%A1%98%E6%98%AF%E7%9C%9F%E5%AF%A6%E4%BA%8B%E4%BB%B6%E5%97%8E%EF%BC%9F/), and a rice cooker in
[the guava green of the fridge](https://tw.news.yahoo.com/%E5%A4%A7%E5%90%8C%E9%9B%BB%E9%8D%8B-%E7%AC%AC-%E9%A1%86%E6%98%AF%E7%B6%A0%E8%89%B2-%E8%AA%A4%E6%9C%83%E5%A4%A7%E4%BA%86-052059024.html).
Only the period is shared. Don't copy that game's rooms, characters, story or altar, and keep this home warm and funny.

He lives in Wanhua, the oldest part of Taipei and one of its most Hokkien-speaking districts, which also has [the largest share of old homes](https://www.ctee.com.tw/news/20220805700587-430601). Longshan Temple Station (龍山寺站,
`longshan.js`) is two stops away on the Blue Line, drawn from [photographs](https://commons.wikimedia.org/wiki/Category:Longshan_Temple_Station): the slatted wooden ceiling, granite columns, lattice screens and golden tiger. He is a short walk from Exit 2. 阿公 takes 真好食 and 꽈 真飽 as a yes to more cake. Only 後擺 閣來食 ends the meal (`talkGong`). It is offered with
the third one, and his granddaughter gives the same advice. His things have stories too (`THINGS`).

## The stations

Taipei Station and Tainan HSR Station (`hsr.js`) are laid out like the real ones. In Taipei everything is underground: from west to east, the
Airport MRT (B3), the high-speed rail under the hall (B2) and the Red Line under Gongyuan Road (B4). Tainan's station is on a viaduct, with its
platforms on the third floor, so the player goes up to them. It is drawn from photographs: a wide ribbed roof, a glass front and branching columns.
Sources: [Taipei](https://zh.wikipedia.org/zh-tw/%E8%87%BA%E5%8C%97%E8%BB%8A%E7%AB%99), [its Airport MRT station](https://zh.wikipedia.org/zh-tw/%E8%87%BA%E5%8C%97%E8%BB%8A%E7%AB%99_(%E6%A1%83%E5%9C%92%E6%8D%B7%E9%81%8B)) and
[Tainan](https://zh.wikipedia.org/zh-tw/%E9%AB%98%E9%90%B5%E5%8F%B0%E5%8D%97%E7%AB%99) on Wikipedia, and [OpenStreetMap](https://www.openstreetmap.org/#map=18/25.0478/121.5170).

The escalators (`escalator.js`) are seen from the side. They have a plate with faint arrows in place of a portal. Stepping onto it carries the player along (`carry` in `game.js`). Meanwhile you hear
the announcement, a recording from the metro (`clip.escalator`). It is longer than the ride (`RIDE`), so it goes on in the next room. It plays only every other time,
and the rides without it are twice as fast. The high-speed rail stations play it too, because no recording of theirs was found.

Both are squeezed to fit. Taipei Station is the only
place in Taiwan where the player changes trains. In real life most people go from the airport to Tainan through Taoyuan's
high-speed rail station, which was taken out in 0.5 to keep the route simple. The NT$1,350 fare has not been confirmed, and
the lines in section 27e are drafts from 0.5. `ROADS` in `game.js` lists what each place connects to, for the directions on the map.

### The platforms

Every train leaves from a platform (`PLACES` in `platform.js`) at the end of an escalator. The train pulls in, opens its doors and
waits, and walking through them is all it takes to get on: nobody asks where the player is going. Getting off is on the
platform too, where that train leaves and the next one comes (`runPlatform` in `game.js`). Trains that need a ticket (`NEEDS`)
are checked at the top of the escalator and again at the doors.

At Taipei Station each line has its own way in: purple, up to the Airport MRT; red, down to the Red Line; and orange, down to
the high-speed rail.

They are drawn from photographs: the half-height gates with a red strip and the grey walls of
[Shuanglian](https://commons.wikimedia.org/wiki/Category:Shuanglian_Station), the full-height glass doors of the
[Airport MRT](https://commons.wikimedia.org/wiki/Category:Taoyuan_Metro_1000_series), the black-framed gates at Taipei's
high-speed platform, and Tainan's open-air one with its ribbed fence.

## Signs

Every sign shows the reading above the Hanri, with clear space round the edge. The yellow sign in front of Block 505 is the exception: it keeps the real sign's Mandarin, and its card gives the Hokkien. Draw the Hanri with `ruby`, or with `characters` for a sign
with a panel for each, so that both come from `dialogue.txt`. A test stops Hanri being typed straight into a drawing.

## The night market

It is Ningxia Night Market (寧夏夜市), drawn from [photographs taken from 2015 to
2026](https://commons.wikimedia.org/wiki/Category:Ningxia_Road_Night_Market) and squeezed to fit: the red neon name between
the trees, the pillar with a lit yellow panel for each character, steel carts with numbered plates under blue tarpaulins,
brick paving, folding tables with red plastic stools, pinball machines, and old apartment blocks with lit signs.

Its MRT station is Shuanglian (雙連站, `shuanglian.js`), a short walk away and on the Red Line from Taipei Station. The
concourse is drawn from [photographs](https://commons.wikimedia.org/wiki/Category:Shuanglian_Station) too. The player asks
the staff which exit to take. The lines in section 27f and the reading of 雙連 are drafts for Haru to check.

The four dishes are sold there: 豆花, 蚵仔煎, 鹹酥雞 (on [a list of its stalls](https://lordcat.net/archives/124)) and the fried
taro balls with salted egg yolk that people queue for. The stalls and stallholders are invented, so keep real stall names out.
豆花, 蚵仔煎 and 鹹酥雞 share one conversation (`talkStall`), in which the player can ask up to four questions, one after another,
before ordering or turning it down. The taro ball stall has its own (`talkTaro`): the player asks for 菜頭粿, which nobody there was found to sell,
and explains what it's like at home. The reading of 寧夏 is a guess for Haru to check.

## The temple

It is drawn from photographs of the [Grand Mazu Temple](https://commons.wikimedia.org/wiki/Category:Tainan_Grand_Matsu_Temple) (祀典大天后宮) in Tainan and squeezed to fit. Its doors have
[rows of studs instead of painted door gods](https://www.taiwan.net.tw/m1.aspx?sNo=0001016&id=R16). The people are invented. The stone lions
(`lion` in `temple.js`) are drawn from [its own pair](https://commons.wikimedia.org/wiki/File:CC-Candyji-大天后宮石刻1_3.0.jpg), which wear a red rosette, and
from [other pairs in Taiwan](https://commons.wikimedia.org/wiki/Category:Stone_lions_in_Taiwan): the female on the left with a cub, the male on the right with a ball. Only the rosette is in colour. The loose ball in the mouth rolls when a cursor or finger touches it (`rollBall` in `game.js`). Its doors go one way (`templeDoors`): in by the right-hand one and out by the left. Going in on the right and out on the left, and keeping the middle door for the gods,
is [usual in Taiwan](https://taiwanese-gods.pages.dev/en/culture/rituals/temple-etiquette). The order of worship (one
stick of incense, say where you are from, ask for safety, bow three times) is simplified and needs Haru's check, because
customs differ between temples. `TASKS` in `game.js` lists what to set out and where each thing goes.

**The missing key** (`talkKeeper` and `talkLion`; section 23b of `dialogue.txt`). The temple keeper can't open the donation box: the children
have been up to their tricks again. He trusts the player to look for the key. It is behind the loose ball in the female lion's mouth, so it
can also be glimpsed by rolling the ball with the cursor. The lions are stone: only a narrator speaks, in English (`tell`), with a close-up
of the mouth. The male has a sweet wrapper behind his. The Ministry of
Education's [dictionary](https://sutian.moe.edu.tw/) has 廟公 (biō-kong) for the keeper's job, which Mandarin calls 廟祝; the game only says “Temple keeper”.

## The morning market

It is Shuanglian morning market (雙連早市), on the lane beside Exit 2 of Shuanglian Station ([map](https://www.openstreetmap.org/#map=19/25.0588/121.5208)),
so Exit 2 leads here and Exit 1 to the night market. `morning.js` is drawn from [photographs of it](https://commons.wikimedia.org/wiki/Category:Shuanglian_Market_(Zhongshan_District)):
the mint-green houses, the red-tiled canopy with lanterns, the awnings, the red lamps over the meat, the cart of custard apples at NT$20 each, and the pink
striped bags. The benches and trees are the park on the other side. The stallholders are invented. Don't write the real stalls' names.

The Wenchang Temple (文昌宮), for the god of exams, really is in the market. Students bring it [spring onions and white radish](https://supertaste.tvbs.com.tw/food/358670),
because the names sound like clever and good luck. That is the quest (`LUCKY`). The spring onions are free with the radish. The farmer sells 蕹菜, which the
student turns down: its stems are hollow, and as an offering it is [for wandering ghosts](https://supertaste.tvbs.com.tw/hot/350614). Its drawing is made up, because
no photograph of it could be found to use.

## The opera

It is on Hai'an Road (海安路一段) where it meets Dayong Street (大勇街), beside the temple 天池壇 ([map](https://www.openstreetmap.org/#map=19/22.9900/120.1950)). `opera.js` is drawn from photographs of a
[stage there](https://commons.wikimedia.org/wiki/File:2024府城迎媽祖-148.jpg) and [its backdrop](https://commons.wikimedia.org/wiki/File:2024府城迎媽祖-147.jpg) in 2024, for the Mazu festival of the temple in the game. It was daytime then, and it is dusk here. The
temple itself is made up. The troupe is invented: don't use a real one's name.

The play is [陳三五娘](https://en.wikipedia.org/wiki/Tale_of_the_Lychee_Mirror), the best known love story in Hokkien opera. `ACTS` in `game.js` has the three scenes: the lychees, the
broken mirror and the rich man. A narrator says what you see and which words you catch, and the old lady asks about it. A wrong answer
only makes her explain. `showAct` changes the stage, and the camera stays on it (`SEE`) until the play is over.

## Words Haru has chosen

In Singapore, at the airports and in Taipei, people say 感謝 for thanks. 多謝 is only used at the Tainan temple. The drinks
stall auntie is 安娣, “what” is 什物 and “this” is 제ˋ. “Want” is 愛 in Singapore and 欲 in
Taiwan, so “do you want … or not?” is 愛 … ’매? in Singapore and 欲 … ’매? in Taiwan. Other yes-or-no questions often end in ’뽀ˊ, which is more
Singaporean. 噉 … ? is markedly Taiwanese, and only people in Taiwan say it. People in Singapore say 𣍐 before how
something is or feels (𣍐枵, 𣍐疼, 𣍐傷鹹, 𣍐要緊), but 無好食 and 無發燒. Singapore shop signs spell 大 Toa, 發 Hoat
and 古早 Kor Cha.

芹菜 (celery) is in the dictionary but not in the game: 쿤채, and 킨채 in southern Taiwan.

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
it, from `PEOPLE` in `game.js`. A title says what the person does, not where they are. A bubble above someone shows whose turn it is, from `questMark()`: a light bulb for a new
quest, three dots for a step of one in progress, and `!` where it can be completed. All are grey if the quest has been done before. It leaves out anything the player is meant to work out by listening.

**Seats.** A scene marks each empty seat with `sit()`, and the player can sit there with the button, Enter or a click, and get
up by moving. A backpack stays on. People already sitting are drawn with `sitter()` or `seated()`. A new seat needs a `sit()` unless someone is on it.

**The things in 阿媽's flat** (`THINGS` in `game.js`) each open a card with a short story. Together they tell the story of her and her late husband, 阿公.

**The wardrobe** in the bedroom (`openWardrobe`) also changes the player's shirt, trousers, backpack and hat (`CLOTHES`). `state.wear` keeps the choice, and
`dress()` puts it on every drawing of the player.

**An admin character** is made by ticking **Admin character** under **New game** and giving the password, which is held as a SHA-256 digest (`ADMIN`) and is only a
courtesy lock. The character wears a duck hat that can't be taken off, and the wardrobe doesn't offer it to anyone else. It opens everything that asks for a ticket, a
boarding pass or a passport (`admin()`), and can teleport to any built place from the map (`teleport`). It doesn't skip the story: while 阿媽 is waiting for something,
the same ways stay closed.

**The lift and the neighbours** (the 阿媽's block section of `game.js`). `lift` holds the floor, the doors and the ride, which `runLift` moves
along. When 阿媽 is on her way home from the clinic (`home`), it breaks down halfway up, once per visit to the clinic. In the
minigame (`fightFear`) her fears (`FEARS`) fly at her in four waves (`WORRIES`), and the player shoots them down with a torch. She says
what worries her before each wave, and the player answers it after. Each failed try makes the next one slower, so everyone can finish. Neighbours call out in silent bubbles
when the player comes near (`HAILS`), once each time the corridor is entered, without stopping the player.

**The clinic** (`clinic.js`, and the clinic section of `game.js`) is Jurong Polyclinic, at 190 Jurong East Avenue 1. It has three storeys
([OpenStreetMap](https://www.openstreetmap.org/#map=19/1.3497/103.7306)), but its rooms are not described anywhere public, so the layout is made up. The chairs face the counters. It follows lunch: talk to 阿媽 again, wherever she is.
After lunch you return your tray (`returnTray`). She stays at her table (`amaAt`), and the clinic starts there. She is in a hurry, because she wants to cook, so the shopping starts
as soon as she has her medicine (`goToMarket`). Then you take her home, cook the soup with her (`cookSoup`) and eat it together (`eatWithAma`), blowing on each spoonful first. The lift is needed once down and once up. She gives money for lunch and groceries only.
The player pays at the clinic from their own, and there are cash machines in the clinic and at the hawker centre. In Taiwan the post office has them, in green, at Taoyuan Airport and at Taipei, Shuanglian and Tainan stations.
They are drawn without a photograph, and the rate, NT$25 to S$1, is made up. The bus also goes there without her at any time, when there is nobody for the doctor to see. `state.clinic.stage`
holds the step the visit has reached, and she walks behind the player until they are back in her flat.
