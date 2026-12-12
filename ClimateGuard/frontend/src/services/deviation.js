// A single poor fix or a short excursion near a junction should not trigger a new route.
export function deviationTracker(){
  let first=null, hits=0, last=-Infinity, retryAt=0;
  return (timestamp,accuracy,offset)=>{
    if(!Number.isFinite(timestamp) || timestamp<=last) return false;
    if(timestamp-last>15000) { first=null; hits=0; }
    last=timestamp;
    if(!Number.isFinite(accuracy)||accuracy>35||!Number.isFinite(offset)||
       offset<Math.max(75,accuracy*3)||timestamp<retryAt){
      first=null;hits=0;return false;
    }
    first??=timestamp;
    if(++hits<3 || timestamp-first<6000) return false;
    first=null;hits=0;retryAt=timestamp+45000;
    return true;
  };
}
