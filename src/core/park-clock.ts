import { frameTicks, type Speed } from './game.ts';

/** A slow GPU can hold up animation frames while the main thread is
 * free. A late-frame wakeup and the renderer share one time cursor.
 * Neither can spend an interval already used by the other. */
export class ParkClock {
  private at=0;
  private ticks=0;
  get alpha(){return Math.min(1,this.ticks);}
  reset(now:number,fresh=false){
    this.at=now;
    if(fresh)this.ticks=0;
  }
  advance(now:number,speed:Speed,backup:boolean,step:()=>void,overBudget:()=>boolean){
    const gap=now-this.at;
    if(!speed||gap<=0||backup&&gap<(speed===1?75:36))return;
    this.at=now;
    this.ticks+=frameTicks(gap/1000,speed);
    while(this.ticks>=1){
      this.ticks-=1;
      step();
      if(overBudget()){this.ticks=Math.min(this.ticks,1);break;}
    }
  }
}
