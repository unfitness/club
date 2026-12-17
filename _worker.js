const DEF={phone1:'+998 71 200 16 16',phone2:'+998 50 103 00 44',address:'Ahmad Donish koʻchasi, 4/80',open:'06:00',close:'24:00',sunOpen:'09:00',sunClose:'23:00',
price:{e:{DAY:[550000,1320000,2475000,4200000],FULL:[750000,1800000,3100000,5400000]},a:{DAY:[350000,945000,1680000,3000000],FULL:[490000,1250000,2000000,3500000]}},trainers:null};
const clean=v=>String(v||'').replace(/[<>"'`\\$]/g,'').slice(0,200);
const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json','cache-control':'no-store'}});
const load=async env=>({...DEF,...(await env.DB.get('cfg','json')||{})});

function apply(h,c){
  const swap=(a,b)=>{h=h.split(a).join(b)};
  const week=`${clean(c.open)}–${clean(c.close)}`,sun=`${clean(c.sunOpen)}–${clean(c.sunClose)}`;
  swap('Du–Sha 06:00–24:00, yakshanba 09:00–23:00',`Du–Sha ${week}, yakshanba ${sun}`);
  swap('Пн–Сб 06:00–24:00, воскресенье 09:00–23:00',`Пн–Сб ${week}, воскресенье ${sun}`);
  swap('пн–сб 06:00–24:00, воскресенье 09:00–23:00',`пн–сб ${week}, воскресенье ${sun}`);
  swap('["Mo-Sa 06:00-24:00","Su 09:00-23:00"]',JSON.stringify([`Mo-Sa ${clean(c.open)}-${clean(c.close)}`,`Su ${clean(c.sunOpen)}-${clean(c.sunClose)}`]));
  for(const k of ['phone1','phone2']){
    const n=clean(c[k]),d=n.replace(/\D/g,''),old=DEF[k].replace(/\D/g,'');
    swap(DEF[k],n);swap('+'+old,'+'+d);swap('wa.me/'+old,'wa.me/'+d);
  }
  swap(DEF.address,clean(c.address));
  swap('350 000 soʻmdan',String(c.price.a.DAY[0]).replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' soʻmdan');
  h=h.replace(/var PRICE=\{.*?\};/,()=>'var PRICE='+JSON.stringify(c.price).replace(/</g,'\\u003c')+';');
  if(c.trainers){const t='<script>window.CFG_T='+JSON.stringify(c.trainers).replace(/</g,'\\u003c')+'</script>';h=h.replace('<head>',()=>'<head>'+t)}
  return h;
}

export default{async fetch(req,env){
  const u=new URL(req.url),p=u.pathname;
  if(p==='/api/lead'&&req.method==='POST'){
    const b=await req.json().catch(()=>null);
    if(!b||!b.name||!b.phone)return json({ok:false},400);
    const id=Date.now()+'-'+crypto.randomUUID().slice(0,6);
    await env.DB.put('lead:'+id,JSON.stringify({id,name:clean(b.name),phone:clean(b.phone),info:clean(b.program+' / '+b.plan),st:0}));
    return json({ok:true});
  }
  if(p.startsWith('/api/')){
    if(!env.ADMIN_PASSWORD||req.headers.get('x-key')!==encodeURIComponent(env.ADMIN_PASSWORD))return json({ok:false},401);
    if(p==='/api/cfg'){
      if(req.method==='PUT')await env.DB.put('cfg',await req.text());
      return json(await load(env));
    }
    if(p==='/api/leads'){
      if(req.method==='PUT'){const x=await req.json();await env.DB.put('lead:'+x.id,JSON.stringify(x))}
      if(req.method==='DELETE')await env.DB.delete('lead:'+u.searchParams.get('id'));
      if(req.method!=='GET')return json({ok:true});
      const {keys}=await env.DB.list({prefix:'lead:'});
      return json((await Promise.all(keys.map(k=>env.DB.get(k.name,'json')))).filter(Boolean).reverse());
    }
    return json({ok:false},404);
  }
  const res=await env.ASSETS.fetch(req);
  if(!env.DB||!(p==='/'||p==='/index.html')||!res.ok)return res;
  return new Response(apply(await res.text(),await load(env)),{headers:{'content-type':'text/html;charset=utf-8','cache-control':'no-store'}});
}};
