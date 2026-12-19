const assert=require('node:assert/strict');
const {products}=require('../public/catalog.json');
const h=require('../public/picks');
const match=require('../public/match');
const fs=require('node:fs'),vm=require('node:vm');
const win={};
vm.runInNewContext(fs.readFileSync('public/config.js','utf8').split('var vercelAnalyticsScript')[0],{window:win});
const cfg=win.GN_CONFIG;
const src=fs.readFileSync('public/app.js','utf8');
const helper=src.match(/function fkAff\(\).*$/m)[0];
const fk=vm.runInNewContext(helper+';fkAff()',{window:win,GN_CONFIG:cfg});
assert.ok(fk && cfg.AFFILIATE_TAG);
for(const p of products){
  assert.equal(new URL(h.buyURL(p,cfg.AFFILIATE_TAG)).searchParams.get('tag'),cfg.AFFILIATE_TAG);
  assert.equal(new URL(h.flipkartURL(p,fk)).searchParams.get('affid'),fk);
}
const base={swaps:{},have:{},saved:[],concerns:[],type:'Oily',budget:1500};
let n=0;
for(const type of ['Dry','Normal','Oily','Combination'])for(const sens of [true,false])for(const budget of [0,300,1000,1500,2500,8000]){
 const r=match(products,{...base,type,sens,budget},h);
 let price=0;
 for(const {item:p} of r.items){
   if(!p){assert.ok(sens);continue}
   assert.ok(p.skin.includes(type));
   if(sens)assert.ok(p.sens);
   price+=h.isFresh(p)?p.fkPrice:p.price;
 }
 assert.equal(price,r.total);
 assert.equal(r.fits,!budget||price<=budget);
 if(!r.fits)assert.equal(price,r.min);
 n++;
}
assert.equal(match(products,{...base,have:{Cleanser:true}},h).items[0].item,null);
assert.equal(match(products,{...base,swaps:{Cleanser:'c5'}},h).items[0].item.id,'c5');
assert.ok(match(products,{...base,saved:['s8']},h).items.some(g=>g.item.id==='s8'));
console.log(n+' budget and skin profiles, shelf, swaps, saved preferences, '+products.length*2+' affiliate destinations passed');
