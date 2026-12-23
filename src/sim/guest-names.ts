// Who comes to the zoo, and who works there.
import type { GuestKind } from '../core/types.ts';
import { type RngBox, pick, rand } from '../core/rng.ts';

const SURNAMES = ('Abernathy Albright Almeida Ansley Arceneaux Baptiste Barrera Beckwith Bergstrom Birdsall Blanchard Bostwick Brandvold Broussard Buckholz '
  + 'Calloway Cardenas Cavanaugh Chin Colquitt Cordero Crabtree Czajka Dahlgren Delacroix Demopoulos Dombrowski Dufresne Eberhardt Eng Engstrom Escobedo Esposito '
  + 'Fairchild Farrow Feldman Figueroa Fitzhugh Fong Gallagher Garabedian Giordano Goldfarb Greenlee Grzybowski Gutierrez Haas Hadley Halvorsen Hargrove '
  + 'Hashimoto Hatfield Hennessey Hobart Hollis Horvath Ibarra Ingersoll Isaacson Jankowski Jessup Kaminski Kaplan Kessler Kimura Kjellberg Kowalczyk Lachance Larrabee '
  + 'Leibowitz Lindqvist Lombard Lujan Macalister Magnuson Marchetti McCreary McNulty Mendoza Meriwether Mickelson Montoya Moy Mulvaney Nakagawa Nesbitt Nystrom O\'Dell '
  + 'O\'Rourke Okada Olszewski Ostrander Pacheco Pappas Pellegrino Petrakis Pickering Prewitt Pritchard Quintana Rasmussen Renfro Rinaldi Rosenthal Rutledge Salazar Saltzman '
  + 'Sandoval Schroeder Sepulveda Shimizu Sorensen Spivey Stanhope Strickland Szymanski Tanaka Thibodeaux Thorne Tillman Tolliver Trujillo Urbanek Vandermeer Villanueva '
  + 'Vogel Wadsworth Weatherby Weintraub Whitlock Wojcik Yamamoto Yoder Zielinski').split(' ');
const WOMEN = ('Abby Alicia Allison Amanda Amy Andrea Angela Ashley Beth Brenda Brittany Carla Carmen Christina Claire Courtney Crystal Dana Danielle Denise Diana Elena Emily Erica Erin Gina Grace Hannah '
  + 'Heather Holly Jackie Jamie Jasmine Jenna Jennifer Jessica Jill Julia Karen Kate Kelly Kim Kristen Laura Lauren Leah Linda Lisa Maria Megan Melissa Michelle Monica Natalie Nicole Olivia Paula Rachel Rebecca Rosa '
  + 'Samantha Sandra Sarah Sofia Stacy Stephanie Susan Tanya Teresa Tina Vanessa Yolanda').split(' ');
const MEN = ('Aaron Adam Alex Andre Andrew Anthony Ben Brandon Brian Carlos Chris Craig Daniel Dave David Derek Diego Doug Eddie Eric Ethan Frank Gary Greg Hector Ian Jack Jake James Jason Jeff Jeremy Jesse Joe John '
  + 'Jordan Jose Josh Justin Keith Ken Kevin Kyle Luis Marcus Mark Matt Mike Miguel Nathan Nick Omar Oscar Patrick Paul Pete Phil Rafael Ray Ricardo Rob Ron Ryan Sam Scott Sean Steve Tim Todd Tom Tony Travis Tyler Victor Zach').split(' ');

const surname = (r: RngBox) => pick(r, SURNAMES);
const firstName = (r: RngBox) => pick(r, rand(r) < 0.5 ? WOMEN : MEN);
export const fullName = (r: RngBox) => `${firstName(r)} ${surname(r)}`;

const plural = (n: string) => /(s|x|z|ch|sh)$/i.test(n) ? n + 'es' : n + 's';

/** "The Halvorsens", "Jessica and Mike Pappas", "Tyler Yoder". */
export function groupName(r: RngBox, members: { kind: GuestKind }[]): string {
  const last = surname(r), kids = members.some(m => m.kind === 'child');
  if (members.length === 1) return `${firstName(r)} ${last}`;
  if (kids || members.length > 2) return `The ${plural(last)}`;
  const a = pick(r, WOMEN), b = pick(r, MEN);
  return rand(r) < 0.5 ? `${a} and ${b} ${last}` : `${b} and ${a} ${last}`;
}
