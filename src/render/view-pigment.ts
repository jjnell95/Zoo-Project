import { PIGMENTS } from '../core/animal-colors.ts';

const when=(id:typeof PIGMENTS[number])=>'if(kind=='+PIGMENTS.indexOf(id)+')';

/** Work on unlit pigment, after printing the markings and before
 * lighting, fine hair, wetness and shadows. Preserve value differences
 * within the coat and keep eyes, noses and whiskers legible. */
export const PIGMENT = /* glsl */`
vec3 colorway(vec3 rgb, float choice){
  int kind=int(choice+.5);
  if(kind==0)return rgb;
  float y=dot(rgb,vec3(.27,.61,.12));
  float mid=smoothstep(.015,.07,y)*(1.-smoothstep(.54,.86,y));
  float warm=smoothstep(.018,.13,rgb.r-rgb.b);
  float dye=warm*mid;
  // Two shades of vermilion printed on the white koi stand for its two
  // kinds of markings. The darkest values are reserved for eyes and lips.
  ${when('sanke')} return mix(rgb,vec3(.019,.016,.027),warm*(1.-smoothstep(.58,.73,rgb.r)));
  ${when('bekko')} return mix(rgb,vec3(.014,.016,.025)+rgb*.031,smoothstep(.31,.49,rgb.r-rgb.g));
  ${when('ogon')} return mix(rgb,vec3(1.,.573,.037)*(.59+.41*max(rgb.r,y)),smoothstep(.18,.35,rgb.r));
  ${when('lacustrine')} {
    float skin=smoothstep(.046,.21,y)*(1.-smoothstep(.74,.97,y));
    return mix(rgb,vec3(.33,.269,.206)*(.32+y),skin);
  }
  ${when('goldenGill')} return mix(rgb,rgb*vec3(1.08,.75,.23),smoothstep(.094,.38,y));
  ${when('redSponge')} return mix(rgb,rgb*vec3(.86,.22,.58),dye);
  ${when('ivory')} {
    // Light hair, darker ears and mane, original dark stripes.
    return mix(rgb,vec3(1.,.935,.805)*min(1.,.28+1.46*y),
      warm*smoothstep(.009,.078,y)*(1.-smoothstep(.72,.94,y)));
  }
  ${when('melanistic')} {
    // Rosettes are still visible in the light on a black jaguar.
    float cover=smoothstep(.001,.049,y)*(1.-smoothstep(.72,.92,y));
    return mix(rgb,vec3(.022,.019,.021)+y*vec3(.088,.072,.062),cover);
  }
  ${when('silver')} return mix(rgb,vec3(.97,.99,1.07)*(.031+.53*y),dye);
  ${when('coal')} {
    // Preserve the amber iris and small cream marks below the muzzle.
    float hair=1.-smoothstep(.21,.39,rgb.r-rgb.g);
    return mix(rgb,vec3(1.,.95,.94)*(.014+.17*y),hair*smoothstep(.006,.08,y)*(1.-smoothstep(.54,.88,y)));
  }
  ${when('pale')} {
    float hair=1.-smoothstep(.21,.39,rgb.r-rgb.g);
    return mix(rgb,vec3(1.,.93,.83)*(.43+.68*y),hair*smoothstep(.018,.105,y));
  }
  ${when('blond')} return mix(rgb,vec3(1.,.72,.41)*min(.96,.185+2.6*y),smoothstep(.007,.056,y));
  ${when('cinnamon')} {
    float area=smoothstep(.006,.018,y)*(1.-smoothstep(.062,.21,y));
    return mix(rgb,vec3(1.,.33,.145)*(.14+y*6.),area);
  }
  ${when('chocolate')} return mix(rgb,vec3(.33,.106,.057)*y,smoothstep(.12,.46,y));
  ${when('fawn')} return mix(rgb,vec3(.98,.52,.195)*y,smoothstep(.11,.42,y));
  ${when('charcoal')} return mix(rgb,vec3(.122,.09,.084)*y,smoothstep(.11,.45,y));
  ${when('darkSpots')} return mix(rgb,rgb*vec3(.35,.41,.48),dye*(1.-smoothstep(.17,.41,y)));
  ${when('honey')} return mix(rgb,rgb*vec3(1.84,2.36,2.58),dye*(1.-smoothstep(.21,.46,y)));
  ${when('whiteBird')} {
    float blue=smoothstep(.025,.073,rgb.b);
    float plume=smoothstep(.008,.05,y+.06*blue);
    return mix(rgb,vec3(.995,.97,.91)*(.62+.49*y),plume);
  }
  ${when('amber')} return mix(rgb,rgb*vec3(.76,.51,.46),dye);
  ${when('slate')} return mix(rgb,vec3(1.03,.89,.79)*y*.78,dye);
  return rgb;
}
`;
