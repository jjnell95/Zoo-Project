// Who comes to the zoo in 1962, and who works there.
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
const WOMEN = ('Adele Agnes Alma Arlene Beatrice Bernice Bettye Carmen Carol Claudette Constance Darlene Delores Dolores Dorothy Eileen Elena Esther Eunice Evelyn Frances Geraldine '
  + 'Gladys Gwendolyn Harriet Hazel Helen Ida Irene Jeanette Joan June Kay Lena Lillian Lois Loretta Lorraine Lucille Mabel Marguerite Marjorie Maxine Mildred Miriam Nadine Nora '
  + 'Norma Opal Patricia Pearl Peggy Phyllis Ramona Rosalind Rosemary Ruth Shirley Sylvia Thelma Velma Vera Vivian Wanda Yoko').split(' ');
const MEN = ('Albert Alvin Anton Arnold Arthur Bernard Burton Carl Cecil Chester Clarence Clifford Clyde Curtis Dale Dennis Donald Earl Edgar Edwin Ernest Eugene Everett Floyd Francis '
  + 'Garland Gerald Gilbert Glenn Gordon Harold Harvey Henry Herbert Herman Howard Hugh Ira Irving Jerome Julius Kenneth Lawrence Leland Leon Leroy Lester Lloyd Luther Manuel Marvin '
  + 'Maurice Melvin Merle Milton Morris Nathan Norman Orville Oscar Otis Ralph Ramon Raymond Roland Rudolph Russell Seymour Sidney Stanley Theodore Vernon Victor Virgil Wallace Warren Wendell Willard').split(' ');

const surname = (r: RngBox) => pick(r, SURNAMES);
const firstName = (r: RngBox) => pick(r, rand(r) < 0.5 ? WOMEN : MEN);
export const fullName = (r: RngBox) => `${firstName(r)} ${surname(r)}`;

const plural = (n: string) => /(s|x|z|ch|sh)$/i.test(n) ? n + 'es' : n + 's';

/** "The Halvorsens", "Lois and Warren Pappas", "Edgar Yoder". */
export function groupName(r: RngBox, members: { kind: GuestKind }[]): string {
  const last = surname(r), kids = members.some(m => m.kind === 'child');
  if (members.length === 1) return `${firstName(r)} ${last}`;
  if (kids || members.length > 2) return `The ${plural(last)}`;
  const a = pick(r, WOMEN), b = pick(r, MEN);
  return rand(r) < 0.5 ? `${a} and ${b} ${last}` : `${b} and ${a} ${last}`;
}
