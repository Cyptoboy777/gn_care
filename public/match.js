/* On-device content-based recommender. Fit inverse document frequencies on
   the loaded catalog and use cosine similarity to the shopper and saved items.
   Commissions and retailer IDs never enter scoring. */
(function(root){
  'use strict';
  function model(catalog){
    const df=new Map();
    function tokens(p){
      return [...new Set([...(p.skin||[]).map(x=>'skin:'+x), 'brand:'+p.brand,
        ...(p.actives||[]).map(x=>'active:'+x), ...(p.sens?['sensitive']:[])])];
    }
    for(const p of catalog)for(const t of tokens(p))df.set(t,(df.get(t)||0)+1);
    function vector(keys){
      const m=new Map();
      for(const t of keys)if(df.has(t))m.set(t,Math.log((1+catalog.length)/(1+df.get(t)))+1);
      const length=Math.hypot(...m.values())||1;
      m.forEach((v,k)=>m.set(k,v/length));
      return m;
    }
    const data=new Map(catalog.map(p=>[p.id,vector(tokens(p))]));
    function similarity(a,b){
      let dot=0;
      a.forEach((v,k)=>{dot+=v*(b.get(k)||0)});
      return dot;
    }
    return function rank(opts,helpers){
      const saved=catalog.filter(p=>opts.saved.includes(p.id));
      const target=vector(['skin:'+opts.type,...(opts.sens?['sensitive']:[])]);
      function score(p){
        const v=data.get(p.id);
        const neighbors=saved.map(x=>similarity(v,data.get(x.id))).sort((a,b)=>b-a).slice(0,3);
        const affinity=neighbors.reduce((s,x)=>s+x,0)/(neighbors.length||1);
        const match=helpers.CONCERNS.some(c=>opts.concerns.includes(c.id)&&c.test(p));
        return similarity(target,v)+affinity*.55+(match?.45:0)+(opts.sens&&p.sens?1:0);
      }
      return score;
    };
  }
  function recommend(catalog,opts,h){
    const score=model(catalog)(opts,h);
    const cost=p=>h.isFresh(p)?p.fkPrice:p.price;
    const groups=h.CORE.map(cat=>{
      const have=!!opts.have[cat];
      const alts=catalog.filter(p=>p.cat===cat&&p.skin.includes(opts.type)&&cost(p)>0)
        .filter(p=>!opts.sens||p.sens)
        .sort((a,b)=>score(b)-score(a)||cost(a)-cost(b));
      const fixed=alts.find(p=>p.id===opts.swaps[cat]);
      return {cat,have,alts,manual:!!fixed,choices:have||!alts.length?[null]:fixed?[fixed]:alts};
    });
    // Only three categories. Consider all valid bundles so a local swap
    // cannot crowd a better overall combination out of the budget.
    let best=null,min=Infinity;
    function visit(i,chosen,total,value){
      if(i===groups.length){
        const over=opts.budget>0?Math.max(0,total-opts.budget):0;
        min=Math.min(min,total);
        if(!best||over<best.over||(over===best.over&&(value>best.value||(value===best.value&&total<best.total))))
          best={chosen,total,over,value};
        return;
      }
      for(const p of groups[i].choices)visit(i+1,chosen.concat(p),total+(p?cost(p):0),value+(p?score(p):0));
    }
    visit(0,[],0,0);
    return {items:groups.map((g,i)=>({...g,item:best.chosen[i]})),total:best.total,min,fits:!best.over,approx:true};
  }
  if(typeof module!=='undefined')module.exports=recommend;
  else root.GNMatch=recommend;
})(globalThis);
