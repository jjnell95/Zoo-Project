// Things worth a prize, in any scenario and in freeform. What earns each one is checked in src/sim/awards.ts, under the same id.
export type AwardGroup = 'collection' | 'guests' | 'animals' | 'building';
/** The parts of the Awards page, in order. */
export const AWARD_GROUPS: { id: AwardGroup; name: string }[] = [{ id: 'collection', name: 'Collection' }, { id: 'guests', name: 'Guests' }, { id: 'animals', name: 'Animals' }, { id: 'building', name: 'Building' }];
/** What the trophy for an award is cast in. */
export type Metal = 'gold' | 'silver' | 'bronze';
export const metalOf = (id?: string): Metal => { const group = AWARDS.find(a => a.id === id)?.group; return group === 'collection' ? 'gold' : group === 'guests' ? 'silver' : 'bronze'; };
export interface AwardDef {
  id: string; name: string; group: AwardGroup;
  text: string;            // what it is for, in one line. Reads the same before and after it is won
  unit: string;            // what is counted on the way there: "Bears", as in "Bears: 6 of 7"
  cash: number;            // prize, in the sim's tens of dollars
  rating?: number;         // points on what guests think of the zoo. It wears off over a month or two, as all news does
  big?: true;              // for a large park: handed out once nothing smaller is waiting, and never news enough to move the rating
}
const a = (group: AwardGroup, id: string, name: string, text: string, unit: string, cash: number, rating?: number): AwardDef => ({ id, name, group, text, unit, cash, ...(rating ? { rating } : {}) });
const big = (...q: Parameters<typeof a>): AwardDef => ({ ...a(...q), big: true });
export const AWARDS: AwardDef[] = [
  a('guests', 'opening', 'Grand Opening', 'Welcome your first 100 guests.', 'Guests', 50),
  a('animals', 'first_baby', 'New Arrival', 'Have a baby animal born at your zoo.', 'Babies born', 100, 4),
  a('collection', 'species_10', 'Animal Collector', 'Keep 10 different kinds of animals.', 'Kinds', 150),
  a('collection', 'species_25', 'Wide World of Animals', 'Keep 25 different kinds of animals.', 'Kinds', 500, 6),
  big('collection', 'species_50', 'Around the World', 'Keep 50 different kinds of animals.', 'Kinds', 100),
  big('collection', 'species_100', 'The Hundred', 'Keep 100 different kinds of animals.', 'Kinds', 150),
  big('collection', 'species_200', 'Living Encyclopedia', 'Keep 200 different kinds of animals.', 'Kinds', 200),
  a('building', 'five_stars', 'Five-Star Exhibit', 'Have an exhibit with five stars.', 'Five-star exhibits', 200, 5),
  big('building', 'five_stars_10', 'Stars All Around', 'Have ten exhibits with five stars at once.', 'Five-star exhibits', 150),
  a('animals', 'happy_animals', 'Happiest Zoo Around', 'Keep animal happiness at 75 or better for a whole year.', 'Months in a row', 400, 8),
  a('guests', 'happy_guests', 'Smiles All Around', 'Finish a month of 200 guests or more with guest happiness at 80 or better.', 'Guest happiness last month', 200),
  a('guests', 'crowd', 'Packed House', 'Welcome 1,000 guests in one month.', 'Guests this month or last', 300),
  big('guests', 'crowd_2500', 'Standing Room Only', 'Welcome 2,500 guests in one month.', 'Guests this month or last', 100),
  big('guests', 'crowd_5000', 'Talk of the Nation', 'Welcome 5,000 guests in one month.', 'Guests this month or last', 150),
  a('guests', 'ten_thousand', 'Ten Thousand Guests', 'Welcome 10,000 guests altogether.', 'Guests', 500),
  big('guests', 'hundred_thousand', 'A Hundred Thousand Guests', 'Welcome 100,000 guests altogether.', 'Guests', 200),
  a('building', 'clean', 'Spotless', 'Finish three busy months in a row with clean paths and clean exhibits.', 'Months in a row', 150, 5),
  a('collection', 'safari', 'On Safari', 'Keep lions, zebras, giraffes and elephants all at once.', 'Kinds', 250),
  a('collection', 'big_cats', 'Cat Lover', 'Keep lions, tigers, jaguars, cheetahs and snow leopards all at once.', 'Cats', 400, 5),
  big('collection', 'bears', 'Bear Country', 'Keep every bear in the catalog at once.', 'Bears', 100),
  big('collection', 'apes', 'Family Reunion', 'Keep every great ape in the catalog at once.', 'Great apes', 100),
  big('collection', 'penguins', 'Black Tie Event', 'Keep every penguin in the catalog at once.', 'Penguins', 100),
  a('collection', 'ocean', 'Under the Sea', 'Keep 4 kinds of ocean animals.', 'Ocean animals', 300, 5),
  a('guests', 'showtime', 'Showtime', 'Put on 10 shows at a show stadium.', 'Shows', 200),
  a('collection', 'dinosaur', 'Back from the Past', 'Bring a dinosaur or an ice age animal back to life at your zoo.', 'Brought back', 400, 8),
  a('collection', 'tyrant', 'King of the Dinosaurs', 'Keep a Tyrannosaurus and three other prehistoric animals.', 'A Tyrannosaurus and three more', 800, 10),
  a('animals', 'endangered', 'Hope for the Future', 'Have a baby born to an endangered kind of animal.', 'Babies of endangered kinds', 200, 4),
  big('animals', 'births_100', 'Full Nursery', 'Have 100 baby animals born at your zoo.', 'Babies born', 100),
  a('animals', 'conservation', 'Friend of the Wild', 'Earn 250 conservation points.', 'Conservation points', 300, 5),
  a('building', 'best_zoo', 'Zoo of the Year', 'Reach a zoo rating of 80.', 'Zoo rating', 600),
  a('collection', 'steppe', 'Southern Crossing', 'Keep a guanaco, Patagonian mara, lesser rhea, southern pudu and culpeo in your exhibits.', 'Patagonian species', 400),
  a('guests', 'rangers', 'Field Day', 'Help guests earn 100 junior ranger pins after seeing three species.', 'Junior ranger pins', 200),
  big('guests', 'high_season', 'High Season', 'Host 10,000 guests at once with guest happiness of at least 80%.', 'Guests on site', 1000),
];
