'use strict';
const form = document.querySelector('form');
const result = document.querySelector('#result');
const fields = [...form.querySelectorAll('input')];
const fmt = n => n.toLocaleString('en-AU', {maximumFractionDigits:4});
const hrs = minutes => Math.floor(minutes/60)+'h '+minutes%60+'m';
const pretty = minutes => minutes<60 ? minutes+' min' : minutes%60===0 ? minutes/60+' h' : hrs(minutes);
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
    return [pretty(span-pause),((span-pause)%60 ? decimal(span-pause) : fmt(span-pause)+' minutes worked')+(end<start?' · Overnight shift':'')];
  },
  'weekly-timesheet'(...days) {
    const total=days.reduce((s,n)=>s+Math.round(n*100),0)/100;
    const daysWorked=days.filter(n=>n>0).length;
    const detail=total%1 ? pretty(Math.round(total*60))+((Math.round(total*100)%5) ? ' to the nearest minute' : ' worked this week') :
      daysWorked ? daysWorked+(daysWorked===1?' day':' days')+' · '+pretty(Math.round(total*60/daysWorked))+' daily average' : 'No hours entered';
    return [fmt(total)+' h',detail];
  },
  'break-coverage'(on,floor,length) {
    check(on && length,'Enter a team size and break length greater than zero.');
    check(floor<on,'Add cover to release at least one person for a break.');
    const wave=on-floor, rounds=Math.ceil(on/wave);
    return [pretty(rounds*length),rounds+' break '+(rounds===1?'wave':'waves')+' · Up to '+wave+' at once'];
  },
  'roster-hours'(days,count,staff,hours) {
    check(days*count*staff*hours,'Enter a positive number in each field.');
    return [fmt(days*count*staff*hours)+' staff hours',fmt(days*count*staff)+' individual shifts over '+days+(days===1?' day':' days')];
  },
  'shift-overlap'(a,b,c,d) {
    check(a!==b && c!==d,'Use two shifts shorter than 24 hours with distinct start and finish times.');
    const from=Math.max(a,c), to=Math.min(a+duration(a,b),c+duration(c,d));
    return to<from ? [pretty(from-to)+' gap','No shared handover time'] :
      to===from ? ['No overlap','One shift starts as the other finishes'] :
      [pretty(to-from)+' overlap',minutesOfDay(from)+' – '+minutesOfDay(to)+(to>=1440?' next day':'')];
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
    const pct=100*(flagged-done)/all;
    const share=pct>0 && pct<0.01 ? 'Under 0.01' : pct.toLocaleString('en-AU',{maximumFractionDigits:2});
    return [fmt(flagged-done)+' open',share+'% of shift records still need review'];
  },
  'mileage-log'(km,trips,extra) {
    check(km||!trips,'Enter the one-way distance for these return trips.');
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
  label.textContent='Copy result';
  fields.forEach(el=>el.removeAttribute('aria-invalid'));
  try {
    const values=fields.map(input=>{
      if(!input.validity.valid) input.setAttribute('aria-invalid','true');
      check(input.validity.valid,input.labels[0].textContent+' — '+input.validationMessage);
      return input.type==='time'?input.valueAsNumber/60000:input.valueAsNumber;
    });
    const [answer,note]=calculate[form.dataset.tool](...values);
    result.querySelector('strong').textContent=answer;
    result.querySelector('span').textContent=note;
    result.classList.remove('invalid');
    visual.innerHTML=breakdown(values);
    visual.hidden=false;
    copy.disabled=false;
  } catch(error) {
    if (!(error instanceof RangeError)) throw error;
    result.querySelector('strong').textContent='Check your figures';
    result.querySelector('span').textContent=error.message;
    result.classList.add('invalid');
    visual.hidden=true;
    copy.disabled=true;
  }
}
form.addEventListener('input',refresh);
form.addEventListener('reset',()=>setTimeout(refresh,0));
form.addEventListener('submit',e=>e.preventDefault());

// Each chart includes text values for readers who cannot distinguish the colours.
function breakdown(values){
  const [a,b,c,d,e,f]=values;
  const total=duration(a,b);
  const track=(start,width)=>'<div class="track"><div style="margin-left:'+start+'%;width:'+width+'%"></div></div>';
  const segments=(title,items)=>{
    const sum=items.reduce((s,item)=>s+item[1],0);
    const bars=items.map(([,v])=>'<div style="width:'+(sum?100*v/sum:0)+'%"></div>').join('');
    const labels=items.map(([name,,value])=>'<span>'+name+' <b>'+value+'</b></span>').join('');
    return '<h2>'+title+'</h2><div class="track">'+bars+'</div><div class="legend">'+labels+'</div>';
  };
  const rows=(title,items)=>{
    const max=Math.max(1,...items.map(r=>r[2]));
    return '<h2>'+title+'</h2>'+items.map(([name,start,end,label])=>
      '<div class="plot"><span>'+name+'</span>'+track(start/max*100,(end-start)/max*100)+'<b>'+label+'</b></div>').join('');
  };
  switch(form.dataset.tool){
    case 'shift-hours':
      return segments(minutesOfDay(a)+' – '+minutesOfDay(b)+(b<a?' next day':'')+' · '+hrs(total)+' on site',
        [['Work',total-c,hrs(total-c)],['Unpaid',c,c+' min']]);
    case 'weekly-timesheet':{
      const max=Math.max(...values,1);
      return '<h2>Hours by day</h2><div class="days">'+values.map((n,i)=>
        '<div><b>'+fmt(n)+'</b><div style="height:'+n/max*56+'px"></div>'+fields[i].labels[0].textContent+'</div>').join('')+'</div>';
    }
    case 'break-coverage':{
      const waves=Math.ceil(a/(a-b)), final=a-(waves-1)*(a-b);
      return segments(fmt(waves)+(waves===1?' rotation':' rotations')+' · '+fmt(final)+' in the final group',
        [['On the floor',b,fmt(b)],['On break',a-b,fmt(a-b)]]);
    }
    case 'roster-hours':
      return rows('Staff hours across the roster',[
        ['One shift',0,c*d,fmt(c*d)+' h'],['One day',0,b*c*d,fmt(b*c*d)+' h'],['Full week',0,a*b*c*d,fmt(a*b*c*d)+' h']]);
    case 'shift-overlap':{
      const start=Math.min(a,c);
      return rows('Handover timeline',[
        ['First',a-start,a-start+total,minutesOfDay(a)+' – '+minutesOfDay(b)+(b<a?' +1':'')],
        ['Second',c-start,c-start+duration(c,d),minutesOfDay(c)+' – '+minutesOfDay(d)+(d<c?' +1':'')]]);
    }
    case 'roster-capacity':
      return rows(fmt(a*b)+' h offered · '+fmt(c)+' h unavailable',
        [['Available',0,a*b-c,fmt(a*b-c)+' h'],['Needed',0,d,fmt(d)+' h']]);
    case 'time-converter':
      return segments('Fraction of the extra hour', [['Used',b,b+' min'],['To next hour',60-b,(60-b)+' min']]);
    case 'missed-clock-out':
      return segments('From '+minutesOfDay(a)+' · estimated duration',
        [['Work',60*b+c,hrs(60*b+c)],['Unpaid',d,d+' min']]);
    case 'attendance-review':
      return segments('Review progress · '+fmt(a)+' records',
        [['Unflagged',a-b,fmt(a-b)],['Resolved',c,fmt(c)],['Open',b-c,fmt(b-c)]]);
    case 'mileage-log':
      return segments('Weekly distance by trip type',
        [['Return trips',2*a*b,fmt(2*a*b)+' km'],['Extra',c,fmt(c)+' km']]);
    case 'kiosk-capacity':{
      const per=Math.floor(c*60/b), capacity=Math.ceil(a/per)*per;
      return segments(fmt(capacity)+' clock-ins possible in '+c+' min',
        [['Arrivals',a,fmt(a)],['Spare slots',capacity-a,fmt(capacity-a)]]);
    }
    case 'leave-cover':
      return rows('Cover for '+a+(a===1?' shift':' shifts'),
        [['Confirmed',0,c,fmt(c)+' h'],['Required',0,a*b,fmt(a*b)+' h']]);
    case 'multi-site':
      return rows('Positions covered · present / needed',[[a,b],[c,d],[e,f]].map(([need,here],i)=>
        ['Site '+'ABC'[i],0,need?Math.min(here/need,1):0,fmt(here)+' / '+fmt(need)]));
  }
}

const visual=document.querySelector('#visual');
const copy=document.querySelector('#copy');
const label=copy.querySelector('span');
let copyTimer;
copy.addEventListener('click',async()=>{
  const summary=[document.querySelector('h1').textContent,
    ...fields.map(el=>el.labels[0].textContent+' — '+el.value),
    result.querySelector('strong').textContent+' · '+result.querySelector('span').textContent].join('\n');
  try{
    await navigator.clipboard.writeText(summary);
    label.textContent='Copied';
  }catch{
    const range=document.createRange();
    range.selectNodeContents(result);
    const selection=window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    label.textContent='Selected · copy manually';
  }
  clearTimeout(copyTimer);
  copyTimer=setTimeout(()=>{label.textContent='Copy result'},2400);
});
document.querySelector('#try').addEventListener('click',()=>{
  const example=JSON.parse(form.dataset.example);
  fields.forEach((input,i)=>input.value=example[i]);
  refresh();
  form.scrollIntoView({block:'center'});
  fields[0].focus({preventScroll:true});
});
refresh();
