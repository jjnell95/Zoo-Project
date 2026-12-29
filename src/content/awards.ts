// Things worth a prize, in any scenario and in freeform. What earns each one is checked in src/sim/awards.ts, under the same id.
export interface AwardDef {
  id: string; name: string;
  text: string;            // what it is for, in one line. Reads the same before and after it is won
  cash: number;            // prize, in the sim's tens of dollars
  rating?: number;         // points on what guests think of the zoo. It wears off over a month or two, as all news does
}
const a = (id: string, name: string, text: string, cash: number, rating?: number): AwardDef => ({ id, name, text, cash, ...(rating ? { rating } : {}) });
export const AWARDS: AwardDef[] = [
  a('opening', 'Grand Opening', 'Welcome your first 100 guests.', 50),
  a('first_baby', 'New Arrival', 'Have a baby animal born at your zoo.', 100, 4),
  a('species_10', 'Animal Collector', 'Keep 10 different kinds of animals.', 150),
  a('species_25', 'Wide World of Animals', 'Keep 25 different kinds of animals.', 500, 6),
  a('five_stars', 'Five-Star Exhibit', 'Have an exhibit with five stars.', 200, 5),
  a('happy_animals', 'Happiest Zoo Around', 'Keep animal happiness at 75 or better for a whole year.', 400, 8),
  a('happy_guests', 'Smiles All Around', 'Finish a month of 200 guests or more with guest happiness at 80 or better.', 200),
  a('crowd', 'Packed House', 'Welcome 1,000 guests in one month.', 300),
  a('ten_thousand', 'Ten Thousand Guests', 'Welcome 10,000 guests altogether.', 500),
  a('clean', 'Spotless', 'Finish three busy months in a row with clean paths and clean exhibits.', 150, 5),
  a('safari', 'On Safari', 'Keep lions, zebras, giraffes and elephants all at once.', 250),
  a('big_cats', 'Cat Lover', 'Keep lions, tigers, jaguars, cheetahs and snow leopards all at once.', 400, 5),
  a('ocean', 'Under the Sea', 'Keep 4 kinds of ocean animals.', 300, 5),
  a('showtime', 'Showtime', 'Put on 10 shows at a show stadium.', 200),
  a('dinosaur', 'Back from the Past', 'Bring a dinosaur or an ice age animal back to life at your zoo.', 400, 8),
  a('tyrant', 'King of the Dinosaurs', 'Keep a Tyrannosaurus and three other prehistoric animals.', 800, 10),
  a('endangered', 'Hope for the Future', 'Have a baby born to an endangered kind of animal.', 200, 4),
  a('conservation', 'Friend of the Wild', 'Earn 250 conservation points.', 300, 5),
  a('best_zoo', 'Zoo of the Year', 'Reach a zoo rating of 80.', 600),
  a('steppe', 'Southern Crossing', 'Keep a guanaco, Patagonian mara, lesser rhea, southern pudu and culpeo in your exhibits.', 400),
  a('rangers', 'Field Day', 'Help guests earn 100 junior ranger pins after seeing three species.', 200),
  a('high_season', 'High Season', 'Host 10,000 guests at once with guest happiness of at least 80%.', 1000),
];
