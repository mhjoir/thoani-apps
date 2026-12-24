
function p(n){return String(n).padStart(2,"0");}
function ls(ms){var d=new Date(ms);return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"T"+p(d.getHours())+":"+p(d.getMinutes());}
var H=36e5,now=Date.now(),last=now-7.5*H,log=[],st={};
for(var k=20;k>=0;k--){var t=last-k*24*H;log.push({o:30000+40*(20-k),t:ls(t)});}
var tp=log[log.length-1];
st["cars/c1"]={make:"كيا",model:"سيراتو",year:"2021",odoLog:log,odoNow:tp.o,odoAt:tp.t.slice(0,10)};
st["fills/f1"]={ts:ls(last-20*24*H),amount:100,odo:30000,price:2.33,type:91,pay:"card",carId:"c1"};
st["fills/f2"]={ts:ls(last-10*24*H),amount:100,odo:30400,price:2.33,type:91,pay:"card",carId:"c1"};
st["fills/f3"]={ts:ls(last-3*24*H),amount:100,odo:30680,price:2.33,type:91,pay:"card",carId:"c1"};
st["services/s2"]={ts:ls(last-2*24*H).slice(0,10),odo:30700,itemId:"air-filter",cost:60,carId:"c1"};st["services/s1"]={ts:ls(last-15*24*H).slice(0,10),odo:30200,itemId:"oil",cost:150,carId:"c1"};
localStorage.clear();
localStorage.setItem("fuelapp-db-v1",JSON.stringify(st));localStorage.setItem("fuel-cur-car","c1");
document.body.textContent="seeded "+tp.o+" at "+tp.t; setTimeout(function(){location.href="index.html";},500);
