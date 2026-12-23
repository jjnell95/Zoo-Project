// The words of every offer and request: from other zoos, a wildlife rescue, a school, a TV crew. Who writes when, and what comes of it, is in src/sim/letters.ts.
// {words in braces} are filled in from the zoo: {place}, {species}, {animal}, {date} and so on. A capital first letter in the token
// capitalizes the result. Some ids are older than what they now stand for, so that old saves load.

/** What a request pays when it is met, for a zoo of modest size, in tens of dollars. The sim turns this into words for the reader. */
export interface Prize {
  pay?: number;                                   // a busy zoo is offered up to twice as much
  buzz?: [percent: number, days: number];         // more guests, for so long. A busy zoo gets less out of it
  points?: number;                                // conservation points
  study?: number;                                 // research points
}
export interface LetterText {
  /** Who, and from where: "Grace Miller, Riverside Zoo". */
  from: string; title: string; body: string;
  /** Offers say what taking them brings and costs. For requests this is worked out from the prize. */
  gain?: string;
  /** What the player hears after saying yes to an offer, or doing what a request asked. */
  done: string;
  /** Requests only. `days`: from the message to the last day. `hold`: good days needed, for things that have to last. */
  task?: { label: string; days: number; hold?: number };
  prize?: Prize;
  /** Requests, and offers of animals, which can wait for an exhibit: what is said when the day has come and gone. */
  missed?: string;
}
const letters = <K extends string>(all: Record<K, LetterText>): Record<K, LetterText> => all;
const HOME = '{He} {needs} an exhibit of about {space} tiles with {wall} or better, and food for {feed} a month.{company}{weather}';

export const LETTERS = letters({
  /* ------------------------------------------------------------------ offers: Accept or No thanks */
  farm_sale: {
    from: '{who}, {zoo}', title: '{Offer} for you?',
    body: 'We have {offer} looking for a new home, and we thought of you right away. Would you like to have {him}?',
    gain: `Free! ${HOME}{crate}`,
    done: 'Your new {name} {is} here! Come and say hello in {place}.', missed: '{Zoo} found another home for the {name}.',
  },
  old_camel: {
    from: 'Rosa Delgado, Desert Springs Zoo', title: 'A home for Major',
    body: 'Major the camel is {years} years old, and he is ready to retire. Could he spend his golden years at your zoo?',
    gain: `Free! He is very gentle, and guests adore him. ${HOME}`,
    done: 'Major the camel has arrived! He already looks at home in {place}.', missed: 'Major the camel went to live at another zoo.',
  },
  game_warden: {
    from: 'Ben Walker, Wild Hearts Animal Rescue', title: '{A species} needs help',
    body: 'We found {a species} with a broken leg. {He} is getting better, but {he} can never go back to the wild. Can you give {him} a home?',
    gain: `You get {pay} for {his} care and {points} conservation points. ${HOME}`,
    done: '{Animal} the {species} is safe in {place} now. Wild Hearts says thank you!', missed: 'Wild Hearts found another home for the {species}.',
  },
  rival_swap: {
    from: 'Oliver Grant, Silver Lake Zoo', title: 'Want to trade?',
    body: 'You have {count} {mine}, and we do not have any! Send us {leaving}, and we will send you {offer}.',
    gain: `You give {leaving} away. You get {offer}, worth {worth}. ${HOME}`,
    done: 'The trade is done! Say hello to your new {name} in {place}.', missed: 'Silver Lake Zoo traded with somebody else.',
  },
  picnics: {
    from: 'Dana Bell, Town Hall', title: 'Family Fun Month',
    body: 'We are planning a whole month of family trips, and everybody wants to go to the zoo! Can we send them to you?',
    gain: 'About {more} percent more guests for 30 days. Get ready for longer lines and more trash.',
    done: 'Family Fun Month is on! Here come the buses.',
  },
  bus_stop: {
    from: 'Luis Ortega, City Bus Lines', title: 'A bus stop at your gate',
    body: 'People keep asking our drivers how to get to the zoo. Can we stop right at your gate?',
    gain: 'About {more} percent more guests until {date}. It costs {cost}.',
    done: 'The city bus stops at your gate until {date}.',
  },
  department_store: {
    from: 'Tina Brooks, Good Morning TV', title: '{Animal} on TV?',
    body: 'We want {animal} the {species} as the star guest of our show! {He} will be back home the same day.',
    gain: 'You get {pay} now. The studio is loud and bright, so {animal} will be upset for a week or two.',
    done: '{Animal} was great on TV! Now {he} wants some peace and quiet.',
  },
  retired_foreman: {
    from: 'Mike Haugen, maintenance worker', title: 'Do you have a job for me?',
    body: 'I kept a big theme park clean for twenty years, and now I would love to work at a zoo. Can I start today?',
    gain: 'A maintenance worker with lots of experience for {wage} a month. Most ask for {usual}.',
    done: 'Mike Haugen started work today. He brought his own broom!',
  },

  /* ------------------------------------------------------------------ requests: something to do by a date */
  first_picture: {
    from: 'Jenny Park, Channel 5 News', title: 'Your zoo on the news',
    body: 'We want to show off your zoo on the evening news! Can we film {exhibits} with four stars or more before {date}?',
    task: { label: '{Exhibits} with four stars or more', days: 105 }, prize: { buzz: [25, 45] },
    done: 'Your zoo was on the evening news!', missed: 'Channel 5 filmed a dog show instead.',
  },
  pacing_study: {
    from: 'Dr. Amir Shah, Lakeside Veterinary College', title: 'How do you make {plural} happy?',
    body: 'My students want to know how you make {plural} happy. Keep the ones in {place} at 75 happiness for two weeks, and we will share all our notes!',
    task: { label: 'Fourteen days at 75 happiness or better in {place}', days: 105, hold: 14 }, prize: { study: 12, points: 10 },
    done: 'The veterinary students learned a lot from your {plural}. Here are their notes!', missed: 'The veterinary students did their homework at another zoo.',
  },
  toy_test: {
    from: 'Max Winters, Happy Paws Toy Company', title: 'Who wants to play?',
    body: 'We make toys for zoo animals, and we would love to see some in action. Can you put toys that the animals like in {exhibits} by {date}?',
    task: { label: 'Toys that the animals like in {exhibits}', days: 90 }, prize: { pay: 220 },
    done: 'Happy Paws had a great time watching your animals play!', missed: 'Happy Paws tried out its toys at another zoo.',
  },
  school_bird: {
    from: 'Emma Carter, Maple Street School', title: 'Our class loves birds',
    body: 'My class is learning about birds, and we would love to meet a real one! Can you have a bird at your zoo by {date}?',
    task: { label: 'A bird at your zoo', days: 105 }, prize: { pay: 220 },
    done: 'The class from Maple Street School met your bird. Now they all want to be zookeepers!', missed: 'The class from Maple Street School went to a museum instead.',
  },
  reading_list: {
    from: 'Owen Price, City Library', title: 'Everybody wants to see {plural}',
    body: 'We read a book about {plural} at story time, and now the kids talk about nothing else! Can you get {count} {them} by {date}?',
    task: { label: '{Count} {them} at your zoo', days: 120 }, prize: { buzz: [8, 30] },
    done: 'The kids from the library got to see real {plural}!', missed: 'The library is reading a book about trains now.',
  },
  two_benches: {
    from: 'Walt Jensen, Sunshine Seniors Club', title: 'Two benches, please',
    body: 'We love your zoo, but our feet get tired! Could you put two benches next to a tree, so we can sit in the shade?',
    task: { label: 'Two benches with a tree beside them', days: 90 }, prize: { pay: 160 },
    done: 'The Sunshine Seniors love their shady benches!', missed: 'The Sunshine Seniors went bowling instead.',
  },
  worth_the_gas: {
    from: 'Zoe Martin, Family Trips Magazine', title: 'The best family trips',
    body: 'We are making a list of the best family trips, and your zoo is almost on it. Get your rating from {rating} up to {target} by {date}, and you are in!',
    task: { label: 'Zoo rating of {target}', days: 150 }, prize: { buzz: [22, 45] },
    done: 'Family Trips Magazine put your zoo on its list of the best!', missed: 'Family Trips Magazine picked a water park instead.',
  },
  new_blood: {
    from: 'Dr. Paula Renner, Animal Families Program', title: 'A young {species} for another zoo',
    body: 'Another zoo would love to have {plural} too. Could you send them a young one that was born at your zoo?',
    task: { label: 'One {species} born here sent to another zoo', days: 180 }, prize: {},
    done: 'Your young {species} has a new family at another zoo!', missed: 'The other zoo found {a species} somewhere else.',
  },
  cheap_month: {
    from: 'Tony Rivera, Kids First Club', title: 'Tickets our kids can afford',
    body: 'Many of our kids have never been to a zoo. Could you keep your tickets at {price} or less for thirty days before {date}?',
    task: { label: 'Thirty days with tickets at {price} or less', days: 105, hold: 30 }, prize: {},
    done: 'Hundreds of kids got to visit a zoo for the very first time!', missed: 'The Kids First Club went to the movies instead.',
  },
});
export type LetterKind = keyof typeof LETTERS;
export const LETTER_KINDS = Object.keys(LETTERS) as LetterKind[];
