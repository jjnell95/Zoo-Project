// The words of every letter the post can bring. Who writes when, and what comes of it, is in src/sim/letters.ts.
// {words in braces} are filled in from the zoo: {yard}, {species}, {animal}, {date} and so on. A capital first letter in the token
// capitalizes the result.

/** What a request pays when it is met, for a zoo of modest size. The sim turns this into words for the reader. */
export interface Prize {
  pay?: number;                                   // dollars. A busy zoo is offered up to twice as much
  buzz?: [percent: number, days: number];         // more visitors, for so long. A busy zoo gets less out of it
  points?: number;                                // conservation points
  study?: number;                                 // research points
}
export interface LetterText {
  from: string; title: string; body: string; yes: string; no: string;
  /** Offers say what taking them brings and costs. For requests this is worked out from the prize. */
  gain?: string;
  /** What the zoo is told once it has said yes to an offer, or done what a request asked. */
  done: string;
  /** Requests only. `days`: from the letter to the last day. `hold`: good days needed, for things that have to last. */
  task?: { label: string; days: number; hold?: number };
  prize?: Prize;
  /** Requests, and offers of animals, which can wait for a yard: what is said when the day has come and gone. */
  missed?: string;
}
const letters = <K extends string>(all: Record<K, LetterText>): Record<K, LetterText> => all;

export const LETTERS = letters({
  /* ------------------------------------------------------------------ offers: take it or leave it */
  farm_sale: {
    from: 'Lyle Engstrom, farm auctioneer', title: 'The lot nobody bid on',
    body: 'I sold up a hobby farm on Saturday, down to the milk pails, and nobody would bid on {offer}. They are young and sound, and they are eating the profits. Close a yard for them and they are yours.',
    yes: 'We will make room', no: 'Try the next county',
    gain: 'Two {plural}, free. They need a closed yard of about {space} tiles behind {wall} or better, and {feed} a month each in feed. They can stay where they are while you build it.{company}{weather}{crate}',
    done: 'The {plural} from the farm sale are in {yard}, standing very close together.', missed: 'Lyle Engstrom has given the {plural} to a man with a large orchard.',
  },
  old_camel: {
    from: 'Gus Pomeroy, retired circus hand', title: 'A camel who needs a home',
    body: 'I have a Bactrian camel named Major. We walked in parades together for {years} years and we are both done with it. He does not mind a crowd and asks for very little, but the county says he cannot stay in my garage.',
    yes: 'Send him over', no: 'We have no room',
    gain: 'An elderly camel, free, and calmer in a crowd than most. He needs a closed yard of about {space} tiles behind {wall} or better, and {feed} a month in feed.{weather}',
    done: 'Major the camel is here, and has looked {yard} over twice.', missed: 'Gus Pomeroy has found Major a farm with a gate that shuts.',
  },
  game_warden: {
    from: 'Ed Sorley, state game warden', title: '{A species} that cannot go back',
    body: 'A truck clipped this {species} on the state road, and the leg healed crooked. {He} would not last a week if I turned {him} loose. The department can put {pay} toward {his} feed if you have a closed yard that will hold {him}.',
    yes: 'Bring {him} in', no: 'We cannot take {him}',
    gain: 'One {species} in poor health, with {pay} and {points} conservation points. {He} needs a closed yard of about {space} tiles behind {wall} or better, and {feed} a month in feed.{weather}',
    done: '{Animal} the {species} is in {yard}, stiff but eating.', missed: 'Ed Sorley has driven the {species} to a zoo upstate that had a yard ready.',
  },
  rival_swap: {
    from: 'Leonard Tibbets, director, Elk Prairie Zoo', title: 'A swap between zoos',
    body: 'You have {count} {mine}, and I have {offer} I cannot house through another year. Send me {leaving} and I will load mine on the same truck for the trip back. No money has to change hands.',
    yes: 'Load the truck', no: 'We will keep ours',
    gain: '{Leaving} goes. You get {offer}, worth about {worth} from a dealer, and need a closed yard of about {space} tiles behind {wall} or better.{weather}',
    done: '{Leaving} has gone to Elk Prairie. What came back on the truck is in {yard}.', missed: 'Leonard Tibbets could not hold the truck any longer, and has sent it to somebody else.',
  },
  no_papers: {
    from: 'C. R. Maddox, animal dealer', title: 'A bargain, papers to follow',
    body: 'I have {a species} on the truck at {cost}. The list price is {list}. The papers are a little way behind the animal, and I would sooner not wait for them.',
    yes: 'Take {him}', no: 'No papers, no sale',
    gain: '{A species} for {cost}, paid when {he} arrives. {He} needs a closed yard of about {space} tiles behind {wall} or better. The chances are even that the state asks for the papers, and the fine is {fine}.{weather}',
    done: '{Animal} the {species} is in {yard}. There was no envelope with {him}.', missed: 'C. R. Maddox has sold the {species} to somebody with a barn and no questions.',
  },
  feed_surplus: {
    from: 'Orville Tack, feed merchant', title: 'More feed than I can sell',
    body: 'Two dairies on my route have closed and I am left holding their order. I will put {worth} worth in your barn for {cost}. It keeps for three months, and then it is compost.',
    yes: 'Fill the barn', no: 'We buy as we go',
    gain: '{Worth} of feed for {cost}. Your keepers use it up before you pay for any more. Whatever is left on {date} is thrown out.',
    done: 'Orville Tack has filled the barn. The next {worth} of feed is paid for.',
  },
  garden_crate: {
    from: 'Margaret Ostrander, curator, state botanical garden', title: 'Thinning the beds',
    body: 'Our {plants} have outgrown their beds, and half of them have to go. I would sooner see them behind your fence than on the bonfire. There are {n} in crates, and {yard} looked to me as if it could use the cover.',
    yes: 'We will take them', no: 'We have enough plants',
    gain: '{N} {plants} for {cost}, half the list price. They wait in the shed, and the next {n} you plant cost nothing.',
    done: '{N} {plants} are in the shed. The next {n} you plant cost nothing.',
  },
  fort_panels: {
    from: 'Dale Crocker, building contractor', title: 'One fort, slightly used',
    body: 'I built a frontier fort for the county centennial, and now the county wants its ball field back. That leaves me with {n} sections of timber stockade, eight feet high and solid. A yard with a wall like that along the back has one side nobody can stare in from.',
    yes: 'We will haul it', no: 'We have fence enough',
    gain: '{N} sections of timber stockade for {cost}, half the list price. The next {n} you put up cost nothing.',
    done: '{N} sections of stockade are in the shed. The next {n} you put up cost nothing.',
  },
  picnics: {
    from: 'Lois Hagerty, Sunday school league', title: 'A month of picnics',
    body: 'Nine churches would like to hold their picnics on your grounds, one after another, for the next month. We would all pay at the gate like anybody else. I should warn you that there will be a great many children.',
    yes: 'Send them all', no: 'It is too many at once',
    gain: 'About {more} percent more visitors for 30 days. More people at the rail also means more pressure on the animals.',
    done: 'The Sunday school league has posted its picnics. The first bus is on its way.',
  },
  bus_stop: {
    from: 'Frank Delaney, route manager, county bus company', title: 'A Sunday stop at your gate',
    body: 'Our Sunday bus turns around at the gravel pit, where nobody gets off. It could turn around at your gate. The company asks {cost} toward the signs and the extra fuel, and I can promise you three months of it.',
    yes: 'Put up the signs', no: 'They can walk',
    gain: '{Cost} now, for about {more} percent more visitors until {date}.',
    done: 'The Sunday bus stops at the gate until {date}.',
  },
  department_store: {
    from: 'Vivian Marsh, window display, Ellery\'s Department Store', title: '{Animal} in the window',
    body: 'We would like {animal} the {species} for our corner window, for one week, with lights and a painted backdrop. There is always a crowd on that sidewalk, and people do tap the glass. We pay {pay} and bring {him} back on the Monday.',
    yes: 'One week only', no: '{He} stays here',
    gain: '{Pay} now. {Animal} comes back badly frightened, and will be warier of people for good.',
    done: '{Animal} the {species} is back from Ellery\'s window, and is keeping as far from people as {yard} allows.',
  },
  peanut_vendor: {
    from: 'Barney Kemp, concessions', title: 'Peanuts at the rail',
    body: 'Give me two months at your rail with a tray of peanuts for people to throw. I pay {pay} in advance. There will be shells, and I never yet met an animal that turned one down.',
    yes: 'Hand him an apron', no: 'Please do not feed them',
    gain: '{Pay} now. Until {date} there are shells on the walks, and the yards get dirty faster.',
    done: 'Barney Kemp has set up at the rail. He stays until {date}.',
  },
  retired_foreman: {
    from: 'Emil Haugen, retired parks foreman', title: 'Looking for light work',
    body: 'The parks department has given me a watch and sent me home, where I am in the way. I can sweep a walk, mend a fence and empty a bin as well as anybody you have. I would take {wage} a month.',
    yes: 'Start on Monday', no: 'We are fully staffed',
    gain: 'A practiced groundskeeper at {wage} a month, where the usual wage is {usual}. He stays until you let him go.',
    done: 'Emil Haugen has started as groundskeeper. He brought his own broom.',
  },

  /* ------------------------------------------------------------------ requests: something to do by a date */
  first_picture: {
    from: 'June Kowalski, county desk, the Weekly Courier', title: 'A picture for the front page',
    body: 'People drive past your sign and ask me what is behind it. Show me animals in a yard that suits them by {date}, and I will send the photographer. You can have the front page, unless the bridge washes out.',
    yes: 'Send the photographer', no: 'We are not ready',
    task: { label: 'Animals on show in a yard of quality 65', days: 90 }, prize: { buzz: [25, 45] },
    done: 'The Weekly Courier ran the picture across four columns.', missed: 'The Weekly Courier gave the front page to a bridge.',
  },
  film_club: {
    from: 'Arthur Penhallow, secretary, home movie club', title: 'Forty feet of film',
    body: 'Every member of our club owns forty feet of film of an animal walking away. We would like {yard} on five good days before {date}, with somebody in plain view of the walk and at ease about it. The picture will be shown at the library.',
    yes: 'Bring the cameras', no: 'No cameras, please',
    task: { label: 'Five days with a calm animal in plain view at {yard}', days: 80, hold: 5 }, prize: { pay: 200, buzz: [10, 30] },
    done: 'The home movie club has its film of {yard}, and in it an animal is facing the camera.', missed: 'The home movie club has forty more feet of film of nothing in particular.',
  },
  pacing_study: {
    from: 'Ellen Fairchild, graduate student in zoology', title: 'A question about {yard}',
    body: 'I am writing a thesis on why zoo animals walk in circles, and I have begun to think it is us. {Yard} is a case in point. Get the animals there calm for two weeks before {date}, and you may have everything I measured.',
    yes: 'Bring your notebook', no: 'We are too busy',
    task: { label: 'Fourteen days at composure 70 or better in {yard}', days: 105, hold: 14 }, prize: { study: 12, points: 10 },
    done: 'Ellen Fairchild has her two weeks at {yard}, and the zoo has her notes.', missed: 'Ellen Fairchild has written up {yard} as an example of the problem.',
  },
  one_side: {
    from: 'Ivan Lindqvist, professor of landscape architecture', title: 'A yard seen from one side',
    body: 'My students draw a walk all the way around every yard, because that is all they have ever seen. I would like to show them one with visitors on a single side and the animals at ease in it. Could you have one ready by {date}?',
    yes: 'Bring the class', no: 'Not this term',
    task: { label: 'Seven days with a yard seen from one side only, at composure 70', days: 105, hold: 7 }, prize: { pay: 300, points: 5 },
    done: 'Professor Lindqvist\'s class has drawn the yard with one side open, and most of them got the fence right.', missed: 'Professor Lindqvist has taken his class to look at a parking lot.',
  },
  frightened_child: {
    from: 'Dorothy Blaine, mother of a five-year-old', title: 'My son and the {species}',
    body: 'My boy had his face against the wire when {a species} came up on the other side. Neither of them has got over it, as far as I can tell. Please put some ground between the walk and {yard}, even if it is only a strip of flowers.',
    yes: 'We will move the walk', no: 'We will put up a sign',
    task: { label: 'A clear tile between every walk and {yard}', days: 90 }, prize: { pay: 120, buzz: [12, 45] },
    done: 'Dorothy Blaine has been back to {yard} with her son, and has told the whole street.', missed: 'Dorothy Blaine has told the whole street about {yard}.',
  },
  hiding_place: {
    from: 'Cora Whitlock, president, county garden club', title: 'Somewhere to get out of sight',
    body: 'Our club spent Thursday afternoon at {yard}. We counted {heads}, and {places} where anybody could get away from being stared at. Plant it properly by {date} and the club will pay for the shrubs.',
    yes: 'We will plant it', no: 'They like it open',
    task: { label: '{Need} tiles of good cover in {yard}', days: 90 }, prize: { pay: 180 },
    done: 'The garden club has been back to {yard}. They had to look twice to find anybody, and approved.', missed: 'The garden club has gone to look at somebody else\'s borders.',
  },
  viewing_blind: {
    from: 'Hollis Ames, county bird society', title: 'A hut with a slot in it',
    body: 'We watch birds from a dark hut with a slot in the wall, and the birds never know we are there. I have often thought it would do for shyer things than birds. Put a viewing blind on one of your yards by {date} and the society will help with the cost.',
    yes: 'We will build one', no: 'Visitors like the rail',
    task: { label: 'A viewing blind that looks into an occupied yard', days: 105 }, prize: { pay: 380, points: 5 },
    done: 'The bird society has spent an afternoon in your blind and came out whispering.', missed: 'The bird society has gone back to its own hut.',
  },
  school_bird: {
    from: 'Ruth Ahlgren, principal, Fourth Street School', title: 'A bird for the second grade',
    body: 'The second grade has just finished its unit on birds without meeting one larger than a robin. We have the bus on {date}. If there is a bird on show by then, the school will make a day of it.',
    yes: 'They shall have a bird', no: 'We keep no birds',
    task: { label: 'A bird on show', days: 105 }, prize: { pay: 220 },
    done: 'The second grade has met a bird larger than a robin.', missed: 'The second grade has been to the creamery instead.',
  },
  reading_list: {
    from: 'Adele Brandt, children\'s librarian', title: 'Six names on the list',
    body: 'Our only book about {plural} has six children waiting for it and jam on the best page. I would rather send them to see the real thing. Could you have {count} {them} by {date}?',
    yes: 'We will find some', no: 'Order another book',
    task: { label: '{Count} {them} on show', days: 120 }, prize: { buzz: [8, 30] },
    done: 'Six children have seen {plural} at the zoo, and the library has its book back.', missed: 'The library has ordered a second book about {plural}.',
  },
  calm_yard: {
    from: 'Dr. Samuel Oakes, retired large-animal vet', title: 'A wager about {yard}',
    body: 'I have looked at zoo animals for forty years, and most of them are frightened most of the time. I have a bet on at the grange that {yard} can do better. Keep it at a composure of 80 for three weeks before {date} and you get half.',
    yes: 'We will take the bet', no: 'We do not gamble',
    task: { label: 'Twenty-one days at composure 80 or better in {yard}', days: 110, hold: 21 }, prize: { pay: 320 },
    done: 'Dr. Oakes has won his bet about {yard}, and sent half.', missed: 'Dr. Oakes has lost his bet about {yard}. He says he half expected it.',
  },
  learning: {
    from: 'Mildred Swann, county superintendent of schools', title: 'What they came home with',
    body: 'I asked thirty children what they had learned at the zoo, and eleven of them said popcorn. If visitor learning reaches 40 by {date}, the county will pay something toward it. An educator giving talks would be a start.',
    yes: 'We will teach them', no: 'Popcorn is educational',
    task: { label: 'Visitor learning at 40', days: 150 }, prize: { pay: 480 },
    done: 'Mildred Swann asked another thirty children. Two said popcorn.', missed: 'Mildred Swann has asked another thirty children, and it is still popcorn.',
  },
  two_benches: {
    from: 'Herbert Lund, treasurer, Golden Years Club', title: 'Two benches, please',
    body: 'There are nineteen of us, and we come on Wednesdays when it is quiet. We go home after forty minutes because there is nowhere to sit out of the sun. Two benches with a tree beside them would keep us all afternoon.',
    yes: 'Two benches it is', no: 'The walks are for walking',
    task: { label: 'Two benches with a tree beside them', days: 90 }, prize: { pay: 160 },
    done: 'Nineteen people sat down on two benches, in turns, and stayed all afternoon.', missed: 'The Golden Years Club has started going to the railroad station, which has a waiting room.',
  },
  litter: {
    from: 'Elwood Strunk, your neighbor', title: 'Your wrappers, my hedge',
    body: 'I have had fourteen peanut bags out of my hedge this month, and I do not care for peanuts. Show me thirty days before {date} without a complaint about litter over there. I will pay for the bins myself if that is what it takes.',
    yes: 'We will sweep', no: 'It is a windy county',
    task: { label: 'Thirty days without a complaint about litter', days: 105, hold: 30 }, prize: { pay: 170 },
    done: 'Elwood Strunk has found nothing in his hedge for a month, and has said so in writing.', missed: 'Elwood Strunk has delivered fourteen peanut bags to the front gate.',
  },
  worth_the_gas: {
    from: 'June Kowalski, county desk, the Weekly Courier', title: 'Worth the gas',
    body: 'I write a column that tells people which drives are worth the gas. Your zoo rates {rating} this week, and I send readers to a {target}. Get there by {date} and you shall have the column, with a map.',
    yes: 'We will get there', no: 'No columns, please',
    task: { label: 'Zoo rating of {target}', days: 150 }, prize: { buzz: [22, 45] },
    done: 'The Weekly Courier says the zoo is worth the gas, and printed a map.', missed: 'The Weekly Courier has sent its readers to a cheese factory.',
  },
  new_blood: {
    from: 'Dr. Paula Renner, studbook keeper', title: 'Young {plural} wanted',
    body: 'Nine zoos are breeding {plural} between them, and most of ours are cousins by now. We need one that was born at your place. Send it to a partner zoo before {date} and it will count for more than the usual.',
    yes: 'We will send one', no: 'We need all of ours',
    task: { label: 'One {species} born here sent to a partner zoo', days: 180 }, prize: {},
    done: 'Dr. Renner has a new card in the studbook, and the {plural} have a new cousin.', missed: 'Dr. Renner has found her {species} somewhere else.',
  },
  cheap_month: {
    from: 'Thomas Bixby, director, East Side Settlement House', title: 'The price of a Sunday',
    body: 'Four hundred families on this side of town have never seen your zoo, and the gate is the reason. Hold admission at {price} or less for thirty days before {date}. The community chest will make up most of the difference.',
    yes: 'We will lower it', no: 'We need the gate money',
    task: { label: 'Thirty days with admission at {price} or less', days: 105, hold: 30 }, prize: {},
    done: 'Four hundred families have seen the zoo, some of them twice.', missed: 'The settlement house has taken four hundred families to the lake instead.',
  },
});
export type LetterKind = keyof typeof LETTERS;
export const LETTER_KINDS = Object.keys(LETTERS) as LetterKind[];
