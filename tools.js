'use strict';
const form = document.querySelector('form');
const result = document.querySelector('#result');
const fields = [...form.querySelectorAll('input')];
const fmt = n => n.toLocaleString('en-AU', {maximumFractionDigits:4});
const hrs = minutes => Math.floor(minutes/60)+'h '+minutes%60+'m';
const decimal = minutes => fmt(minutes/60)+' decimal hours';
const duration = (start,end) => (end-start+1440)%1440;
const minutesOfDay = n => (Math.floor(n/60)%24+'').padStart(2,'0')+':'+(n%60+'').padStart(2,'0');
function check(ok,message) {
  if (!ok) throw new RangeError(message);
}
function balance(n) {
  return n === 0 ? 'Fully covered' : fmt(Math.abs(n))+' h '+(n>0?'spare':'short');
}
const calculate = {
  'shift-hours'(start,end,pause) {
    const span=duration(start,end);
    check(span,'Choose different start and finish times for a shift under 24 hours.');
    check(span>pause,'The break must be shorter than the shift.');
    return [hrs(span-pause),decimal(span-pause)+(end<start?' · Overnight shift':'')];
  },
  'weekly-timesheet'(...days) {
    const total=days.reduce((s,n)=>s+Math.round(n*100),0)/100;
    return [fmt(total)+' h',hrs(Math.round(total*60))+' to the nearest minute'];
  },
  'break-coverage'(on,floor,length) {
    check(on && length,'Enter a team size and break length greater than zero.');
    check(floor<on,'Add cover to release at least one person for a break.');
    const wave=on-floor, rounds=Math.ceil(on/wave);
    return [hrs(rounds*length),rounds+' break '+(rounds===1?'wave':'waves')+' · Up to '+wave+' at once'];
  },
  'roster-hours'(days,count,staff,hours) {
    check(days*count*staff*hours,'Enter a positive number in each field.');
    return [fmt(days*count*staff*hours)+' staff hours',fmt(days*count*staff)+' individual shifts over '+days+(days===1?' day':' days')];
  },
  'shift-overlap'(a,b,c,d) {
    check(a!==b && c!==d,'Use two shifts shorter than 24 hours with distinct start and finish times.');
    const from=Math.max(a,c), to=Math.min(a+duration(a,b),c+duration(c,d));
    return to<from ? [hrs(from-to)+' gap','No shared handover time'] :
      to===from ? ['No overlap','One shift starts as the other finishes'] :
      [hrs(to-from)+' overlap',minutesOfDay(from)+' – '+minutesOfDay(to)+(to>=1440?' next day':'')];
  },
  'roster-capacity'(staff,hours,away,needed) {
    const available=staff*hours-away;
    check(available>=0,'Unavailable hours exceed the total offered.');
    return [balance(available-needed),fmt(available)+' h available · '+fmt(needed)+' h needed'];
  },
  'time-converter'(h,m) {
    return [fmt(h+m/60)+' h',fmt(h*60+m)+' minutes in total'];
  },
  'missed-clock-out'(start,h,m,pause) {
    const finish=start+h*60+m+pause;
    check(h+m,'Enter a worked duration greater than zero.');
    check(finish-start<1440,'Keep the shift including breaks under 24 hours.');
    return [minutesOfDay(finish), (finish>=1440?'Next day':'Same day')+' · '+hrs(finish-start)+' including breaks'];
  },
  'attendance-review'(all,flagged,done) {
    check(all,'Enter at least one record.');
    check(flagged<=all,'Flags cannot exceed total records.');
    check(done<=flagged,'Resolved records cannot exceed flagged records.');
    return [fmt(flagged-done)+' open',fmt(100*(flagged-done)/all)+'% of shift records still need review'];
  },
  'mileage-log'(km,trips,extra) {
    return [fmt(2*km*trips+extra)+' km',fmt(2*km*trips)+' km in return trips · '+fmt(extra)+' km extra'];
  },
  'kiosk-capacity'(staff,seconds,windowMins) {
    check(staff*seconds*windowMins,'Enter positive values for all three fields.');
    const capacity=Math.floor(windowMins*60/seconds);
    check(capacity,'Increase the arrival window to fit at least one person.');
    const count=Math.ceil(staff/capacity);
    return [fmt(count)+(count===1?' kiosk':' kiosks'),capacity+' per device in '+windowMins+' min · Minimum estimate'];
  },
  'leave-cover'(n,h,covered) {
    const total=n*h;
    return [balance(covered-total),fmt(total)+' h needed · '+fmt(covered)+' h confirmed'];
  },
  'multi-site'(a,b,c,d,e,f) {
    const diffs=[b-a,d-c,f-e];
    const open=diffs.reduce((s,v)=>s+Math.max(0,-v),0);
    return [open===0?'Fully covered':fmt(open)+' unfilled',diffs.map((n,i)=>'ABC'[i]+' '+(n===0?'covered':n>0?'+'+n:n)).join(' · ')];
  }
};
function refresh() {
  try {
    const values=fields.map(input=>{
      check(input.validity.valid,input.labels[0].textContent+' — '+input.validationMessage);
      return input.type==='time'?input.valueAsNumber/60000:input.valueAsNumber;
    });
    const [answer,note]=calculate[form.dataset.tool](...values);
    result.querySelector('strong').textContent=answer;
    result.querySelector('span').textContent=note;
    result.classList.remove('invalid');
  } catch(error) {
    if (!(error instanceof RangeError)) throw error;
    result.querySelector('strong').textContent='Check your figures';
    result.querySelector('span').textContent=error.message;
    result.classList.add('invalid');
  }
}
form.addEventListener('input',refresh);
form.addEventListener('reset',()=>setTimeout(refresh,0));
form.addEventListener('submit',e=>e.preventDefault());
refresh();
