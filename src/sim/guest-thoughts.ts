// What visitors say. Every line names its cause, so a complaint is also an instruction.
import type { BuildingId, GuestGroup, Sim, SpeciesId } from '../core/types.ts';
import { BUILDINGS } from '../content/index.ts';
import { chance, pick } from '../core/rng.ts';
import { withA } from './animal-names.ts';

export type Voice = 'child' | 'parent' | 'senior' | 'couple' | 'solo';
export type Tone = -1 | 0 | 1;
/** What a remark is about. Whatever is set here can be named in the text. */
export interface About { species?: SpeciesId; exhibit?: number; building?: BuildingId; price?: number; n?: number; staff?: string; gripe?: string }
interface CauseDef { tone: Tone; sum: string; gripe?: string; any: string[]; child?: string[]; parent?: string[]; senior?: string[]; couple?: string[]; solo?: string[] }

/* Tokens: {plural} {species} {a} (a or an, with the species), {place} an exhibit's name, {shop} a building, {price}, {n}, {staff},
 * {gripe}. A capital first letter in the token capitalises the result.
 * `sum` is the line in the reports panel. `gripe` is a singular noun phrase: "{Gripe} was not" follows it. */
export const CAUSES = {
  /* ---- animals, happily */
  saw: { tone: 1, sum: 'Good view of the {plural}', any: ['The {plural} came right out where we could see them.', 'Stand still long enough and you can watch {a} make up its mind.'],
    child: ['The {species} looked at me. Right at me!', 'That is the best {species} I ever saw. It is also the only one.'], parent: ['The {plural} bought us ten quiet minutes. Worth the ticket.'],
    senior: ['I remember cages, before the war. This is better for the {plural}, and for me.'], couple: ['A clear view of the {plural}, and no hats in the way.'], solo: ['Two clean frames of the {plural}. The rest of the roll can wait.'] },
  marvel: { tone: 1, sum: 'Astonished by a living {species}', any: ['That is a living {species}. Nobody in line said a word for a full minute.', 'It says living {species} on the sign. We read the sign twice.'], child: ['It is a real {species}! A real one! It is breathing!'],
    parent: ['We told the children they had missed the {plural}. We have been corrected.'], senior: ['I was taught that the {species} was gone for good. It seems my schoolbooks need work.'],
    couple: ['We have both seen {a} now, and nobody at work is going to believe either of us.'], solo: ['I took one picture of the {species}, then I put the camera down and looked.'] },
  baby: { tone: 1, sum: 'Charmed by the young {species}', any: ['There is a young one in with the {plural}. Nobody is moving along.', 'They have a small {species} in there, and the crowd has gone soft.'], child: ['The baby {species} follows the big one everywhere!'],
    parent: ['One look at the young {species} and we lost half an hour.'], senior: ['A young {species}. They must be doing something right here.'], couple: ['We came for the big animals and stayed for the small {species}.'] },
  favourite: { tone: 1, sum: 'Came for the {plural} and saw them', any: ['The {plural} alone were worth the trip.', 'We came to see the {plural}, and the {plural} came to be seen.', 'It was a long drive for the {plural}. Nobody is asking for the time back.'], child: ['They have {plural}! I told you they had {plural}!', 'I am going to be {a} when I grow up!'],
    parent: ['We crossed the whole place for the {plural}. Nobody regrets it yet.', 'The children asked for {plural} all the way here. They have stopped asking.'], senior: ['I have wanted to see {a} since I first had a library card.', 'I came for the {plural}. Anything else today is extra.'], couple: ['One of us said {plural}, and here are the {plural}.', 'We agreed on the {plural} at breakfast, and we were right.'] },
  dinner: { tone: 1, sum: 'Caught the {plural} at mealtime', any: ['We caught the {plural} at mealtime. Better table manners than ours.', 'The {species} ate with its back to us. We did not take it personally.'], child: ['The {species} eats exactly like my brother!'],
    parent: ['The {species} finished everything it was given. I pointed this out to the children.'] },
  play: { tone: 1, sum: 'The {plural} had something to do', any: ['Somebody gave the {plural} something to do, and they are doing it.'], child: ['The {species} is playing! It has its own toys!'], senior: ['{A} with a hobby. Good for it.'],
    couple: ['We watched the {species} at its games longer than we have ever stuck with ours.'] },
  swim: { tone: 1, sum: 'Watched the {plural} swim', any: ['We watched the {plural} swim until we forgot what we came in for.'], child: ['The {species} swam straight at me and turned at the last second!'], senior: ['The {plural} make swimming look like a good idea again.'] },
  asleep: { tone: 0, sum: 'The {plural} were asleep', any: ['The {species} is asleep. We watched it sleep for a while.'], parent: ['The {species} is having a nap. I asked the children to take note.'], child: ['Is the {species} asleep or is it pretending? I pretend.'],
    senior: ['The {species} sleeps better than I do.'] },
  home: { tone: 1, sum: '{Place} looks like a proper home', any: ['The {plural} at {place} look as if they chose the spot themselves.'], parent: ['The children asked if the {plural} want to go home. I said I think they are home.'],
    senior: ['The {plural} have somewhere to be left alone. About time somebody thought of it.'], couple: ['We would live at {place}, given the choice.'] },
  rare: { tone: 1, sum: 'Learned how few {plural} are left', any: ['There are not many {plural} left, the sign says. We stood a while longer.', 'The sign gives the number of {plural} left. It is a small number.'], child: ['The sign says there are not enough {plural}. How many is enough?'],
    senior: ['I expect the {plural} thought they had plenty of time too.'], parent: ['We had a serious talk about the {plural} on the way past. It went better than I expected.'] },
  many: { tone: 1, sum: 'Plenty of different animals', any: ['That makes {n} kinds of animal today. We are keeping a list.'], child: ['I have seen {n} kinds of animal and I am not done!'], senior: ['{n} species. I had to start writing them down.'],
    couple: ['{n} kinds of animal so far, and we still agree on which way to turn.'] },
  /* ---- animals, unhappily */
  hiding: { tone: -1, sum: 'The {plural} stayed out of sight', gripe: 'the search for the {plural}', any: ['The sign says {plural}. The bushes say otherwise.', 'Somewhere in there is {a}. We took it on trust.'], child: ['I counted zero {plural}. I counted twice.'],
    parent: ['We promised {plural}. We are now explaining {plural}.'], senior: ['The {species} has the right idea. Stay in until the crowd goes.'], couple: ['Something moved. We have agreed to call it {a}.'] },
  blocked: { tone: -1, sum: 'Could not see into {place}', gripe: 'the view at {place}', any: ['There is {a} behind all that. We have it on good authority.', 'The fence at {place} has a better view than we do.'], child: ['All I can see is the fence. Lift me up.'],
    parent: ['I have lifted every child in turn at {place}. None of them saw the {plural} either.'], couple: ['We took a fine picture of whatever is in front of the {plural}.'], senior: ['My eyes are not what they were, but the thing at {place} is a wall.'] },
  distant: { tone: -1, sum: 'The {plural} were too far off to see', gripe: 'the distance to the {plural}', any: ['The {plural} are a long way off. We admired some dots.'], child: ['Is that {a} or a rock? It is very small.'],
    parent: ['The {plural} stayed at the far end, and the far end is very far.'], senior: ['They have given the {plural} plenty of room, and put us at the wrong end of it.'], couple: ['We should have brought field glasses for the {plural}. Do they rent them?'] },
  empty: { tone: -1, sum: '{Place} has no animals in it', gripe: 'the vacancy at {place}', any: ['{Place} is a very well kept piece of empty ground.'], child: ['Where did the animals in {place} go?'], parent: ['Nobody home at {place}. The children gave it a full minute.'],
    senior: ['At my age I can look at an empty lot for nothing. {Place} is an empty lot.'] },
  pacing: { tone: -1, sum: 'Upset by a pacing {species}', gripe: 'that pacing {species}', any: ['The {species} keeps walking the same line along the fence. It is hard to watch.'], child: ['Why does the {species} keep walking in the same place?'],
    parent: ['My youngest asked if the {species} was lost. I did not have a good answer.'], senior: ['That {species} has worn a track. They do that when they want to be elsewhere.'], couple: ['We watched the {species} pace and stopped talking for a bit.'] },
  uneasy: { tone: -1, sum: 'The {plural} looked frightened', gripe: 'the look on that {species}', any: ['The {species} watched us the whole time, and not in a friendly way.', 'We leaned on the rail and the {species} backed into the fence. We stopped leaning.'], child: ['The {species} is scared. I was being quiet!'],
    parent: ['We took the children back a few steps. The {species} did not believe us.'], senior: ['Too many of us, and too close. In its place I would be nervous too.'], couple: ['We whispered. The {species} heard us anyway.'] },
  sick: { tone: -1, sum: 'Worried about a sick {species}', gripe: 'the state of that {species}', any: ['That {species} does not look well. Has anybody told the vet?'], child: ['The {species} needs a blanket and some ginger ale.'],
    senior: ['I kept livestock. That {species} wants a doctor today, not Monday.'], parent: ['We told the children the {species} has a cold. We hope it has a cold.'] },
  cramped: { tone: -1, sum: '{Place} is a poor home for {plural}', gripe: 'the way the {plural} live', any: ['That is not much of a home for {a}.'], child: ['The {species} should have a better yard. It can have part of ours.'],
    senior: ['They have not given the {plural} much to live on at {place}.'], couple: ['We felt we owed the {species} an apology.'], solo: ['I put the camera away at {place}. The {plural} did not look like a picture.'] },
  dirty: { tone: -1, sum: '{Place} needs cleaning', gripe: 'the smell at {place}', any: ['Nobody has cleaned up {place} lately.', 'You could find {place} with your eyes shut.'], child: ['It smells in {place}. It smells out here too.'], parent: ['We held our breath past {place}. The small ones did not think to.'],
    senior: ['I grew up on a farm. {Place} would not have passed.'] },
  packed: { tone: -1, sum: '{Place} was too crowded', gripe: 'the crush at {place}', any: ['{Place} was packed. We saw a great many hats.'], child: ['I went to see {place} and I saw backs.'], parent: ['I held one child up at {place}, then the other, then gave up.'],
    senior: ['I was elbowed at {place} by somebody half my age and twice my width.'] },
  /* ---- comfort */
  hungry: { tone: -1, sum: 'Nowhere to buy food', gripe: 'the lack of anything to eat', any: ['There is nothing to eat in this zoo unless you are an animal.', 'We would have stayed for lunch, if there were any.'], child: ['The animals get lunch. When do we get lunch?'], parent: ['Somebody should sell sandwiches here. I would take five.'],
    senior: ['I would pay a fair price for a hot dog, if anyone were selling one.'], couple: ['We have shared our last peppermint. There is no food stand on the map.'] },
  thirsty: { tone: -1, sum: 'Nowhere to get a drink', gripe: 'the lack of a drink', any: ['Not a soda or a drinking fountain in sight.', 'We are dry as chalk, and nobody here is selling anything wet.'], child: ['My tongue is stuck to my mouth and there is no soda.'], parent: ['All this walking and no place to get the children a drink.'],
    senior: ['They water the animals. They might water the visitors.'] },
  restroom: { tone: -1, sum: 'Could not find a restroom', gripe: 'the hunt for a restroom', any: ['We have found every animal in the place and no restroom.', 'There is no restroom that we can find, and we have looked with some energy.'], child: ['I need a restroom. I needed one before.'], parent: ['The children need a restroom. So does the zoo.'],
    senior: ['A person my age plans the day around restrooms. I cannot plan around none.'], couple: ['We are looking for a restroom, quickly, and not discussing it.'] },
  nobench: { tone: -1, sum: 'Nowhere to sit down', gripe: 'the lack of a bench', any: ['Our feet gave out before the zoo did. Is there a bench?'], child: ['Carry me. There is no bench and my legs are broken.'], parent: ['One child, three coats and a bag, and no bench to put them on.'],
    senior: ['I would look at anything for ten minutes if I could do it from a bench.'] },
  line: { tone: -1, sum: 'The line at the {shop} is too long', gripe: 'the line at the {shop}', any: ['The line at the {shop} has not moved in some time. Neither have we.', 'The {shop} could use a second window. We had time to think about it.'], child: ['I was shorter when we got in line at the {shop}.'],
    parent: ['We gave up on the {shop}. The line was longer than the children\'s patience.'], senior: ['I have stood in shorter lines for rationed sugar than for the {shop}.'], couple: ['We had a full conversation in line at the {shop}. Then we had it again and left.'] },
  pricey: { tone: -1, sum: 'The {shop} charges too much', gripe: 'the price of everything at the {shop}', any: ['{Price} at the {shop}. We put our hands back in our pockets.'], child: ['Dad says {price} at the {shop} is highway robbery. Where is the highway?'],
    parent: ['{Price} each at the {shop}, times the whole family. No.'], senior: ['{Price} at the {shop}. I remember when that came with a chair.'], couple: ['At {price}, the {shop} can keep it.'] },
  bargain: { tone: 1, sum: 'Good value at the {shop}', any: ['Only {price} at the {shop}. We read the sign twice and bought before they noticed.'], parent: ['At {price} the {shop} got all of us.'], senior: ['{Price} at the {shop}. An honest price. I had forgotten them.'] },
  meal: { tone: 1, sum: 'Fed well at the {shop}', any: ['Everything tastes better after a mile of zoo. Credit to the {shop}.', 'We ate at the {shop}, and nobody left any.'], child: ['I had a whole one from the {shop} myself and I feel fine!'], parent: ['We stopped at the {shop}. Twelve minutes of peace.'],
    senior: ['The {shop} is quick and nobody there calls me dear.'], couple: ['We split one at the {shop} and then went back for the other half.'] },
  drink: { tone: 1, sum: 'A cold drink at the {shop}', any: ['Something cold from the {shop}. The day is back on course.', 'One cold drink from the {shop} and we are good for another mile.'], child: ['I got it from the {shop} and it came with a straw and I still have the straw!'], senior: ['A cold soda from the {shop}, and a minute to drink it in.'] },
  water: { tone: 1, sum: 'Glad of the drinking fountains', any: ['A drinking fountain, free, where you want one. Somebody here thought about people.'], child: ['The drinking fountain got me in the eye. I went back!'], parent: ['A drinking fountain. That is one soda we did not have to argue about.'] },
  relief: { tone: 1, sum: 'Restrooms where they were needed', any: ['Clean restrooms. You notice when you have walked a while.'], parent: ['A restroom exactly where we needed one. Somebody here has children.'], senior: ['The restroom was where the sign said it would be. You would be surprised how rare that is.'] },
  bench: { tone: 1, sum: 'Benches in the right places', any: ['A bench in the right place is worth two attractions.'], senior: ['I have found a bench, and I like this zoo a good deal more.'], couple: ['We took the bench and let the crowd do the walking.'], parent: ['Everybody on the bench. Nobody touch anybody for five minutes.'] },
  aid: { tone: 1, sum: 'Looked after at first aid', any: ['First aid gave us a chair, a glass of water and no fuss.'], parent: ['One skinned knee, one bandage, one very brave story. First aid was kind about it.'] },
  litter: { tone: -1, sum: 'Litter on the paths', gripe: 'the litter', any: ['There are wrappers all over this path. Whose job is that?'], child: ['I found eleven paper cups on the path. Do I win?'], parent: ['We are teaching the children not to litter. This path is teaching them otherwise.'],
    senior: ['A broom costs two dollars. I will lend them mine for these paths.'] },
  fullbin: { tone: -1, sum: 'Litter bins are full', gripe: 'the state of the bins', any: ['The bin is full, so people have started on the ground around it.'], senior: ['I carried this wrapper to a bin and the bin declined it.'] },
  scenery: { tone: 1, sum: 'Handsome grounds', any: ['Somebody planted this walk with care. It shows.', 'Whoever laid out this walk has a good eye.'], child: ['This part looks like the front of a calendar.'], senior: ['Good planting, properly edged. I stopped for the flowers in a zoo.'], couple: ['We took the walk through the planting slowly, on purpose.'] },
  bare: { tone: -1, sum: 'The walks are bare', gripe: 'the lack of anything green', any: ['Path, fence, path, fence. A tree would not hurt.'], senior: ['No shade on this walk. A tree takes twenty years, so I would start today.'], couple: ['It is a long plain walk between animals. Some flowers would help it along.'] },
  /* ---- extras */
  souvenir: { tone: 1, sum: 'Souvenirs worth carrying home', any: ['Postcards from the {shop}. Half of them will even get mailed.'], child: ['I got a plush one at the {shop} and I already named it!'], parent: ['One pennant, one plush, no arguments. The {shop} did well out of us.'],
    senior: ['I bought the grandchildren something at the {shop}. I bought myself something too.'], couple: ['We bought one postcard at the {shop} and argued over who to send it to.'] },
  balloon: { tone: 1, sum: 'Balloons were a success', any: ['We seem to own a balloon now.'], child: ['My balloon is the tallest one!'], parent: ['One balloon, tied to one wrist, with a good knot.'] },
  ride: { tone: 1, sum: 'The carousel was a treat', any: ['Every animal on the carousel holds still for its picture. I see the appeal.'], child: ['I rode the carousel and I am going to ride it again!'], parent: ['The carousel stopped. The children have not.'],
    senior: ['I rode the carousel. I will thank you not to mention it.'], couple: ['Two animals, side by side, on the carousel. One of us got the good one.'] },
  taught: { tone: 1, sum: 'Learned something at the {shop}', any: ['We learned more in the {shop} than in a month of evenings with the set on.'], child: ['I touched a real skull at the {shop}!'], parent: ['The {shop} answered the question I have been dodging since breakfast.'],
    senior: ['I went into the {shop} to sit down and came out knowing something.'] },
  directions: { tone: 1, sum: 'Helped by the information booth', any: ['The information booth gave us a map and, better, an opinion on where to start.'], senior: ['The young man at the information booth drew me an arrow. I followed it. It was right.'], parent: ['The information booth told us which animals were awake. That is the only fact we needed.'] },
  theater: { tone: 1, sum: 'Good talk at the theater', any: ['The keeper talk was all facts and no hoops. The seats were full.'], child: ['The keeper answered my question in front of everybody!'], senior: ['The keeper at the theater spoke so the back row could hear. A dying art.'] },
  talk: { tone: 1, sum: 'Educator talks about the {plural}', any: ['{Staff} gave a talk about the {plural}. Nobody left early.'], child: ['I asked {staff} a question about the {plural} and it was a good question!'], parent: ['{Staff} answered nine questions about {plural} from one child. I counted.'],
    senior: ['{Staff} knows the {plural} and does not talk down to anyone.'] },
  blind: { tone: 1, sum: 'The viewing blind works', any: ['From inside the blind, the {plural} had no idea we were there.'], child: ['We were spies in the blind and the {plural} never knew!'], senior: ['We stood in the dark and whispered and saw the {plural} as they are.'],
    couple: ['The blind is the best place here to watch {plural}. We nearly did not tell anyone.'] },
  deck: { tone: 1, sum: 'The overlook deck is worth the stairs', any: ['From the deck you see over the planting and right down to the {plural}.'], child: ['I could see everything from the deck! I could see our car!'], senior: ['There are stairs up to the deck. The {plural} are worth the stairs.'] },
  gave: { tone: 1, sum: 'Left money in the box at {place}', any: ['We put something in the box at {place}. They will spend it better than we would.', 'We left a little in the box at {place}. It seemed the least we could do.'], child: ['I gave my own nickel to the {plural}.'], senior: ['A little something in the box at {place}. I like to see things looked after.'] },
  /* ---- the gate, and going home */
  gate_no: { tone: -1, sum: 'Turned away by the admission price', any: ['{Price} to get in. We will go and look at squirrels.'], child: ['It costs {price}, so we drove all this way to look at a gate.'], parent: ['{Price} a head, and we have brought all the heads.'],
    senior: ['{Price} at the gate. I have owned cars with less in them.'], couple: ['{Price} each. There is a picture downtown for half that, and it is about animals.'] },
  gate_dear: { tone: -1, sum: 'Admission feels steep', gripe: 'the price of admission', any: ['{Price} each at the gate. These had better be good animals.'], parent: ['After {price} a head at the gate, the children are sharing one soda.'], senior: ['{Price} to come in. I intend to look at everything twice.'] },
  gate_fair: { tone: 1, sum: 'Admission is a bargain', any: ['Only {price} at the gate. We keep waiting for the catch.'], parent: ['{Price} a head. Cheaper than a movie, and they get to run.'], senior: ['{Price} at the gate. I would have paid more, and I do not say that.'] },
  scare: { tone: -1, sum: '{A} got loose', gripe: 'the loose {species}', any: ['There is {a} on the path. There should not be {a} on the path.', 'A loose {species} has the right of way. We gave it.'], child: ['The {species} got out! It went that way!'], parent: ['{A} is loose. Children, walk. Walk faster than that.'],
    senior: ['I have now met a loose {species}. I did not need to.'], couple: ['We came to see {a}. Not socially.'] },
  noanimals: { tone: -1, sum: 'No animals to look at', gripe: 'the absence of animals', any: ['It is a zoo in every respect except the animals.'], child: ['Where are the animals?'], parent: ['The children have been promised animals since Tuesday. There are no animals.'],
    senior: ['I have walked around an empty zoo. It was good exercise.'] },
  small: { tone: -1, sum: 'Not enough animals to fill a visit', gripe: 'the shortage of animals', any: ['We have seen the whole zoo. It did not take long.'], child: ['Is that all the animals?'], parent: ['We saw every animal here before anyone asked for a snack. That has never happened.'],
    senior: ['A nice start. I look forward to the rest of the zoo.'] },
  cutoff: { tone: -1, sum: 'No way to reach {place}', gripe: 'the missing path to {place}', any: ['There is no path to {place}. We can see it from here, more or less.', 'We can see {place} and we cannot get to it. Somebody owes it a path.'], parent: ['The path stops well short of {place}. The children did not want to.'], senior: ['There is no way around to {place}. I asked.'] },
  stranded: { tone: -1, sum: 'The path to the gate is broken', any: ['Somebody has taken up the path back to the gate. We are crossing the grass.'], parent: ['The path to the gate is gone. I have told the children this is an expedition.'] },
  bye_good: { tone: 1, sum: 'Went home happy', any: ['A full day at the zoo and nobody cried. We would come back.', 'We have sore feet and no complaints.', 'We will be talking about this one through supper.'], child: ['Can we come back tomorrow? Can we come back Sunday?', 'I did not want to leave. I want that written down.'], parent: ['Two asleep before the parking lot. A complete success.', 'Nobody got lost, and nobody asked when we were leaving.'], senior: ['Good animals, good walks. I will tell the others.', 'I have been to a good many zoos. I would come back to this one.'],
    couple: ['We stayed longer than we meant to. That is the review.', 'We had plans for this evening. We have decided to be late.'], solo: ['I came for an hour. It has been rather more than an hour.', 'I brought a book and never opened it.'] },
  bye_done: { tone: 0, sum: 'Saw what they came to see', any: ['That will do for one visit.', 'Well, we have been to the zoo.', 'We saw most of it. The rest will keep.'], parent: ['Everybody has had a turn at the front. Home.'], senior: ['A reasonable afternoon.', 'It was all right. I have had worse Saturdays.'] },
  bye_bad: { tone: -1, sum: 'Left early: {gripe}', any: ['We are leaving early. Put it down to {gripe}.', 'We are off. The reason is {gripe}.'], parent: ['We are going home. The children voted, and {gripe} decided it.'], senior: ['I came with an open mind. {Gripe} closed it.'], couple: ['Most of the day was fine. {Gripe} was not. We are off.'],
    child: ['We are going home because of {gripe}. I was not even the one who said it.'] },
  bye_tired: { tone: 0, sum: 'Left because they were tired', any: ['Our feet have voted. We are going home.'], child: ['I am not tired. I am only lying down.'], parent: ['One child asleep, one complaining. Time to go home and swap them.'], senior: ['That is my walking done until Thursday.'] },
  bye_broke: { tone: 0, sum: 'Left when the money ran out', any: ['We have spent what we brought. Time to go.'], child: ['I have one penny left and nobody here sells anything for a penny.'], parent: ['The wallet is empty, and they have just discovered souvenirs. Time to go.'] },
} as const satisfies Record<string, CauseDef>;
export type Cause = keyof typeof CAUSES;
const defs: Record<Cause, CauseDef> = CAUSES;

/* ------------------------------------------------------------------ wording */
/** What people call them. Nobody at the rail says "African savanna elephant". */
const SPOKEN: Record<SpeciesId, [string, string]> = {
  zebra: ['zebra', 'zebras'], giraffe: ['giraffe', 'giraffes'], lion: ['lion', 'lions'], elephant: ['elephant', 'elephants'], white_rhino: ['rhino', 'rhinos'], hippo: ['hippo', 'hippos'],
  cheetah: ['cheetah', 'cheetahs'], ostrich: ['ostrich', 'ostriches'], warthog: ['warthog', 'warthogs'], gorilla: ['gorilla', 'gorillas'], lemur: ['lemur', 'lemurs'], okapi: ['okapi', 'okapis'],
  orangutan: ['orangutan', 'orangutans'], tiger: ['tiger', 'tigers'], red_panda: ['red panda', 'red pandas'], giant_panda: ['panda', 'pandas'], snow_leopard: ['snow leopard', 'snow leopards'],
  camel: ['camel', 'camels'], gray_wolf: ['wolf', 'wolves'], brown_bear: ['brown bear', 'brown bears'], bison: ['bison', 'bison'], moose: ['moose', 'moose'], pronghorn: ['pronghorn', 'pronghorn'],
  jaguar: ['jaguar', 'jaguars'], giant_anteater: ['anteater', 'anteaters'], capybara: ['capybara', 'capybaras'], flamingo: ['flamingo', 'flamingos'], kangaroo: ['kangaroo', 'kangaroos'],
  crocodile: ['crocodile', 'crocodiles'], komodo_dragon: ['Komodo dragon', 'Komodo dragons'], giant_tortoise: ['tortoise', 'tortoises'], polar_bear: ['polar bear', 'polar bears'], penguin: ['penguin', 'penguins'],
  peafowl: ['peacock', 'peacocks'], dolphin: ['dolphin', 'dolphins'], beluga: ['beluga', 'belugas'], sea_lion: ['sea lion', 'sea lions'], sea_otter: ['sea otter', 'sea otters'], sea_turtle: ['sea turtle', 'sea turtles'],
  reef_shark: ['reef shark', 'reef sharks'], hammerhead: ['hammerhead', 'hammerheads'], manta_ray: ['manta ray', 'manta rays'], octopus: ['octopus', 'octopuses'], sunfish: ['sunfish', 'sunfish'],
  triceratops: ['Triceratops', 'Triceratops'], tyrannosaurus: ['Tyrannosaurus', 'tyrannosaurs'], stegosaurus: ['Stegosaurus', 'stegosaurs'], diplodocus: ['Diplodocus', 'Diplodocus'],
  velociraptor: ['Velociraptor', 'velociraptors'], ankylosaurus: ['Ankylosaurus', 'ankylosaurs'], parasaurolophus: ['Parasaurolophus', 'Parasaurolophus'], elasmosaurus: ['Elasmosaurus', 'elasmosaurs'],
  mammoth: ['mammoth', 'mammoths'], smilodon: ['saber-tooth', 'saber-tooths'], megatherium: ['ground sloth', 'ground sloths'], thylacine: ['thylacine', 'thylacines'], dodo: ['dodo', 'dodos'],
};
/** Exhibits still carrying the name the zoo gave them are spoken of plainly: "the zebra yard". */
function spokenPlace(s: Sim, exhibit: number): string {
  const e = s.d.byId.exhibit(exhibit);
  if (!e) return 'the next exhibit';
  if (/^(Yard|Tank) \d+$/.test(e.name)) return e.tank ? 'the tank' : 'the yard';
  const auto = /^(.+) (yard|tank)( \d+)?$/.exec(e.name), id = auto?.[1].toLowerCase().replace(/ /g, '_') as SpeciesId;
  return auto && SPOKEN[id] ? `the ${SPOKEN[id][0]} ${auto[2]}` : e.name;
}
export const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const money = (d: number) => (d < 0.995 ? `${Math.round(d * 100)} cents` : `$${d.toFixed(Math.round(d * 100) % 100 ? 2 : 0)}`);

function word(s: Sim, token: string, a: About): string {
  switch (token) {
    case 'plural': return a.species ? SPOKEN[a.species][1] : 'animals';
    case 'species': return a.species ? SPOKEN[a.species][0] : 'animal';
    case 'a': return withA(a.species ? SPOKEN[a.species][0] : 'animal');
    case 'place': return spokenPlace(s, a.exhibit ?? 0);
    case 'shop': return a.building ? BUILDINGS[a.building].name.toLowerCase() : 'stand';
    case 'price': return money(a.price ?? 0);
    case 'n': return String(a.n ?? 0);
    case 'staff': return a.staff ?? 'the educator';
    case 'gripe': return a.gripe ?? 'one thing and another';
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
  const d = defs[cause], own = d[voice];
  // A voice with its own lines uses them most of the time, so parties sound like themselves.
  const lines = own && chance(s.state, 0.75) ? own : d.any;
  return fill(s, pick(s.state, lines), about);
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
  return out;
}
