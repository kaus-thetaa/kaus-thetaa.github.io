// All visual modules share one browser animation callback.
const jobs=new Map();
let next=0,frame=0;
export function requestFrame(callback){const id=++next;jobs.set(id,callback);if(!frame)frame=requestAnimationFrame(tick);return id;}
export function cancelFrame(id){jobs.delete(id);}
function tick(time){frame=0;const pending=[...jobs.values()];jobs.clear();for(const callback of pending)callback(time);}
