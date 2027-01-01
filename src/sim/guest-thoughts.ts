// What guests say. Every line names its cause, so a complaint is also an instruction.
import type { BuildingId, GuestGroup, Sim, SpeciesId } from '../core/types.ts';
import { BUILDINGS } from '../content/index.ts';
import { chance, pick } from '../core/rng.ts';
import { spoken, withA, youngWord } from './animal-names.ts';
import { autoName, PLAIN } from './exhibit-names.ts';

export type Voice = 'child' | 'parent' | 'senior' | 'couple' | 'solo';
export type Tone = -1 | 0 | 1;
/** What a remark is about. Whatever is set here can be named in the text. */
export interface About { animal?: number; species?: SpeciesId; exhibit?: number; building?: BuildingId; price?: number; n?: number; staff?: string; gripe?: string }
interface CauseDef { tone: Tone; sum: string; gripe?: string; any: string[]; child?: string[]; parent?: string[]; senior?: string[]; couple?: string[]; solo?: string[] }

/* Tokens: {plural} {species} {a} (a or an, with the species), {cub} the word for its young, {place} an exhibit's name, {shop} a building,
 * {price}, {n}, {staff}, {gripe}. A capital first letter in the token capitalizes the result.
 * `sum` is the line in the reports panel. `gripe` is what is left of it on the way home, short enough to stand alone: "{Gripe}! That is it, we are leaving." */
export const CAUSES = {
  passport: { tone: 1, sum: 'Earned three zoo passport stamps', any: ['Three stamps in our zoo passport already!'], child: ['Look! I got my explorer badge!'] },
  fullPassport: { tone: 1, sum: 'Filled the zoo passport', any: ['All seven stamps! What a day at the zoo.'], child: ['We filled the whole passport! Can we start another one?'] },
  /* ---- animals, happily */
  saw: { tone: 1, sum: 'Good view of the {plural}', any: ['Wow, look at the {plural}!', 'You can see the {plural} really well from here.', 'Look, {a}! Quick, get the camera!'],
    child: ['The {species} looked at me! Right at me!', 'Hi, {species}! Hi! Over here!', 'Can we get {a}? Please?'], parent: ['Come up front, kids! You can see the {plural}!', 'Who wants a picture with the {species}?'],
    senior: ['What a beautiful {species}. I could watch it all day.'], couple: ['Look at that {species}! I want one.'], solo: ['I got a great picture of the {species}!'] },
  marvel: { tone: 1, sum: 'Amazed by a real live {species}', any: ['Is that a real {species}? It is! It is really real!', 'A living {species}! I never thought I would see one.'], child: ['A real {species}! It moved! It is breathing!', 'This is the best day of my whole life!'],
    parent: ['I had a toy {species} when I was little. This one is a bit bigger.'], senior: ['They told us at school that the {plural} were all gone!'], couple: ['Nobody at work is going to believe we saw {a}.'], solo: ['I came all this way to see {a}, and wow.'] },
  loud: { tone: 1, sum: 'Heard the {species} call', any: ['Whoa! Did you hear that {species}?', 'That {species} is loud! I felt it in my tummy.'], child: ['The {species} talked to me! I am going to talk back!'], parent: ['And now all three kids are doing the {species} noise.'], senior: ['I heard that {species} even without my hearing aid.'] },
  baby: { tone: 1, sum: 'Fell in love with the baby {species}', any: ['Aww, look at the little {cub}!', 'A baby {species}! It is so tiny!', 'That {cub} is the cutest thing I have ever seen.'], child: ['The {cub} is following its mommy everywhere!', 'Can we take the {cub} home? It can sleep in my room.'],
    parent: ['We are never going to get the kids away from that {cub}.'], senior: ['Oh, a little {cub}! The grandkids will love this.'], couple: ['We came for the big animals. Then we saw the {cub}.'] },
  favourite: { tone: 1, sum: 'Came for the {plural} and saw them', any: ['There they are! The {plural}! Our favorite!', 'We came just to see the {plural}, and they are amazing.'], child: ['They have {plural}! I told you they had {plural}!', 'I want to be {a} when I grow up!', '{Plural} are the best animals in the world!'],
    parent: ['All the way here it was {plural}, {plural}, {plural}. And here they are!'], senior: ['I have loved {plural} ever since I was a kid.'], couple: ['Our favorite animals! Let us stay here a while.'] },
  dinner: { tone: 1, sum: 'Watched the {plural} eat', any: ['It is lunchtime for the {plural}! Look at them go!', 'That {species} was really hungry.'], child: ['The {species} eats just like my brother!', 'It did not even use a napkin!'], parent: ['See? The {species} finishes all of its food.'] },
  play: { tone: 1, sum: 'Watched the {plural} play', any: ['Look, the {species} is playing!', 'The {plural} have their own toys! How fun is that?'], child: ['The {species} is playing! Can I play too?', 'I have one just like that at home!'], senior: ['That {species} is having more fun than I am.'], couple: ['We could watch that {species} play all day.'] },
  swim: { tone: 1, sum: 'Watched the {plural} swim', any: ['Look at the {plural} swim! They are so fast!', 'The {species} makes swimming look easy.'], child: ['The {species} swam right up to me!', 'It can hold its breath way longer than me!'], senior: ['Now I feel like going for a swim myself.'] },
  asleep: { tone: 0, sum: 'The {plural} were asleep', any: ['Shh! The {species} is sleeping.', 'The {species} is taking a nap. Lucky!'], parent: ['Look, the {species} takes a nap. You could try that too.'], child: ['Wake up, {species}! Wake up! Please?', 'Is it asleep, or is it just pretending?'], senior: ['A nap in the sun. That {species} has the right idea.'] },
  home: { tone: 1, sum: '{Place} is a great home', any: ['The {plural} look so happy here!', 'What a great home for the {plural}!', 'Whoever built {place} did an amazing job.'], parent: ['The {plural} have a nicer garden than we do.'], child: ['I want to live in {place}!'], senior: ['You can tell somebody here really loves the {plural}.'], couple: ['Look at {place}! It feels like being on safari.'] },
  rare: { tone: 1, sum: 'Learned that {plural} are rare', any: ['There are not many {plural} left in the wild. I am glad they are safe here.', 'I did not know {plural} were so rare!'], child: ['I am going to save the {plural} when I grow up!'], senior: ['Good for this zoo, looking after the {plural}.'], parent: ['We just learned a lot about {plural}. Even me!'] },
  many: { tone: 1, sum: 'So many different animals', any: ['We have seen {n} kinds of animals already!', 'This zoo has everything!'], child: ['I saw {n} kinds of animals, and I want to see more!'], senior: ['{N} kinds of animals so far. I am writing them all down.'], couple: ['{N} kinds of animals! Which one is your favorite?'] },
  /* ---- animals, unhappily */
  hiding: { tone: -1, sum: 'The {plural} were hiding', gripe: 'the hiding {plural}', any: ['Where are the {plural}? I only see bushes.', 'The {plural} are hiding. Come out, come out!'], child: ['I looked everywhere, and there are zero {plural}!'], parent: ['Keep looking, kids. There is {a} in there somewhere.'], couple: ['Something moved! No, that was a leaf.'] },
  blocked: { tone: -1, sum: 'Could not see into {place}', gripe: 'the bad view at {place}', any: ['We cannot see anything at {place}!', 'There is something in the way. Where are the {plural}?'], child: ['I can only see the fence! Lift me up!'], parent: ['My arms are tired from lifting everybody up to see the {plural}.'], couple: ['We took a lovely picture of a fence.'], senior: ['I wish I could see over this. I can hear the {plural}!'] },
  distant: { tone: -1, sum: 'The {plural} were too far away', gripe: 'the {plural} were too far away', any: ['The {plural} are so far away. They look like ants!', 'I wish the {plural} would come closer.'], child: ['Is that {a} or a rock?'], parent: ['See that dot over there? That is {a}. I think.'], couple: ['We should have brought binoculars for the {plural}.'] },
  empty: { tone: -1, sum: '{Place} is empty', gripe: '{place} was empty', any: ['There is nobody in here!', 'We cannot see any animals in here. Is it empty?'], child: ['Hello? Anybody home?', 'Where did all the animals go?'], parent: ['Come on, kids. There are no animals in this one.'], senior: ['A very nice exhibit. It just needs an animal.'] },
  pacing: { tone: -1, sum: 'The {species} looked upset', gripe: 'that poor {species}', any: ['That {species} keeps walking back and forth. Is it okay?', 'The {species} does not look happy at all.'], child: ['Why does the {species} keep going back and forth?'], parent: ['The kids are worried about that {species}. So am I.'], senior: ['That poor {species} needs something to do.'], couple: ['Watching that {species} made us sad.'] },
  uneasy: { tone: -1, sum: 'The {plural} looked scared', gripe: 'the scared {plural}', any: ['That {species} looks scared.', 'I think the {species} wants to be left alone.'], child: ['Do not be scared, {species}! I am nice!'], parent: ['Quiet voices, everybody. The {species} is frightened.'], senior: ['That {species} could use a quiet spot to hide in.'], couple: ['Let us whisper. The {species} looks nervous.'] },
  sick: { tone: -1, sum: 'Worried about a sick {species}', gripe: 'the sick {species}', any: ['That {species} looks sick! Is there a doctor here?', 'Somebody should help that {species}.'], child: ['The {species} needs a blanket and some soup.'], senior: ['That {species} needs a doctor right away.'], parent: ['Yes, honey, the animal doctor will make the {species} feel better.'] },
  cramped: { tone: -1, sum: '{Place} is a sad home for {plural}', gripe: 'the sad {plural}', any: ['That {species} looks sad.', 'This is no place for {a}. Where are its trees and toys?'], child: ['The {species} looks sad. Can I give it a hug?', 'The {species} needs a nicer house!'], senior: ['The poor {plural}. They deserve better than this.'], couple: ['We feel sorry for the {species}.'], parent: ['The kids want to know why the {species} is so sad.'] },
  dirty: { tone: -1, sum: '{Place} is dirty', gripe: 'the smell at {place}', any: ['Pee-yew! What is that smell?', 'Does anybody ever clean {place}?', 'I think I stepped in something.'], child: ['It stinks! It stinks so much!', 'That is the biggest poop I have ever seen!'], parent: ['Hold your nose and keep going, kids.'], senior: ['Somebody needs to get in there with a shovel.'] },
  packed: { tone: -1, sum: '{Place} was too crowded', gripe: 'the crowd at {place}', any: ['It is so crowded here! I cannot see a thing.', 'Everybody in town must be at {place}.'], child: ['All I can see is people!'], parent: ['Hold hands, everybody! It is packed here.'], senior: ['Somebody stepped on my foot. Twice.'] },
  /* ---- comfort */
  hungry: { tone: -1, sum: 'Nowhere to buy food', gripe: 'no food anywhere', any: ['I am starving! Where is the hot dog stand?', 'I am so hungry I could eat an elephant.', 'Is there anything to eat around here?'], child: ['The animals get lunch. When do we get lunch?', 'My tummy is roaring louder than the lions!'], parent: ['If the kids do not eat soon, somebody is going to cry. Maybe me.'], senior: ['I would love a sandwich right about now.'], couple: ['We are sharing our last piece of gum. We need food!'] },
  thirsty: { tone: -1, sum: 'Nowhere to get a drink', gripe: 'no drinks anywhere', any: ['I am so thirsty! Where can we get a drink?', 'Does this zoo sell lemonade?'], child: ['I need juice! I need it now!'], parent: ['Everybody is thirsty, and there is no drink stand anywhere.'], senior: ['The animals have water. I would like some too.'] },
  restroom: { tone: -1, sum: 'Could not find a restroom', gripe: 'no restroom anywhere', any: ['Where is the restroom? Quick!', 'We have looked everywhere for a restroom.'], child: ['I have to go! I have to go right now!', 'I told you I had to go before!'], parent: ['Can you hold it a little longer? Please?'], senior: ['A zoo this big needs more restrooms.'], couple: ['No time to talk. We need a restroom!'] },
  nobench: { tone: -1, sum: 'Nowhere to sit down', gripe: 'nowhere to sit', any: ['My feet hurt! Is there a bench around here?', 'I need to sit down for a minute.'], child: ['Carry me! My legs do not work anymore.'], parent: ['Everybody is tired, and there is no place to sit.'], senior: ['These old feet need a bench.'] },
  line: { tone: -1, sum: 'The line at the {shop} is too long', gripe: 'the long line at the {shop}', any: ['The line at the {shop} is so long!', 'This line is not moving. Let us go.'], child: ['Are we there yet? Are we there yet?'], parent: ['We gave up on the {shop}. The line was endless.'], senior: ['I am too old to wait in a line like this.'], couple: ['One more {shop} would really help.'] },
  pricey: { tone: -1, sum: 'The {shop} is too expensive', gripe: 'the prices at the {shop}', any: ['{Price} at the {shop}? No way!', 'The {shop} costs too much.'], child: ['Dad says {price} is crazy. Mom says it is really crazy.'], parent: ['{Price} each, times all of us? No, thank you!'], senior: ['{Price}! In my day that bought lunch for the whole family.'], couple: ['At {price} we would rather stay hungry.'] },
  bargain: { tone: 1, sum: 'Great prices at the {shop}', any: ['Only {price} at the {shop}? What a deal!', 'The {shop} is so cheap! Let us get two.'], parent: ['At {price}, everybody gets one!'], senior: ['{Price} at the {shop}. Now that is a fair price.'] },
  seated: { tone: 1, sum: 'Found a picnic table for lunch', any: ['We got a table! Pass the napkins.', 'We can sit down and watch the zoo go by.'], child: ['Save me a seat next to you!'], parent: ['A place to set down all this food at last.'] },
  standing: { tone: -1, sum: 'Nowhere to sit with a meal', gripe: 'eating on our feet', any: ['I wish there was a picnic table near the food.', 'It is hard to eat lunch standing up.'], child: ['Oh no! Ketchup on my shirt!'], parent: ['A free table would make lunch much easier.'] },
  meal: { tone: 1, sum: 'Enjoyed the {shop}', any: ['Yum! That was delicious!', 'The {shop} was just what we needed.'], child: ['I ate the whole thing! All by myself!'], parent: ['Everybody is full and happy again. Thank you, {shop}!'], senior: ['That was tasty. I might go back for another.'], couple: ['We were going to share one. We did not share.'] },
  drink: { tone: 1, sum: 'Got a cold drink at the {shop}', any: ['Ahh! That is much better.', 'A cold drink on a hot day. Perfect!'], child: ['I got the blue kind, and now my tongue is blue!'], senior: ['Nothing beats a nice cold drink.'] },
  water: { tone: 1, sum: 'Happy with the drinking fountains', any: ['A drinking fountain! Just in time.'], child: ['The drinking fountain squirted me in the face! Again!'], parent: ['Free water! Drink up, kids.'] },
  relief: { tone: 1, sum: 'Found a restroom in time', any: ['Phew! Just in time.', 'The restrooms here are nice and clean.'], parent: ['We made it to the restroom! Barely.'], senior: ['A restroom right where you need it. Thank you!'] },
  bench: { tone: 1, sum: 'Glad to sit down on a bench', any: ['Ahh, a bench. My feet say thank you.'], senior: ['What a lovely spot to sit and watch the world go by.'], couple: ['Let us sit here for a while.'], parent: ['Five minutes on a bench. That is all I ask.'] },
  aid: { tone: 1, sum: 'Got help at the first aid station', any: ['The first aid people were so nice.'], parent: ['One scraped knee, one bandage, and all better!'], child: ['Look at my bandage! It has a tiger on it!'] },
  litter: { tone: -1, sum: 'Trash on the paths', gripe: 'all the trash', any: ['There is trash everywhere! Yuck!', 'Somebody should clean up these paths.'], child: ['I found eleven paper cups! Do I win something?'], parent: ['Do not touch that. Or that. Or that!'], senior: ['Hand me a broom, and I will do it myself.'] },
  fullbin: { tone: -1, sum: 'The trash cans are full', gripe: 'the full trash cans', any: ['This trash can is full! Where do I put this?', 'The trash cans here need to be emptied.'], senior: ['I have been carrying this wrapper for an hour.'] },
  scenery: { tone: 1, sum: 'The zoo looks beautiful', any: ['Look at all these flowers and trees!', 'This zoo is so pretty!'], child: ['I counted a hundred flowers!'], senior: ['Somebody here has a real green thumb.'], couple: ['It is so nice just to stroll around here.'], solo: ['What a pretty spot. I took ten pictures.'] },
  bare: { tone: -1, sum: 'The paths look boring', gripe: 'the boring paths', any: ['It is a bit boring here. Where are the flowers?', 'A few trees would make this path much nicer.'], child: ['This part is boring!'], senior: ['A little shade would be nice.'], couple: ['Some flowers would really help here.'] },
  /* ---- extras */
  souvenir: { tone: 1, sum: 'Bought something at the {shop}', any: ['We found the perfect present at the {shop}!'], child: ['I got a stuffed animal, and his name is Mister Fluffy!'], parent: ['One toy each, we said. We have six toys.'], senior: ['I bought something for the grandkids. And something for me.'], couple: ['We got matching T-shirts at the {shop}!'], solo: ['I bought a mug with an animal on it. I needed that.'] },
  balloon: { tone: 1, sum: 'Bought a balloon', any: ['Everybody loves balloons!'], child: ['My balloon is the biggest one!', 'My balloon is shaped like an animal!'], parent: ['Hold on tight! Do not let go of the balloon!'] },
  ride: { tone: 1, sum: 'Had fun on the {shop}', any: ['Round and round we go! That was fun!'], child: ['Again! Again! I want to ride it again!', 'I rode the big one, and I did not even hold on!'], parent: ['We rode it four times. I am a little dizzy.'], senior: ['You are never too old for a carousel.'], couple: ['We took the last two animals, side by side!'] },
  house: { tone: 1, sum: 'Loved the {shop}', any: ['The {shop} was amazing!', 'There is so much to see in the {shop}.'], child: ['I want to live in the {shop}!'], parent: ['We could not get the kids out of the {shop}.'] },
  show: { tone: 1, sum: 'The show was amazing', any: ['What a show! They jumped so high!', 'That was the best show ever!', 'How do they learn to do that?'], child: ['We sat in the front row, and I got soaked!', 'I want to swim with them too!'], parent: ['We all got splashed, and nobody minded one bit.'], senior: ['I clapped so hard my hands hurt.'] },
  /* ---- picked up and put down */
  lifted: { tone: 0, sum: 'Was picked up and put down', any: ['Whoa! Did we just fly?', 'Hey! Put us down!'], child: ['Again! Again!'] },
  splash: { tone: -1, sum: 'Fell in the water', gripe: 'the surprise swim', any: ['We are soaked! Who put us in the water?', 'My phone! My shoes! My sandwich!'], child: ['I swam with the {plural}!'] },
  mingled: { tone: 0, sum: 'Got very close to the {plural}', any: ['Um. We are in the {species} exhibit.', 'Hello, {species}. We were just leaving.'], child: ['I can almost touch the {species}!'] },
  dropped: { tone: -1, sum: 'Was dropped in with the {plural}', gripe: 'the {plural} chased us', any: ['Help! There are {plural} in here!', 'Run! It is {a}!'], child: ['Nice {species}. Good {species}. Run!'] },
  hat: { tone: -1, sum: 'Lost a hat to {a}', gripe: 'the {species} that took my hat', any: ['The {species} got my hat!', 'It can keep the hat! Go, go, go!'] },
  taught: { tone: 1, sum: 'Learned something at the {shop}', any: ['We learned so much at the {shop}!'], child: ['I touched a real skull at the {shop}!', 'Did you know a giraffe has a purple tongue? I know that now!'], parent: ['Now the kids know more about animals than I do.'], senior: ['You are never too old to learn something new.'] },
  directions: { tone: 1, sum: 'Got help at the information booth', any: ['The information booth gave us a map. Now we know where to go!'], child: ['I get to hold the map! We are going this way!'], senior: ['That nice young man at the booth told me where to find everything.'], parent: ['The booth told us which animals are awake. Very handy!'] },
  theater: { tone: 1, sum: 'Loved the talk at the animal theater', any: ['The zookeeper at the theater was so funny!'], child: ['The zookeeper let me ask a question in front of everybody!'], senior: ['A wonderful talk. I learned three new things.'], parent: ['The kids sat still for a whole talk. It is a miracle.'] },
  feeding: { tone: 1, sum: 'Enjoyed the feeding at {place}', any: ['We got to watch the {plural} eat!', 'I learned what the {plural} eat every day.'], child: ['It was lunchtime for the {plural}!'] },
  raincoat: { tone: 1, sum: 'Bought an umbrella', any: ['A dry spot of our own!', 'Glad they sell umbrellas here.'], child: ['Can we jump in the puddles now?'] },
  sunhat: { tone: 1, sum: 'Picked up a safari hat', any: ['Just the hat for a hot day!', 'This brim keeps the sun off my neck.'], child: ['I look like a zookeeper!'] },
  sponsor: { tone: 1, sum: 'Sponsored an animal at {place}', any: ['We sponsored {a} today!', 'Our gift will help the {plural}.'], child: ['Our name is on a certificate for {a}!'] },
  talk: { tone: 1, sum: 'Enjoyed the talk about the {plural}', any: ['{Staff} told us all about the {plural}. So interesting!', 'Our tour guide knows everything about {plural}!'], child: ['I asked {staff} a question, and it was a good one!'], parent: ['{Staff} answered every question the kids had about {plural}.'], senior: ['{Staff} really knows a lot about {plural}.'] },
  blind: { tone: 1, sum: 'Loved the viewing hut', any: ['You can get so close from the viewing hut! The {plural} have no idea we are here.'], child: ['We are spies! The {plural} cannot see us!'], couple: ['Shh! The viewing hut is our secret spot now.'], senior: ['Nice and quiet in the hut, and a perfect view of the {plural}.'] },
  deck: { tone: 1, sum: 'Loved the viewing platform', any: ['You can see everything from up here! Hello, {plural}!'], child: ['I am taller than the {plural} up here!'], senior: ['A lot of stairs, but what a view of the {plural}!'] },
  gave: { tone: 1, sum: 'Gave money for {place}', any: ['We put some money in the box for the {plural}.', 'Here is a little something for the {plural}.'], child: ['I gave my own money to the {plural}!'], senior: ['The {plural} deserve a little treat from me.'], parent: ['The kids each put a coin in the box for the {plural}.'] },
  /* ---- the gate, and going home */
  gate_no: { tone: -1, sum: 'Turned away because tickets cost too much', any: ['{Price} to get in? Forget it!', 'Too expensive! Let us go to the park instead.'], child: ['We drove all the way here, and now we are going home?'], parent: ['{Price} for each of us? We cannot afford that.'], senior: ['{Price}! I will watch the birds in my garden for free.'], couple: ['For {price} each we could go to the movies.'] },
  gate_dear: { tone: -1, sum: 'Tickets are expensive', gripe: 'the ticket price', any: ['{Price} each! This had better be good.', 'That was a lot of money for a ticket.'], parent: ['After these tickets, the kids are sharing one soda.'], senior: ['For {price}, I am going to look at everything twice.'] },
  gate_fair: { tone: 1, sum: 'Tickets are a bargain', any: ['Only {price} to get in? Great!', 'What a cheap day out!'], parent: ['{Price} each? That leaves money for ice cream!'], senior: ['{Price} for all this. I would have paid more.'] },
  scare: { tone: -1, sum: '{A} got out', gripe: 'the {species} on the loose', any: ['Help! {A} got out!', 'Run! There is {a} on the path!', 'Is that {a}? Out here? Run!'], child: ['The {species} got out! This is so cool! Run!'], parent: ['Kids! Get behind me! {A} is loose!'], senior: ['I have not run this fast in thirty years!'], couple: ['We wanted to see {a} up close. Not this close!'] },
  noanimals: { tone: -1, sum: 'There are no animals', gripe: 'no animals at all', any: ['I cannot see any animals in here. Is this really a zoo?', 'Where are all the animals?'], child: ['Where are the lions? You said there would be lions!'], parent: ['We promised the kids animals. There are no animals.'], senior: ['A zoo without animals. Well, that is a first.'] },
  small: { tone: -1, sum: 'Not enough animals', gripe: 'not enough animals', any: ['Is that all? We have seen everything already.', 'This zoo needs more animals.'], child: ['Is that all the animals? I want more!'], parent: ['We saw it all before anybody even asked for a snack.'], senior: ['It is a nice start. I hope they get more animals.'] },
  cutoff: { tone: -1, sum: 'No path to {place}', gripe: 'no path to {place}', any: ['How do we get to {place}? There is no path!', 'We can see {place}, but we cannot get there.'], parent: ['The path just stops. Sorry, kids, no {place} today.'], senior: ['Somebody forgot to build a path to {place}.'] },
  stranded: { tone: -1, sum: 'The path to the gate is gone', any: ['Hey, where did the path go? How do we get out?'], parent: ['The path is gone! Follow me across the grass, kids.'], child: ['We are lost! We live here now!'] },
  bye_good: { tone: 1, sum: 'Went home happy', any: ['What a great day! We will be back.', 'I love this zoo!', 'Best zoo ever! Let us tell everybody.'], child: ['Can we come back tomorrow? Please, please, please?', 'I do not want to go home!'], parent: ['Asleep before we even reach the car. That was a perfect day.', 'The kids had a wonderful time. So did we!'], senior: ['Lovely animals and lovely people. I will tell all my friends.', 'I have seen a lot of zoos, and this is one of the best.'],
    couple: ['That was the best day out in ages!', 'Same time next week?'], solo: ['I only came for an hour. I stayed all day!', 'I took about a thousand pictures.'] },
  bye_done: { tone: 0, sum: 'Saw what they came to see', any: ['That was nice. Time to go home.', 'I think we have seen everything.'], parent: ['Okay, everybody in the car!'], senior: ['Not bad. Not bad at all.', 'Time to go home and put my feet up.'], child: ['Can we stop for ice cream on the way home?'] },
  bye_bad: { tone: -1, sum: 'Left early: {gripe}', any: ['{Gripe}! That is it, we are leaving.', 'We are going home. Why? {Gripe}!'], parent: ['Back to the car, everybody. {Gripe}! What a day.'], senior: ['{Gripe}! I have had enough. Good day!'], couple: ['It could have been such a nice day. But no. {Gripe}!'], child: ['I want to go home! {Gripe}!'] },
  bye_tired: { tone: 0, sum: 'Left because they were tired', any: ['My feet are done. Let us go home.'], child: ['I am not tired. I am just lying down for a bit.'], parent: ['Somebody is asleep on my shoulder. Time to go.'], senior: ['That is enough for one day. My knees say so.'] },
  bye_broke: { tone: 0, sum: 'Left when the money ran out', any: ['We spent all our money! Time to go home.'], child: ['I have one penny left. What can I buy for a penny?'], parent: ['My wallet is empty, and everybody is happy. Time to go.'] },
} as const satisfies Record<string, CauseDef>;
/** What people say about one kind of animal and no other, now and then in place of the lines above. */
const ABOUT: Partial<Record<SpeciesId, string[]>> = {
  scottish_wildcat:['Look at that thick tail. I can count the rings.', 'Those ears are following every sound.'],
  sand_cat:['Those ears stick out sideways!', 'Its paws must get so hot in the sand.'],
  canada_lynx:['Look at those enormous paws!', 'I can see the black tips on its ears.'],
  great_grey_owl:['The eyes look tiny in that big round face.'],
  roadrunner:['That tail goes up like a flag.', 'I wonder how fast it can run.'],
  binturong:['Look how the end of its tail curls.', 'I can see white whiskers.'],
  bobcat:['I spotted the white under its little tail.','Those whiskers reach all the way past its cheeks.'],
  ringtail:['Can you count the rings before it moves?','It looks like a tiny raccoon on a tightrope.'],
  jackrabbit:['I saw the ears before I saw the hare!','Those back feet are enormous.'],
  gambels_quail:['That little feather bobs with every step!','There goes the whole covey!'],
  quokka:['It looks like it’s smiling at us!','Look at the little paws.'],
  numbat:['I lost count of the stripes on its back.'],
  tree_kangaroo:['A kangaroo up there? I thought they all hopped along the ground.'],
  proboscis_monkey:['You can tell the father from across the river by his nose.'],
  crowned_pigeon:['Each feather has a tiny fan of its own.'],
  bali_myna:['That blue mask really stands out in the leaves.'],
  irrawaddy:['Look for the round forehead when they come up.'],
  bowmouth:['A ray in front and a shark behind!'],
  cowfish:['I can see four horns if I count the ones by its tail.'],
  porcupinefish:['Even its spines have spots around them.'],
  spiny_lobster:['Those antennae are almost as long as the whole lobster.'],
  spotted_jelly:['All those little white dots are moving together.'],
  bowhead_whale:['That white chin went right over my head!','I can see the curve of its jaw.'],
  elasmotherium:['Imagine finding that horn on the steppe!','Its head is almost touching the ground.'],
  irish_elk:['Those antlers look like two enormous hands.','How does it get through the trees?'],
  right_whale:['Look for the V when it comes up for air!'],
  fin_whale:['I want to see the white side of its jaw.'],
  gray_whale:['Those bumps on its back look like knuckles.'],
  pilot_whale:['The whole pod turned at once!'],
  mako:['It was at the other end a second ago!'],
  great_hammerhead:['Imagine seeing out of both ends of that head.'],
  sumatran_tiger:['I could barely see the stripes until it moved.'],
  harpy_eagle:['I’m glad those talons are on the other side.'],
  fossa:['That tail goes on forever!'],
  humboldt_penguin:['I can see the pink around its beak!','They fly through the water.'],
  chilean_flamingo:['Pink feet and gray legs. Those look like little socks!'],
  southern_viscacha:['I thought it was a rabbit until I saw the tail.'],
  huemul:['Let’s stay quiet and watch the deer.'],
  kodkod:['I can see the rings on its tail!'],
  darwins_fox:['I spotted a little fox through the leaves.'],
  south_american_sea_lion:['Look at those whiskers!'],
  lowland_tapir:['Look at that little mane!'],
  tufted_capuchin:['Those little hands look so much like mine.'],
  black_howler:['That tail wraps right round the branch!'],
  atlantic_horseshoe_crab:['Look under its shell. Those tiny legs are moving!'],
  quetzalcoatlus:['The beak is nearly as long as the rest of it!'],
  bairds_tapir:['Its nose bends like a little trunk.'],
  fallow_deer:['Spots all along its back!', 'Is there another one behind the trees?'],
  addax:['Both of them have spiral horns!', 'Look at the brown cap on its head.'],
  european_badger:['That stripe runs right over its eye.'],
  sable:['It could slip under a log so easily.'],
  brush_tailed_porcupine:['I can see the little brush on its tail.'],
  cape_porcupine:['See the white patch at the back?'],
  gaur:['The white legs look like socks.', 'Imagine standing next to that bull.'],
  nilgai:['That blue color looks almost silver.', 'Just a little beard under the neck.'],
  chital:['All those spots look like sunlight.', 'I can count three tips on that antler.'],
  blackbuck:['Those horns twist all the way up.', 'I want to see the whole herd race.'],
  sloth_bear:['How does a bear eat such tiny bugs?', 'Those claws must be good for digging.'],
  fishing_cat:['I thought cats hated getting wet.', 'A cat that goes fishing.'],
  painted_stork:['Look at the pink feathers on the wings.', 'I wonder how many fish it eats.'],
  lion_tailed_macaque:['What a silver mane.', 'I spotted a little tuft on its tail.'],
  bighorn:['How heavy are those curly horns?', 'I could never stand on that little ledge.'],
  elk:['I can see that big rack of antlers over the trees.', 'Listen to that whistle.'],
  whitetail:['A little flag for a tail.', 'I nearly missed the deer among those trees.'],
  coyote:['It looks like a wolf with big pointy ears.', 'How many do you think are howling?'],
  sandhill_crane:['Look at the red patch on its head.', 'Legs like stilts.'],
  wild_turkey:['I did not know turkeys had so many colors.', 'What a funny little chin.'],
  american_badger:['Look at the stripe down its nose.', 'Those claws would make a good shovel.'],
  trumpeter_swan:['It has a black bill all the way to its eyes.', 'I wish I could glide along like that.'],
  eland: ['Those horns twist like two corkscrews.', 'I heard a click when the big one walked.'],
  waterbuck: ['A white circle right around its tail!', 'Those horns lean back and then bend forward again.'],
  wild_ass: ['Did it borrow those socks from a zebra?', 'Look how long its ears are.'],
  guineafowl: ['How many spots can one bird have?', 'They all run after each other.'],
  honey_badger: ['I could dig a tunnel with those claws.', 'That white stripe goes all the way to the tail.'],
  sulcata: ['It has little spurs on its legs.', 'That shell looks like a row of tiny mountains.'],
  aardwolf: ['Its ears are almost as big as its head.', 'It eats termites with its tongue!'],
  amur_tiger: ['Those paws would make great snowshoes.', 'I love the white fur around its face.'],
  gerenuk: ['It is standing up to eat, just like I do!', 'How does it balance like that?'],
  pallas_cat: ['Who are you frowning at, kitty?', 'I can only see two eyes behind that rock!'],
  crested_porcupine: ['Listen, its tail is rattling!', 'I would not want to sit on that!'],
  japanese_macaque: ['Look at that happy red face!', 'I want a hot bath like that too!'],
  red_river_hog: ['I love the white tassels on those ears!'],
  dromedary: ['One hump and feet as wide as plates!'],
  sable_antelope: ['Look how far back those horns curve!'],
  mountain_goat: ['That fluffy white coat looks as thick as a blanket!'],
  dhole: ['I heard the red dogs whistle to each other!'],
  bat_eared_fox: ['Those ears are almost as big as its face!'],
  wolverine: ['I can see the pale stripe running right round its sides.'],
  coati: ['A striped tail sticking up like a flag!'],
  skunk: ['Has anyone else noticed that tail going up?'],
  armadillo: ['I can see the bands flex when it digs!'],
  pangolin: ['The scales overlap all the way down to the tail.'],
  snowshoe_hare: ['Look at the size of its back feet!'],
  king_cobra: ['Did you see the hood open?'],
  anaconda: ['I almost missed the eyes above the water.'],
  reticulated_python: ['I could spend ages tracing that pattern!'],
  rattlesnake: ['I can hear that tail from here!'],
  gila_monster: ['Its pink and black skin looks covered in beads.'],
  frilled_lizard: ['That frill opened like an umbrella!'],
  panther_chameleon: ['One eye is watching me and the other is looking away!'],
  green_iguana: ['Look at the crest along its back!'],
  leopard_gecko: ['It blinked at me!'],
  blue_tongue: ['That tongue is bright blue!'],
  radiated_tortoise: ['There is a golden star on every plate!'],
  snapping_turtle: ['Is that a worm inside its mouth?'],
  blue_whale: ['It takes so long for the tail to come past!'],
  commerson: ['Like a tiny orca with a round nose!'],
  sand_tiger: ['Its teeth stick out even when its mouth is closed!'],
  wobbegong: ['I thought that shark was part of the reef!'],
  moray: ['It keeps opening its mouth to breathe.'],
  axolotl: ['I can see those rosy gills waving beside its head!'],
  anglerfish: ['That little light is part of the fish!'],
  frogfish: ['One of the sponges just walked away.'],
  javan_rhino: ['She has a little bump where the bull has a horn.'],
  sumatran_rhino: ['A rhino with red hair and two little horns!'],
  amur_leopard: ['Look at all those dark rings in the pale fur.'],
  crab_raccoon: ['It feels for food with those long fingers.'],
  ground_pangolin: ['Those scales look like the tiles on our roof.'],
  echidna: ['That tiny mouth is right at the tip of its nose!'],
  mole_rat: ['Imagine digging a tunnel with your teeth!'],
  american_kestrel: ['There are two black stripes on each cheek!'],
  kestrel: ['It holds still in the air and looks straight down.'],
  california_condor: ['I can see white triangles under those long wings.'],
  andean_condor: ['Look at the comb on his head and that white collar.'],
  blue_footed_booby: ['Its feet really are bright blue!', 'They dance by lifting one blue foot and then the other.'],
  elephant_seal: ['They heave along the beach like giant caterpillars!', 'Something that heavy can dive a mile down?'],
  hamadryas_baboon: ['They pick through each other\'s fur so gently.', 'The big male looks like he is wearing a silver cape!'],
  brown_pelican: ['Water pours out before the fish goes down.'],
  australian_pelican: ['The pink bill is almost as long as its body.'],
  kiwi: ['A kiwi sniffs for worms with the end of its bill.'],
  tuatara: ['It has a third eye under the scales on its head.'],
  thorny_devil: ['That second head is a knob of spines.'],
  jacksons_chameleon: ['Its eyes are looking in different directions!'],
  emerald_boa: ['A baby can be bright orange before it turns green.'],
  gaboon_viper: ['I counted the little hourglasses on its back.'],
  box_turtle: ['A little hinge lets it shut the door to its shell.'],
  mata_mata: ['I thought that turtle was a pile of leaves.'],
  spectacled_caiman: ['The ridge between its eyes looks like a pair of glasses.'],
  saltwater_crocodile: ['That tail looks powerful enough to cross a sea.'],
  jackalope: ['The rabbit has antlers! I thought the story was a joke.'],
  sasquatch: ['Put your foot next to that huge footprint.'],
  yeti: ['All that white fur blends into the snow.'],
  nessie: ['A neck just rose out of the water. Like the stories about Loch Ness!'],
  seahorse: ['I can see its little fin fluttering!'],
  cuttlefish: ['I saw a ripple of color travel across its back!'],
  spider_crab: ['Those claws can reach across half the tank!'],
  mahi: ['It flashes blue and gold as it turns!'],
  wrasse: ['Look at the fine blue lines across its face.'],
  moorish_idol: ['Its white fin streams behind it like a ribbon!'],
  triggerfish: ['Those white spots look painted on!'],
  asian_elephant: ['That elephant can take a shower with its own nose!'],
  indian_rhino: ['It looks like a knight wearing a suit of armor.'],
  red_deer: ['How can it grow a whole new set of antlers every year?'],
  kudu: ['The horns twist like corkscrews!'],
  scimitar_oryx: ['Those long curved horns look like swords.'],
  bongo: ['Those white lines almost disappear between the tree trunks.'],
  cougar: ['That mountain lion has such enormous paws.'],
  clouded_leopard: ['Look at the big clouds on that cat.'],
  lynx: ['It has little paintbrushes on its ears.'],
  sun_bear: ['The gold patch on its chest looks like a rising sun.'],
  prairie_dog: ['That one is on lookout duty.'],
  tasmanian_devil: ['Did that tiny animal make all that noise?'],
  emu: ['I want to see the green eggs!'],
  koala: ['That nose looks like a big shiny button.'],
  buffalo: ['What a big herd. I would stay out of their way.'],
  tiger_shark: ['A tiger with fins. I can see the stripes!'],
  zebra_shark: ['Why is the grown-up zebra shark wearing spots?'],
  pacific_dolphin: ['I think the dolphins are racing us down the path!'],
  leatherback: ['It looks like a kite flying underwater.'],
  bluefin: ['They turn together as if they all heard a whistle.'],
  harbor_seal: ['That one has a different pattern from all the others.'],
  bluespot: ['Those bright blue spots look painted on.'],
  allosaurus: ['Its eyebrows are made of bone!'],
  iguanodon: ['Are those spikes really its thumbs?'],
  protoceratops: ['That little frill makes it look much bigger.'],
  dimetrodon: ['That sail goes from its neck right to its tail.'],
  therizinosaurus: ['Those are the longest fingernails I have ever seen.'],
  ichthyosaurus: ['It looks like a dolphin with a shark tail!'],
  black_rhino: ['That lip is like a little hand!'],
  grevy: ['Look at the tiny stripes and those enormous ears!'],
  wild_horse: ['I wish my hair stood straight up like that.'],
  caribou: ['Even the mothers have antlers!'],
  musk_ox: ['Their coats nearly touch the ground.'],
  yak: ['Those big horns curve right up to the sky.'],
  markhor: ['How many twists can you count on one horn?'],
  impala: ['That herd looks ready to spring away together.'],
  saiga: ['Is that antelope wearing a tiny trunk?'],
  pygmy_hippo: ['That little hippo could hide behind a fern.'],
  caracal: ['Those ears look like little paintbrushes!'],
  serval: ['Its ears are almost as wide as its head.'],
  ocelot: ['I can follow the spots all the way to its tail.'],
  arctic_fox: ['I nearly missed that white fox on the snow!'],
  maned_wolf: ['A fox on stilts!'],
  spectacled_bear: ['It looks like someone painted a pair of glasses on that bear.'],
  wallaby: ['I wonder if a joey is peeking out.'],
  wombat: ['Those little legs must be strong diggers.'],
  beaver: ['What a wide flat tail!'],
  river_otter: ['They look like a whole team out fishing!', 'It popped straight up and looked at me!'],
  platypus: ['A duck bill on a furry animal! Who thought of that?', 'Watch for the rings on the water. That is where it comes up.'],
  pelican: ['They all dipped their bills at the same time!'],
  leafy_seadragon: ['I looked at that seaweed for a minute before it swam away.'],
  red_ruffed: ['Those rusty coats stand out against the green leaves.'],
  patas: ['I never knew a monkey could run that fast!'],
  shoebill: ['I thought that bird was a statue until it moved.'],
  scarlet_ibis: ['The whole flock looks like a patch of red flowers!'],
  secretary_bird: ['That bird has such fancy feathers behind its head.'],
  siamang: ['Listen to that song! Its throat blew up like a balloon!', 'Swing, swing, swing. It never even looked down!'],
  spider_monkey: ['It\'s hanging by its tail and eating with both hands!'],
  golden_lion_tamarin: ['It looks like a tiny lion that can jump!', 'There is a baby riding on that one\'s back!'],
  two_toed_sloth: ['It moved! I saw it move!', 'I want to nap like that sloth.'],
  puffin: ['It\'s wearing a rainbow on its beak.'],
  hyacinth: ['Those yellow eye rings stand out against the blue feathers!'],
  cockatoo: ['The crest went straight up like a yellow fan!'],
  lorikeet: ['Blue head, orange breast, green wings. I can see the whole rainbow!'],
  toucan: ['How does it balance with a bill that big?'],
  hornbill: ['That orange horn curls back over the beak!'],
  kookaburra: ['That laugh is catching!'],
  kingfisher: ['That bright blue back is like a little jewel!'],
  bald_eagle: ['I could spot that white head all the way down the path!'],
  peregrine: ['The dark stripes under its eyes look like a moustache!'],
  barn_owl: ['Look at the little heart around its eyes!'],
  snowy_owl: ['The yellow eyes give it away in the snow!'],
  eagle_owl: ['I thought those tufts on top were ears!'],
  macaw: ['Red, yellow and blue, all on one wing!'],
  alligator: ['Those eyes sit just above the water.'],
  gharial: ['What a long, skinny smile!'],
  marine_iguana: ['Did that iguana just sneeze?'],
  dugong: ['That rounded nose makes a perfect lawn mower.'],
  leopard_seal: ['I can see little spots all along its neck.'],
  vaquita: ['Those dark circles look like tiny goggles.'],
  sperm_whale: ['The front of that whale is as big as a bus.'],
  thresher: ['I think its tail is longer than I am!'],
  lemon_shark: ['It\'s almost the same color as the sand.'],
  giant_squid: ['I counted eight arms and there are still two left!'],
  lionfish: ['Those stripes go all the way out to the tips of its fins.'],
  moon_jelly: ['They look like lanterns opening and closing.'],
  nautilus: ['A seashell with eyes is swimming past me.'],
  clownfish: ['I spotted a tiny orange face between the tentacles!'],
  blue_tang: ['I love the flash of yellow when the blue fish turn.'],
  ceratosaurus: ['That horn is right on top of its nose!'],
  acrocanthosaurus: ['I can follow that ridge all the way down its back.'],
  yutyrannus: ['I never expected such a big hunter to have feathers!'],
  gallimimus: ['Watch how far those long legs reach.'],
  deinocheirus: ['Those arms are nearly as long as a car is wide!'],
  citipati: ['Its arms open like wings.'],
  apatosaurus: ['I had to turn my head to see the end of that tail!'],
  shunosaurus: ['Look at the club on the end of its tail!'],
  borealopelta: ['I can see the rows of armor all the way down its back.'],
  pachyrhinosaurus: ['The small one has a much smoother nose.'],
  lambeosaurus: ['It has a little hatchet on its head!'],
  psittacosaurus: ['That little dinosaur has a parrot beak.'],
  archelon: ['Those flippers look like wings under water.'],
  plesiosaurus: ['The back flippers take a turn after the front ones.'],
  tylosaurus: ['That is a lizard as long as a bus!'],
  shonisaurus: ['Imagine finding this in the middle of a desert!'],
  basilosaurus: ['Did I just see two little legs on a whale?'],
  livyatan: ['A single tooth is longer than my forearm!'],
  helicoprion: ['The row of teeth curls into a spiral!'],
  xiphactinus: ['Look how far that jaw opens.'],
  leedsichthys: ['All that fish, and it eats tiny plankton!'],
  asteroceras: ['I can count the ribs on that spiral shell.'],
  anomalocaris: ['A wave runs down each side when it swims.'],
  eurypterus: ['I can see its little legs working under those paddles.'],
  giganotosaurus: ['Every tooth is like a steak knife!'],
  baryonyx: ['Has it got a fishing hook on each hand?'],
  utahraptor: ['I saw a huge claw sticking up on each foot.'],
  corythosaurus: ['That dinosaur is wearing a helmet!'],
  edmontonia: ['I wouldn\'t want to bump shoulders with that one!'],
  centrosaurus: ['I can see hooks curling over the top of the frill!'],
  plateosaurus: ['I didn\'t expect that long neck on a dinosaur with two walking legs.'],
  argentinosaurus: ['I had to lean back to see the head!'],
  liopleurodon: ['Those flippers look strong enough to fly underwater.'],
  dunkleosteus: ['It looks like a fish in a suit of armor.'],
  red_fox: ['There was a flash of white on the end of its tail!'],
  painted_dog: ['I can tell the dogs apart by their patches.'],
  raccoon: ['Those little hands look a lot like mine.'],
  tapir: ['I saw that little trunk poking up out of the pond.'],
  alpaca: ['That alpaca has the fluffiest head.'],
  crowned_crane: ['That bird has a crown made of sunshine!'],
  cassowary: ['That blue neck really stands out in the leaves.'],
  fennec: ['Can you imagine hearing with ears that big?'],
  aardvark: ['A nose like a pig and ears like a rabbit.'],
  whale_shark: ['I lost count of the spots on that giant fish.'],
  narwhal: ['It really does look like a unicorn of the sea.'],
  manatee: ['That big paddle tail just pushed it past the glass.'],
  sawfish: ['That saw has teeth all the way down both sides!'],
  marlin: ['Look at the blue stripes on its sides.'],
  eagle_ray: ['It is flying right under the water.'],
  humpback: ['I could listen to that whale song all day.'],
  ribbon_seal: ['It has a white necklace and two little bracelets.'],
  carnotaurus: ['Two bull horns and those tiny arms!'],
  styracosaurus: ['That spiky frill looks like a huge sunburst.'],
  pachycephalosaurus: ['Its head looks like a crash helmet.'],
  kentrosaurus: ['Those spikes go all the way down the tail.'],
  dilophosaurus: ['The two crests look so bright in the sun.'],
  amargasaurus: ['How does it sleep with all those spines?'],
  mosasaurus: ['Those flippers belong to a giant lizard.'],
  megalodon: ['One of its teeth would fill my whole hand!'],
  lion: ['Look at that lion! He is the king!', 'Those lions sleep twenty hours a day. I am jealous.', 'Here, kitty, kitty, kitty!'], tiger: ['Look at those stripes!', 'That tiger is looking at me like I am lunch.'],
  elephant: ['Wow, look at the size of that elephant!', 'Do elephants really never forget? Hi, remember me!'], giraffe: ['That giraffe could look into my bedroom window. On the second floor!', 'How long is that neck? Wow!'],
  zebra: ['Is it black with white stripes, or white with black stripes?', 'It looks like a horse in pajamas!'], hippo: ['That hippo has the biggest mouth I have ever seen!', 'The hippo is just floating there. What a life.'], white_rhino: ['That rhino is built like a tank!'],
  cheetah: ['That cheetah could beat our car!'], gorilla: ['That gorilla looked at me, and I think we are friends now.', 'He has hands just like mine! Only much bigger.'], chimpanzee: ['The chimps are making faces at us! Make one back!'], orangutan: ['Look at that long orange hair!'],
  giant_panda: ['A panda! A real panda! I am going to cry!', 'All it does is eat and sit. That is my dream job.'], red_panda: ['It looks like a fox and a teddy bear had a baby!'], brown_bear: ['That bear is huge!', 'Do you think it likes honey?'], black_bear: ['The bear is scratching its back on a tree!'],
  polar_bear: ['Look at those paws! They are as big as my head!'], penguin: ['The penguins walk just like Grandpa!', 'Look, they are all dressed up for a party!'], emperor_penguin: ['Those are the biggest penguins I have ever seen!'], flamingo: ['Why are they so pink?', 'How do they not fall over on one leg?'], ostrich: ['That bird is taller than Dad!'], peafowl: ['Look at that tail! So many colors!'],
  kangaroo: ['Boing! Boing! Boing!', 'Is there a baby in that pouch?'], camel: ['One hump or two? I always mix them up.', 'I think that camel is about to spit!'], gray_wolf: ['Awooo! Come on, everybody do it! Awooo!'], meerkat: ['They all stood up at the same time!'], lemur: ['Look at those stripy tails!'],
  crocodile: ['Is that a log? That is not a log!'], komodo_dragon: ['It is a real dragon! It just does not breathe fire.'], giant_tortoise: ['Come on, tortoise! You can do it! One more step!'], snow_leopard: ['It is so fluffy!'], capybara: ['It is a giant guinea pig!'], giant_anteater: ['Where does the nose stop and the anteater start?'], bison: ['That thing is like a truck with fur!'], moose: ['How does it hold up those antlers?'],
  dolphin: ['The dolphin smiled at me!', 'Look how high it jumps!'], orca: ['That orca is as big as a bus!'], beluga: ['It looks like it is laughing!'], sea_lion: ['Arf! Arf! Arf! It answered me!'], sea_otter: ['They are holding hands! I cannot take it, it is too cute!'], walrus: ['Look at those teeth! And that mustache!'],
  great_white: ['I am so glad there is glass.', 'So many teeth!'], hammerhead: ['Why is its head like that?'], reef_shark: ['Sharks! I can hear the scary music already.'], sea_turtle: ['The turtle is flying! Underwater!'], manta_ray: ['It is like a giant underwater bird!'], octopus: ['It just changed color! Did you see that?'],
  mammoth: ['It is an elephant with a winter coat!'], smilodon: ['Look at those teeth! How does it eat soup?'], dodo: ['The dodo is back!'], tyrannosaurus: ['Big teeth, tiny arms! It cannot even clap!', 'Is that fence strong enough? Are we sure?'], velociraptor: ['Do not turn your back on those raptors!'],
  triceratops: ['Three horns! I counted!'], stegosaurus: ['Look at the plates on its back!'], brachiosaurus: ['Its head is up in the clouds!'], diplodocus: ['How long is that tail? It just keeps going!'], ankylosaurus: ['That tail could smash a car!'],
};
/** And about one shop or house. */
const AT: Partial<Record<BuildingId, string[]>> = {
  whale_watch:['We watched for a fluke through the telescopes!'],
  predator_hide:['We had to keep really quiet in the hide.'],
  manta_gliders:['My ray swept up over the waves!','We could see the whole reef from our glider!'],
  coconut_cafe:['Cold coconut water and fresh mango. Can we come back tomorrow?'],
  balloon_safari: ['I could see over the trees from our balloon!'],
  panda_buns: ['I ate the little chocolate ears first.'],
  track_lab: ['Now I know which way that bird was walking!'],
  firefly_glade: ['We tried to count the fireflies. They kept moving!'],
  orchard_cart:['The cold melon was just right.'], refill_station:['Full bottles for the long walk!'],
  wildlife_studio:['They drew the animal we just saw!','That print is going right above my bed.'],
  ranger_club:['We guessed the animal from its shadow!','Can we play the animal quiz again?'],
  valley_market:['I could smell the corn cakes from the path!','Everyone got a seat together.'],
  spring_washrooms:['Bottles full again. Let’s see the other side!'],
  orchid_court:['It’s so quiet under the flowers.','I can see the garden reflected in the pool.'],
  cloud_glasshouse:['The mist felt like a little rain cloud.','I never knew there were so many kinds of leaves.'],
  tide_lab:['We put the animals back on the shore map!'],
  cedar_terrace:['Hot soup, fresh bread and a quiet table outside.'],
  steppe_kitchen:['Hot empanadas and cold juice. Just what we needed.'],
  coral_nursery:['A piece that small can grow into a whole coral colony!'],
  fossil_gallery:['Those ribs are as long as my arm!'], trail_lodge:['All set for the next part of the trail.'],
  forest_table:['We could smell the cedar from our picnic table.'], quiet_garden:['We watched a dragonfly land on a lily pad.'],
  swan_lake: ['We pedaled right around the island!'], bee_flight: ['We went up so high in the yellow bee!'],
  bat_cave: ['I saw a bat hanging upside down!'], nursery: ['I never knew an egg could be so big!'],
  pan_mine: ['There was a little crystal in my pan!'], encounter: ['I learned how the zoo gets lunch ready for so many animals.'],
  taco_truck: ['The salsa had quite a kick!'], noodle_house: ['That bowl of noodles really warmed me up.'],
  fish_chips: ['I could eat those crispy fries all day!'], smoothie: ['Cold fruit and ice. Just what I needed.'],
  safari_hats: ['This brim keeps the sun off my nose.'], umbrella_cart: ['Now we can stay dry!'],
  wildlife_express: ['All aboard! Our little train went right around the mountain.', 'We waved to everyone from the little red train!'],
  petting_farm: ['A little goat ate right out of my hand!', 'The goats tickled my fingers!'],
  cotton_candy: ['My tongue is pink from the cotton candy!'], fossil_store: ['A dinosaur tooth to put on my desk!'],
  ferris_wheel: ['I saw the whole zoo from the top!', 'I spotted our car from up there!'],
  turtle_twirl: ['My turtle went the fastest!', 'That turtle can really spin!'],
  playground: ['I went down the slide backwards!', 'We crossed the rope bridge ten times.'],
  splash_pad: ['I made it all the way through with only one wet sock!', 'The sprinklers got me!'],
  fossil_pit: ['I dug up a tooth bigger than my hand!', 'I want to dig up dinosaurs when I grow up.'],
  butterfly_dome: ['A butterfly landed on my nose!', 'How do they fold those wings up so small?'],
  reef_tunnel: ['A school of fish swam right over us!'], touch_pool: ['That sea star felt so bumpy!'],
  pizza_stand: ['Look how far the cheese stretches!'], coffee: ['Hot cocoa with tiny marshmallows. Perfect!'],
  lemonade: ['That was sour! Can I have some more?'], pretzel_cart: ['I saved the salty bit for last!'],
  rainforest_cafe: ['We had lunch in the jungle!'], photo_booth: ['Four photos and we blinked in every one.'],
  face_paint: ['Look at my tiger stripes! Roar!'], gazebo: ['A little shade was just what we needed.'],
  family_room: ['Room for the stroller at last.'],
  snack_kiosk: ['That was a great hot dog!', 'Extra mustard, please!'], popcorn_cart: ['Popcorn! I love popcorn!'], ice_cream_cart: ['Quick, lick it before it melts!', 'Two scoops! Best day ever!'], cafeteria: ['A burger, fries and a view of the animals. Perfect!'],
  insect_house: ['Ewww! Cool! Ewww!', 'That beetle was as big as my hand!'], reptile_house: ['That snake was longer than our car!', 'I touched a snake, and it was not slimy at all!'], aviary: ['A parrot sat right on my head!', 'So many colors! And so much noise!'], primate_house: ['A monkey stole my hat, and then it wore it!', 'The monkeys never stop playing!'],
};
/** For which remarks those stand in. */
const NATTER: ReadonlySet<string> = new Set(['saw', 'favourite', 'marvel']), TREAT: ReadonlySet<string> = new Set(['meal', 'house', 'ride', 'drink', 'taught', 'souvenir', 'bench', 'relief']);
export type Cause = keyof typeof CAUSES;
const defs: Record<Cause, CauseDef> = CAUSES;

/* ------------------------------------------------------------------ wording */
/** Exhibits still carrying the name the zoo gave them are spoken of plainly: "the zebra exhibit". */
function spokenPlace(s: Sim, exhibit: number): string {
  const e = s.d.byId.exhibit(exhibit);
  if (!e) return 'the next exhibit';
  if (PLAIN.test(e.name)) return e.tank ? 'the tank' : 'the exhibit';
  const auto = autoName(e.name);
  return auto ? `the ${spoken(auto)[0]} ${e.tank ? 'tank' : 'exhibit'}` : e.name;
}
export const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export { price as money } from '../core/money.ts';
import { price as money } from '../core/money.ts';

function word(s: Sim, token: string, a: About): string {
  switch (token) {
    case 'plural': return a.species ? spoken(a.species)[1] : 'animals';
    case 'species': return a.species ? spoken(a.species)[0] : 'animal';
    case 'cub': return a.species ? youngWord(a.species) : 'baby';
    case 'a': return withA(a.species ? spoken(a.species)[0] : 'animal');
    case 'place': return spokenPlace(s, a.exhibit ?? 0);
    case 'shop': return a.building ? BUILDINGS[a.building].name.toLowerCase() : 'stand';
    case 'price': return money(a.price ?? 0);
    case 'n': return String(a.n ?? 0);
    case 'staff': return a.staff ?? 'the tour guide';
    case 'gripe': return a.gripe ?? 'everything';
    default: return '';
  }
}
export function fill(s: Sim, template: string, a: About): string {
  return template.replace(/\{(\w+)\}/g, (_, t: string) => {
    const low = t.charAt(0).toLowerCase() + t.slice(1), out = word(s, low, a);
    return t === low ? out : upper(out);
  });
}

/** Who in the party speaks up. */
export function voiceOf(s: Sim, g: GuestGroup): Voice {
  let kids = 0, seniors = 0;
  for (const m of g.members) { if (m.kind === 'child') kids++; else if (m.kind === 'senior') seniors++; }
  if (kids) return chance(s.state, 0.42) ? 'child' : seniors === g.members.length - kids ? 'senior' : 'parent';
  if (seniors) return 'senior';
  return g.members.length === 1 ? 'solo' : g.members.length === 2 ? 'couple' : 'solo';
}

export function phrase(s: Sim, cause: Cause, voice: Voice, about: About): string {
  const d = defs[cause], own = d[voice], extra = NATTER.has(cause) && about.species ? ABOUT[about.species] : TREAT.has(cause) && about.building ? AT[about.building] : undefined;
  // A voice with its own lines uses them most of the time, so parties sound like themselves.
  const lines = extra && (cause === 'ride' || cause === 'drink' || cause === 'souvenir' || chance(s.state, 0.5)) ? extra : own && chance(s.state, 0.7) ? own : d.any;
  // Keep the same random draws when a player changes a name.
  const line = pick(s.state, lines);
  const a = about.animal && s.d.byId.animal(about.animal);
  if (a && a.named) {
    const who = a.name, kind = spoken(a.species)[0];
    if (cause === 'sponsor') return `We sponsored ${who} the ${kind}!`;
    if (cause === 'favourite') return `There’s ${who}! My favorite ${kind}!`;
    if (cause === 'feeding') return `We saw ${who} come over for lunch!`;
    if (cause === 'saw') return voice === 'child' ? `Hi, ${who}! Over here!` : `Look at ${who} the ${kind}!`;
  }
  return fill(s, line, about);
}
export const toneOf = (c: Cause): Tone => defs[c].tone;
export const summary = (s: Sim, c: Cause, a: About) => fill(s, defs[c].sum, a);
export const gripeOf = (s: Sim, c: Cause, a: About): string | null => { const g = defs[c].gripe; return g ? fill(s, g, a) : null; };
/** Remarks about the same subject count together in the reports panel. */
export const subject = (c: Cause, a: About): string => {
  const t = defs[c].sum;
  return c + (/\{(plural|species|a)\}/i.test(t) ? ':' + (a.species ?? '') : '') + (/\{place\}/i.test(t) ? '@' + (a.exhibit ?? 0) : '') + (/\{shop\}/i.test(t) ? '#' + (a.building ?? '') : '') + (/\{gripe\}/i.test(t) ? '!' + (a.gripe ?? '') : '');
};
/** Every template, for tests and for proofreading. */
export function allLines(): { cause: Cause; voice: Voice | 'any'; text: string }[] {
  const out: { cause: Cause; voice: Voice | 'any'; text: string }[] = [];
  for (const cause of Object.keys(CAUSES) as Cause[]) for (const voice of ['any', 'child', 'parent', 'senior', 'couple', 'solo'] as const) for (const text of defs[cause][voice] ?? []) out.push({ cause, voice, text });
  for (const l of Object.values(ABOUT)) for (const text of l ?? []) out.push({ cause: 'saw', voice: 'any', text });
  for (const l of Object.values(AT)) for (const text of l ?? []) out.push({ cause: 'house', voice: 'any', text });
  return out;
}
