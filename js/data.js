// Phonetic spellings so text-to-speech says the SOUND, not the letter name.
const LETTER_SOUNDS = {
  a: "ah", b: "buh", c: "kuh", d: "duh", e: "eh", f: "fuh", g: "ghuh", h: "huh",
  i: "ihh", j: "juh", k: "kuh", l: "luh", m: "muh", n: "nuh", o: "aw", p: "puh",
  q: "kwuh", r: "ruh", s: "suh", t: "tuh", u: "uh", v: "vuh", w: "wuh",
  x: "iks", y: "yuh", z: "zuh"
};

const SIGHT_WORDS = [
  { title: "Little words (a, an, the)", words: ["a", "an", "the"] },
  { title: "Pointing words", words: ["this", "that", "these", "those"] },
  { title: "Me and you", words: ["I", "me", "my", "you", "your", "he", "she", "it", "we", "they", "us"] },
  { title: "Helper words", words: ["am", "is", "are", "was", "be", "do", "can", "will", "have", "has"] },
  { title: "Joining words", words: ["and", "but", "or", "so", "if", "to", "in", "on", "at", "of", "for", "with"] },
  { title: "Question words", words: ["who", "what", "where", "when", "why", "how"] },
  { title: "Common words", words: ["go", "see", "look", "like", "come", "up", "down", "not", "no", "yes", "said", "big", "little"] }
];

const THREE_LETTER = [
  { title: "-an", words: ["can", "man", "pan", "fan", "ran", "van", "tan"] },
  { title: "-at", words: ["cat", "bat", "hat", "mat", "rat", "sat", "pat", "flat"] },
  { title: "-in", words: ["sin", "bin", "tin", "pin", "fin", "win", "din"] },
  { title: "-ig", words: ["big", "dig", "fig", "pig", "wig", "jig"] },
  { title: "-op", words: ["top", "hop", "mop", "pop", "cop"] },
  { title: "-ug", words: ["bug", "hug", "mug", "rug", "jug", "dug"] },
  { title: "-en", words: ["hen", "pen", "ten", "men", "den"] },
  { title: "-ot", words: ["hot", "pot", "dot", "cot", "got", "lot"] },
  { title: "-ad", words: ["bad", "dad", "mad", "sad", "had", "pad"] },
  { title: "-it", words: ["sit", "bit", "fit", "hit", "kit", "pit"] },
  { title: "-un", words: ["sun", "bun", "fun", "run", "gun", "nun"] },
  { title: "-et", words: ["pet", "net", "wet", "get", "jet", "set"] }
];

const FOUR_LETTER = [
  { title: "-all", words: ["ball", "call", "fall", "wall", "tall", "hall"] },
  { title: "-ack", words: ["back", "pack", "sack", "tack", "rack", "jack"] },
  { title: "-ock", words: ["sock", "rock", "lock", "dock", "clock"].filter(w => w.length === 4) },
  { title: "-ing", words: ["ring", "sing", "king", "wing", "bing"].filter(w => w !== "bing") },
  { title: "-ump", words: ["jump", "bump", "pump", "dump", "hump", "lump"] },
  { title: "-est", words: ["nest", "best", "rest", "test", "vest", "pest"] },
  { title: "-and", words: ["hand", "band", "sand", "land"] },
  { title: "-ink", words: ["sink", "pink", "link", "wink", "mink"] },
  { title: "-ill", words: ["hill", "fill", "mill", "will", "bill", "pill"] },
  { title: "-ell", words: ["bell", "tell", "sell", "well", "yell"] },
  { title: "Fun 4-letter words", words: ["frog", "jump", "milk", "fish", "duck", "bird", "tree", "moon", "star", "book"] }
];

// ---------- How each word is sounded out (phonics groups) ----------
// Words not listed here are sounded out one letter at a time (cat -> c a t).
// Each item is "letters" or "letters:sound".
//   "th"   -> one tile "th", plays sounds/th.mp3
//   "s:z"  -> tile "s", plays the z sound
//   "e:"   -> tile "e", silent (shown faded)
// Sound keys beyond a-z: th sh ee oa ie ay oo uu(short oo, book) or ar air ow er uh all ing ink
const WORD_SOUNDS = {
  // little words
  a: ["a:uh"], the: ["th", "e:uh"],
  // pointing words
  this: ["th", "i", "s"], that: ["th", "a", "t"],
  these: ["th", "e:ee", "s:z", "e:"], those: ["th", "o:oa", "s:z", "e:"],
  // me and you
  i: ["I:ie"], me: ["m", "e:ee"], my: ["m", "y:ie"], you: ["y", "ou:oo"], your: ["y", "our:or"],
  he: ["h", "e:ee"], she: ["sh", "e:ee"], we: ["w", "e:ee"], they: ["th", "ey:ay"],
  // helper words
  is: ["i", "s:z"], are: ["are:ar"], was: ["w", "a:o", "s:z"], be: ["b", "e:ee"],
  do: ["d", "o:oo"], will: ["w", "i", "ll:l"], have: ["h", "a", "v", "e:"], has: ["h", "a", "s:z"],
  // joining words
  or: ["or"], so: ["s", "o:oa"], to: ["t", "o:oo"], of: ["o:u", "f:v"], for: ["f", "or"],
  with: ["w", "i", "th"],
  // question words
  who: ["wh:h", "o:oo"], what: ["wh:w", "a:o", "t"], where: ["wh:w", "ere:air"],
  when: ["wh:w", "e", "n"], why: ["wh:w", "y:ie"], how: ["h", "ow"],
  // common words
  go: ["g", "o:oa"], see: ["s", "ee"], look: ["l", "oo:uu", "k"], like: ["l", "i:ie", "k", "e:"],
  come: ["c", "o:u", "m", "e:"], down: ["d", "ow", "n"], no: ["n", "o:oa"],
  said: ["s", "ai:e", "d"], little: ["l", "i", "tt:t", "le:l"],
  // -all
  ball: ["b", "all"], call: ["c", "all"], fall: ["f", "all"], wall: ["w", "all"], tall: ["t", "all"], hall: ["h", "all"],
  // -ack / -ock
  back: ["b", "a", "ck:k"], pack: ["p", "a", "ck:k"], sack: ["s", "a", "ck:k"], tack: ["t", "a", "ck:k"],
  rack: ["r", "a", "ck:k"], jack: ["j", "a", "ck:k"],
  sock: ["s", "o", "ck:k"], rock: ["r", "o", "ck:k"], lock: ["l", "o", "ck:k"], dock: ["d", "o", "ck:k"],
  // -ing / -ink
  ring: ["r", "ing"], sing: ["s", "ing"], king: ["k", "ing"], wing: ["w", "ing"],
  sink: ["s", "ink"], pink: ["p", "ink"], link: ["l", "ink"], wink: ["w", "ink"], mink: ["m", "ink"],
  // -ill / -ell
  hill: ["h", "i", "ll:l"], fill: ["f", "i", "ll:l"], mill: ["m", "i", "ll:l"], bill: ["b", "i", "ll:l"], pill: ["p", "i", "ll:l"],
  bell: ["b", "e", "ll:l"], tell: ["t", "e", "ll:l"], sell: ["s", "e", "ll:l"], well: ["w", "e", "ll:l"], yell: ["y", "e", "ll:l"],
  // fun words
  fish: ["f", "i", "sh"], duck: ["d", "u", "ck:k"], bird: ["b", "ir:er", "d"], tree: ["t", "r", "ee"],
  moon: ["m", "oo", "n"], star: ["s", "t", "ar"], book: ["b", "oo:uu", "k"]
};

// Turns a word into tiles: [{ text, sound }] (sound "" = silent).
function soundsOf(word) {
  const list = WORD_SOUNDS[word.toLowerCase()];
  if (!list) return [...word].map(ch => ({ text: ch, sound: ch.toLowerCase() }));
  return list.map(item => {
    const i = item.indexOf(":");
    return i < 0 ? { text: item, sound: item.toLowerCase() }
                 : { text: item.slice(0, i), sound: item.slice(i + 1).toLowerCase() };
  });
}

// Every sound file the app uses (for preloading and offline cache).
const ALL_SOUND_KEYS = (() => {
  const keys = new Set("abcdefghijklmnopqrstuvwxyz".split(""));
  Object.values(WORD_SOUNDS).flat().forEach(item => {
    const i = item.indexOf(":");
    const k = (i < 0 ? item : item.slice(i + 1)).toLowerCase();
    if (k) keys.add(k);
  });
  return [...keys];
})();

// ---------- Big words (6 and 7 letters) ----------
const BIG_WORDS = [
  { title: "6 letter words", words: ["rabbit", "basket", "jacket", "pocket", "rocket", "ticket", "kitten", "muffin",
    "puppet", "napkin", "magnet", "helmet", "picnic", "sunset", "zigzag", "laptop", "garden", "sister", "dinner", "summer"] },
  { title: "7 letter words", words: ["dentist", "pumpkin", "trumpet", "blanket", "sandbox", "catfish", "hilltop",
    "fishing", "jumping", "helping", "kicking", "sitting", "running", "singing", "sticker"] }
];

Object.assign(WORD_SOUNDS, {
  rabbit: ["r", "a", "bb:b", "i", "t"], jacket: ["j", "a", "ck:k", "e", "t"], pocket: ["p", "o", "ck:k", "e", "t"],
  rocket: ["r", "o", "ck:k", "e", "t"], ticket: ["t", "i", "ck:k", "e", "t"], kitten: ["k", "i", "tt:t", "e", "n"],
  muffin: ["m", "u", "ff:f", "i", "n"], puppet: ["p", "u", "pp:p", "e", "t"], garden: ["g", "ar", "d", "e", "n"],
  sister: ["s", "i", "s", "t", "er"], dinner: ["d", "i", "nn:n", "er"], summer: ["s", "u", "mm:m", "er"],
  catfish: ["c", "a", "t", "f", "i", "sh"], hilltop: ["h", "i", "ll:l", "t", "o", "p"],
  fishing: ["f", "i", "sh", "ing"], jumping: ["j", "u", "m", "p", "ing"], helping: ["h", "e", "l", "p", "ing"],
  kicking: ["k", "i", "ck:k", "ing"], sitting: ["s", "i", "tt:t", "ing"], running: ["r", "u", "nn:n", "ing"],
  singing: ["s", "ing", "ing"], sticker: ["s", "t", "i", "ck:k", "er"]
});

// ---------- Short sentences with a picture ----------
const SENTENCES = [
  { title: "Easy sentences", items: [
    { pic: "🐱", text: "The cat is on the mat." },
    { pic: "🐶", text: "I see a big dog." },
    { pic: "☀️", text: "The sun is hot." },
    { pic: "🐷", text: "The pig is in the mud." },
    { pic: "🌙", text: "Look at the moon." },
    { pic: "🐸", text: "The frog can jump." },
    { pic: "⚽", text: "This is my ball." },
    { pic: "🔔", text: "The bell can ring." },
    { pic: "⭐", text: "I can see a star." },
    { pic: "🧦", text: "Where is my sock?" }
  ]},
  { title: "Longer sentences", items: [
    { pic: "🐞", text: "A red bug is on the rug." },
    { pic: "🐦", text: "The bird is in the tree." },
    { pic: "📖", text: "I like to look at my book." },
    { pic: "🦆", text: "The duck is wet and sad." },
    { pic: "🐔", text: "The hen sat on ten eggs." },
    { pic: "🐰", text: "The rabbit is in the basket." },
    { pic: "🧁", text: "The kitten has a muffin." },
    { pic: "🚀", text: "The rocket can go up and up." },
    { pic: "🎃", text: "We have a big pumpkin." },
    { pic: "🐟", text: "Dad and I go fishing." }
  ]}
];

// Words in a sentence, without punctuation.
const sentenceWords = text => text.split(/\s+/).map(w => w.replace(/[^A-Za-z'-]/g, "")).filter(Boolean);

// ---------- Topic sentences ----------
const topic = (title, list) => ({ title, items: list.map(([pic, text]) => ({ pic, text })) });

SENTENCES.push(
  topic("🌸 Flowers", [
    ["🌹", "The rose is red."], ["🌻", "The sunflower is tall and yellow."], ["🌷", "I can see a pink tulip."],
    ["🐝", "A bee sits on the flower."], ["💐", "Mom has a bunch of flowers."], ["🌸", "The flowers smell nice."],
    ["🪷", "The lotus is in the pond."], ["🌺", "This flower is big and red."], ["☀️", "Flowers need water and sun."],
    ["🌱", "A small seed grows into a plant."]
  ]),
  topic("🍳 Kitchen", [
    ["🍳", "Mom cooks eggs in a pan."], ["🥛", "I drink a glass of milk."], ["🍞", "The bread is on the plate."],
    ["🔪", "Do not touch the knife."], ["🫖", "The tea is hot."], ["🥄", "I eat rice with a spoon."],
    ["🧊", "The fridge keeps food cold."], ["🍎", "Wash the apple before you eat."], ["🍽️", "We eat dinner at the table."],
    ["🧽", "I help wash the cups."]
  ]),
  topic("🌳 Garden", [
    ["🌳", "The tree has green leaves."], ["🦋", "I see a pretty butterfly."], ["🐛", "A small bug is on the leaf."],
    ["💧", "Dad waters the plants."], ["🍅", "We grow red tomatoes."], ["🐌", "The snail is very slow."],
    ["🪴", "I put the plant in a pot."], ["🐦", "A bird sings in the garden."], ["🍂", "The leaves fall on the grass."],
    ["🪱", "A worm lives in the soil."]
  ]),
  topic("🤝 Friends", [
    ["🤝", "Sam is my best friend."], ["⚽", "We play ball in the park."], ["🎈", "My friend has a red balloon."],
    ["🍪", "I share my cookie with Tom."], ["🤗", "Friends help each other."], ["🎂", "Today is my friend's birthday."],
    ["🚲", "We ride bikes together."], ["😊", "My friend makes me smile."], ["🧩", "We do a puzzle together."],
    ["🎨", "We paint a big picture."]
  ]),
  topic("🏫 Classroom", [
    ["👩‍🏫", "The teacher is kind."], ["📚", "I read my book in class."], ["✏️", "I write with a pencil."],
    ["🎒", "My bag is on the desk."], ["🖍️", "I color with a red crayon."], ["📏", "Use a ruler to draw a line."],
    ["🙋", "I put up my hand."], ["🔔", "The school bell rings."], ["🪑", "Please sit on your chair."],
    ["🧹", "We keep our class clean."]
  ]),
  topic("🏢 Office", [
    ["🏢", "Dad goes to the office."], ["💼", "Mom has a black bag."], ["📞", "The phone is ringing."],
    ["🖊️", "Sign the paper with a pen."], ["📅", "Today is a busy day."], ["☕", "Dad drinks coffee at work."],
    ["📁", "Put the papers in the file."], ["🖨️", "The printer prints a page."], ["👔", "He wears a shirt and tie."],
    ["🕘", "Work starts at nine."]
  ]),
  topic("💻 Computer", [
    ["💻", "This is a computer."], ["🖱️", "I click the mouse."], ["⌨️", "I type on the keyboard."],
    ["🖥️", "The screen is bright."], ["🎮", "I play a game on the computer."], ["🔌", "Plug in the computer."],
    ["📧", "Mom sends an email."], ["🌐", "We can learn on the internet."], ["🔋", "The laptop needs power."],
    ["🖨️", "Please print my picture."]
  ]),
  topic("📚 School subjects", [
    ["📖", "In English we read stories."], ["➕", "In maths we add numbers."], ["🔬", "In science we learn about plants."],
    ["🗺️", "In geography we look at maps."], ["🎵", "In music we sing songs."], ["🎨", "In art we draw and paint."],
    ["🏃", "In sports we run and jump."], ["💻", "In computer class we type."], ["🏛️", "In history we learn about the past."],
    ["🌍", "We learn about the earth."]
  ]),
  topic("🔢 Maths", [
    ["1️⃣", "One and one is two."], ["2️⃣", "Two and two is four."], ["🍎", "I have three apples."],
    ["✋", "I have five fingers on one hand."], ["🔟", "Ten is more than five."], ["➖", "Five take away two is three."],
    ["🔺", "A triangle has three sides."], ["🟥", "A square has four sides."], ["⚪", "A circle is round."],
    ["🕒", "A clock has twelve numbers."]
  ]),
  topic("🌍 General knowledge", [
    ["☀️", "The sun gives us light."], ["🌍", "We live on the earth."], ["🌙", "The moon shines at night."],
    ["🦁", "The lion is the king of the jungle."], ["🌈", "A rainbow has seven colors."], ["🇮🇳", "India is my country."],
    ["🐄", "A cow gives us milk."], ["🍯", "Bees make honey."], ["💧", "We need water to live."],
    ["📅", "A week has seven days."], ["🗓️", "A year has twelve months."], ["🐘", "The elephant is a big animal."]
  ]),
  topic("☀️ Seasons and weather", [
    ["☀️", "It is hot in summer."], ["❄️", "It is cold in winter."], ["🌧️", "It rains in the monsoon."],
    ["🌸", "Flowers bloom in spring."], ["🍂", "Leaves fall in autumn."], ["☂️", "Take an umbrella in the rain."],
    ["🧣", "I wear a scarf in winter."], ["🍦", "I eat ice cream in summer."], ["⛄", "We make a snowman."],
    ["🌬️", "The wind is cool today."]
  ]),
  topic("👨‍👩‍👧 Family", [
    ["👩", "This is my mom."], ["👨", "This is my dad."], ["👵", "My grandma tells me stories."],
    ["👴", "My grandpa reads the paper."], ["👶", "My baby brother is small."], ["👧", "My sister likes to sing."],
    ["🏠", "We live in a big house."], ["❤️", "I love my family."], ["🍲", "We eat lunch together."],
    ["🛏️", "I go to bed at night."]
  ]),
  topic("🧍 My body", [
    ["👀", "I see with my eyes."], ["👂", "I hear with my ears."], ["👃", "I smell with my nose."],
    ["👄", "I eat with my mouth."], ["✋", "I have two hands."], ["🦶", "I walk with my feet."],
    ["🦷", "I brush my teeth."], ["🧼", "I wash my hands with soap."], ["💪", "I am strong."],
    ["😴", "I need to sleep."]
  ]),
  topic("🍎 Food", [
    ["🍎", "An apple is red."], ["🍌", "A banana is yellow."], ["🥕", "Carrots are good for me."],
    ["🍚", "I eat rice and dal."], ["🥭", "Mango is my best fruit."], ["🍕", "We have pizza for dinner."],
    ["🥚", "I eat an egg in the morning."], ["🍇", "Grapes are small and sweet."], ["🥛", "Milk makes me strong."],
    ["🍉", "The watermelon is big."]
  ]),
  topic("🐾 Animals", [
    ["🐕", "The dog can bark."], ["🐈", "The cat says meow."], ["🐄", "The cow eats grass."],
    ["🐒", "The monkey likes bananas."], ["🐟", "A fish lives in water."], ["🦆", "The duck can swim."],
    ["🐘", "The elephant has a long trunk."], ["🐢", "The turtle is slow."], ["🐇", "The rabbit can hop."],
    ["🦒", "The giraffe has a long neck."]
  ]),
  topic("🎨 Colors", [
    ["🔴", "The ball is red."], ["🔵", "The sky is blue."], ["🟢", "The grass is green."],
    ["🟡", "The sun is yellow."], ["🟠", "An orange is orange."], ["🟣", "Grapes can be purple."],
    ["⚫", "The night is dark."], ["⚪", "Milk is white."], ["🌈", "I like all the colors."],
    ["🖍️", "I can draw with many colors."]
  ]),
  topic("🚗 Transport", [
    ["🚗", "Dad drives a car."], ["🚌", "I go to school by bus."], ["🚲", "I ride my bike."],
    ["✈️", "The plane flies in the sky."], ["🚂", "The train is long."], ["🚢", "The ship is on the sea."],
    ["🛺", "We sit in an auto."], ["🚦", "Stop at the red light."], ["🚑", "The ambulance is fast."],
    ["🚒", "The fire truck is red."]
  ])
);

// ---------- Cartoon friends (simple original sentences, emoji pictures) ----------
const CHARACTERS = [
  topic("🦁 Simba", [
    ["🦁", "Simba is a little lion."], ["👑", "Simba will be the king."], ["🦁", "Mufasa is Simba's dad."],
    ["🐗", "Timon and Pumbaa are Simba's friends."], ["📣", "Simba likes to roar."], ["🌅", "Simba lives in Pride Rock."]
  ]),
  topic("❄️ Elsa and Anna", [
    ["❄️", "Elsa can make snow and ice."], ["👭", "Anna is Elsa's sister."], ["⛄", "Olaf is a snowman."],
    ["🤗", "Olaf likes warm hugs."], ["👗", "Elsa has a blue dress."], ["🏰", "Elsa lives in a big castle."]
  ]),
  topic("👧 Masha and the Bear", [
    ["👧", "Masha is a little girl."], ["🐻", "The Bear is Masha's best friend."], ["🧣", "Masha wears a pink scarf."],
    ["🍯", "The Bear makes jam."], ["🏃‍♀️", "Masha likes to run and play."], ["🏡", "The Bear lives in the forest."]
  ]),
  topic("🐷 Peppa Pig", [
    ["🐷", "Peppa is a pink pig."], ["🐖", "George is Peppa's little brother."], ["🦖", "George loves his dinosaur."],
    ["💦", "Peppa likes to jump in muddy puddles."], ["👨‍👩‍👧‍👦", "Peppa lives with Mummy Pig and Daddy Pig."]
  ]),
  topic("💪 Chhota Bheem", [
    ["💪", "Bheem is very strong."], ["🍬", "Bheem likes to eat laddoos."], ["👧", "Chutki is Bheem's friend."],
    ["🏘️", "Bheem lives in Dholakpur."], ["🐒", "Jaggu is a monkey."], ["🛡️", "Bheem helps his friends."]
  ]),
  topic("🤖 Doraemon", [
    ["🤖", "Doraemon is a blue robot cat."], ["👜", "Doraemon has a magic pocket."], ["👦", "Nobita is Doraemon's friend."],
    ["🥞", "Doraemon loves dorayaki."], ["🚪", "Doraemon has a magic door."]
  ]),
  topic("🐭 Mickey and friends", [
    ["🐭", "Mickey has big round ears."], ["🎀", "Minnie has a pink bow."], ["🦆", "Donald is a duck."],
    ["🐶", "Goofy is a tall dog."], ["🐕", "Pluto is Mickey's dog."]
  ]),
  topic("🐱 Tom and Jerry", [
    ["🐱", "Tom is a cat."], ["🐭", "Jerry is a mouse."], ["🏃", "Tom runs after Jerry."],
    ["⚡", "Jerry is small and fast."], ["🧀", "Jerry likes cheese."]
  ]),
  topic("🐶 Paw Patrol", [
    ["🐶", "Chase is a police pup."], ["🚒", "Marshall is a fire pup."], ["🚁", "Skye can fly."],
    ["👦", "Ryder helps the pups."], ["🦴", "The pups like to help."]
  ]),
  topic("🐻 Winnie the Pooh", [
    ["🍯", "Pooh loves honey."], ["🐷", "Piglet is Pooh's friend."], ["🐯", "Tigger likes to bounce."],
    ["🫏", "Eeyore is a gray donkey."], ["🌳", "They live in the woods."]
  ]),
  topic("🍔 Motu Patlu", [
    ["🥟", "Motu loves to eat samosas."], ["🧠", "Patlu is thin and smart."], ["🤝", "Motu and Patlu are best friends."],
    ["🏙️", "They live in Furfuri Nagar."]
  ]),
  topic("😄 Shinchan", [
    ["😄", "Shinchan is a funny boy."], ["🐶", "Shiro is Shinchan's dog."], ["👶", "Himawari is his baby sister."],
    ["💃", "Shinchan likes to dance."]
  ]),
  topic("🐕 Bluey", [
    ["🐕", "Bluey is a blue dog."], ["🐶", "Bingo is Bluey's sister."], ["🎲", "Bluey likes to play games."],
    ["👨", "Bandit is Bluey's dad."]
  ]),
  topic("🍌 Minions", [
    ["🍌", "Minions love bananas."], ["👓", "Minions wear big glasses."], ["💛", "Minions are small and yellow."],
    ["😂", "Minions make me laugh."]
  ]),
  topic("⚡ Pikachu", [
    ["⚡", "Pikachu is yellow."], ["🌩️", "Pikachu can make lightning."], ["👦", "Ash is Pikachu's friend."],
    ["❤️", "Pikachu has red cheeks."]
  ]),
  topic("🌊 Moana and princesses", [
    ["🌊", "Moana loves the sea."], ["👠", "Cinderella lost her glass shoe."], ["🍎", "Snow White ate a red apple."],
    ["🧜‍♀️", "Ariel lives under the sea."], ["💇‍♀️", "Rapunzel has very long hair."]
  ]),
  topic("🦸 Superheroes", [
    ["🕷️", "Spider-Man can climb walls."], ["🦸", "Superman can fly."], ["🦇", "Batman wears a black cape."],
    ["💚", "The Hulk is big and green."], ["🤖", "Iron Man has a red suit."], ["🛡️", "Captain America has a shield."]
  ])
];
