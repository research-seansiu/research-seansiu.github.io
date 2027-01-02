import {sample,sole} from '../assets/foot-load.js?v=2';

// Time is in hundredths of a second. All views use the same pose, including
// when the visitor scrubs backwards through the merge.
export const stops=[0,345,890,1280,1600];
const [heel,front,toe]=sole;
const travel=toe[0]-heel[0];
const centered=(front[0]-heel[0])/(2*travel);
const nearToe=.95;
function ease(t,start,end){
  const u=Math.min(1,Math.max(0,(t-start)/(end-start)));
  return u*u*(3-2*u);
}

export function poseAt(t) {
  const merge=ease(t,560,705);
  const combined=merge===1;
  const emerge=ease(t,745,850);
  const crossing=ease(t,905,1240);
  const progress=.16*emerge+.84*crossing;
  const landed=progress===1;
  const location=nearToe+(centered-nearToe)*(1-ease(t,0,155)+ease(t,345,480)-ease(t,1310,1510));
  const state=sample(location,combined);
  // Keep identities in the order [1 or V, 2, 3, 4] for the whole sequence.
  // The front pair never moves. Only a force-free marker can travel.
  if(combined) {
    const [rear,a,last,b]=state.shares;
    state.shares=[rear,a,b,last];
    if(!landed) state.inTransit=3;
  }
  const z=heel[1]*(1-merge);
  state.sites=[[heel[0],z],sole[1],sole[3],[heel[0]+travel*progress,-z]];
  state.tracked=3;
  const chapter=t<stops[1]?0:t<stops[2]?1:t<stops[3]?2:3;
  return {state,chapter,merge,emerge,progress,combined,landed};
}
