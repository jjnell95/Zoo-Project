import type { WaterfowlId } from '../content/ids.ts';
import { isDuck, isSwan } from '../core/waterfowl.ts';
import type { Variant } from './animals-rig.ts';

export const ink='#22232B',buff='#E2BE8D',chalk='#FAF4E4',ebony='#292830',snow='#FDFCF5';
const orange='#EA7825',drake='#1C5046',umber='#725044',slate='#585664',grey='#A5A3A4',
  sienna='#A74D2B',ivory='#EDE1CA',russet='#833A2E',lake='#35767C';

export interface Plumage{
  head:string; crown:string; throat:string; neck:string; breast:string; back:string; side:string;
  belly:string; wing:string; shaft:string; flash:string; tail:string; bill:string; feet:string; eye:string;
}

const adults:Record<WaterfowlId,Plumage>={
  mallard:{head:drake,crown:'#193B3B',throat:'#183532',neck:'#205547',breast:'#733629',back:'#928C7D',side:'#C4C1B7',
    belly:'#ECE7D9',wing:'#A59981',shaft:slate,flash:'#4147A6',tail:ink,bill:'#EBC33F',feet:orange,eye:'#593324'},
  shoveler:{head:'#1E514E',crown:ink,throat:'#195150',neck:drake,breast:snow,back:ink,side:sienna,
    belly:russet,wing:'#748F9F',shaft:ink,flash:lake,tail:ink,bill:'#35373F',feet:orange,eye:'#F8BE34'},
  wood_duck:{head:'#312E43',crown:drake,throat:snow,neck:'#372937',breast:russet,back:'#4A3636',side:'#DFB476',
    belly:ivory,wing:'#404456',shaft:'#202635',flash:'#3760A1',tail:ink,bill:'#CE3930',feet:'#D8A043',eye:'#D94724'},
  mandarin_duck:{head:sienna,crown:drake,throat:'#F4A24D',neck:'#C65521',breast:'#563346',back:umber,side:'#E5A857',
    belly:snow,wing:'#535765',shaft:ink,flash:'#2E6A79',tail:'#473D40',bill:'#ED4733',feet:orange,eye:'#643222'},
  pintail:{head:'#5E3B31',crown:'#422B27',throat:'#825443',neck:'#54332C',breast:snow,back:'#746F68',side:'#C2BEB4',
    belly:ivory,wing:'#95897D',shaft:ink,flash:'#37746E',tail:ink,bill:'#647B8F',feet:'#686372',eye:'#483026'},
  hooded_merganser:{head:ink,crown:'#1D1D25',throat:ink,neck:ebony,breast:snow,back:ink,side:'#AD6940',
    belly:chalk,wing:'#37363F',shaft:ink,flash:chalk,tail:ebony,bill:ink,feet:'#AA8947',eye:'#F4BD50'},
  ruddy_duck:{head:ink,crown:ink,throat:snow,neck:'#9B422D',breast:sienna,back:'#994528',side:'#AC4929',
    belly:'#C19A7A',wing:'#76362A',shaft:umber,flash:umber,tail:'#352C2B',bill:'#4AACE1',feet:slate,eye:'#5B3226'},
  canada_goose:{head:ink,crown:ink,throat:chalk,neck:ink,breast:'#C7ADA0',back:'#655344',side:'#8C745D',
    belly:'#E0CCB0',wing:'#6B584B',shaft:'#342E2F',flash:umber,tail:ink,bill:ink,feet:'#403B39',eye:'#5D4034'},
  bar_headed_goose:{head:snow,crown:snow,throat:snow,neck:slate,breast:'#BFBDBA',back:'#8F8F91',side:'#9F9C97',
    belly:ivory,wing:'#999695',shaft:'#46454B',flash:'#665C54',tail:'#555052',bill:'#F1A323',feet:orange,eye:'#513020'},
  nene:{head:'#D5AE7E',crown:ink,throat:'#B6956B',neck:'#BB996D',breast:'#B99870',back:'#54443C',side:'#9B846B',
    belly:'#C3AE90',wing:'#786451',shaft:'#342E31',flash:umber,tail:ebony,bill:ink,feet:'#403734',eye:'#4E2A18'},
  black_swan:{head:'#25242B',crown:ink,throat:'#292730',neck:'#282831',breast:'#332F37',back:'#34323D',side:'#3D3B46',
    belly:ebony,wing:'#42414E',shaft:chalk,flash:slate,tail:ink,bill:'#CD332E',feet:slate,eye:'#D4382E'},
  black_necked_swan:{head:'#22222A',crown:ink,throat:ebony,neck:'#25252D',breast:snow,back:snow,side:'#F0EDEA',
    belly:'#D6D7D9',wing:snow,shaft:'#D5D6DB',flash:chalk,tail:snow,bill:'#475462',feet:'#BC7466',eye:'#5E3426'}
};

export function plumage(id:WaterfowlId,v:Variant):Plumage{
  const base=adults[id];
  if(v.young){
    if(isSwan(id))return {head:'#D8D5CA',crown:grey,throat:ivory,neck:'#C9C3B9',breast:'#E2DFD4',back:grey,
      side:'#D0CDC4',belly:ivory,wing:'#B4B1AE',shaft:grey,flash:ivory,tail:grey,bill:'#9A6862',feet:slate,eye:ink};
    const light=id==='wood_duck'||id==='mandarin_duck'||id==='hooded_merganser';
    const cream=light?ivory:'#FFE184',dark=light?'#5F4733':'#8F632B';
    return {head:cream,crown:dark,throat:cream,neck:'#E2C576',breast:cream,back:dark,side:'#E6BD69',belly:cream,
      wing:dark,shaft:dark,flash:cream,tail:dark,bill:'#826050',feet:'#AC6B40',eye:ink};
  }
  if(v.male||!isDuck(id))return base;
  const wood=id==='mandarin_duck'||id==='wood_duck',hood=id==='hooded_merganser';
  const head=wood?'#807067':hood?'#90633E':'#C8A16A';
  const bill=id==='shoveler'||id==='mallard'||hood?'#DF803C':'#63595C';
  return {head,crown:hood?'#A56E41':'#5E4634',throat:wood?'#F9F0DE':buff,neck:head,breast:'#AA804E',back:'#715640',
    side:'#B28C64',belly:'#D4BE9E',wing:'#846649',shaft:'#4F3F39',flash:base.flash,tail:umber,bill,feet:base.feet,eye:'#503223'};
}
