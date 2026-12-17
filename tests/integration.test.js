const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),http=require('http');
const {server,rooms}=require('../server.js');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const code=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];

async function client(backend,src=code,hostname='localhost'){
  const els={},calls=[],noop=()=>{};let es;
  const el=()=>({hidden:false,disabled:false,textContent:'',value:'',checked:true,style:{setProperty:noop},classList:{toggle:noop},parentElement:{},getContext:()=>null,addEventListener:noop,blur:noop});
  const get=k=>els[k]||(els[k]=el());get('scorecard').hidden=true;
  const s={module:{exports:{}},console,URL,URLSearchParams,AbortSignal,performance,setTimeout,requestAnimationFrame:noop,navigator:{},
    location:{search:'',href:'http://x/',hostname,origin:'http://'+hostname},history:{replaceState:noop},window:{addEventListener:noop},
    document:{readyState:'complete',getElementById:get,querySelectorAll:()=>[],addEventListener:noop,activeElement:el()},
    fetch:async(u,o)=>{calls.push([u,o.method,o.body]);return{ok:backend}},
    EventSource:function(){es=this}};
  vm.runInNewContext(src,s);await sleep(5);
  return{get,calls,game:s.module.exports,go:()=>get('go').onclick(),emit:m=>es.onmessage({data:JSON.stringify(m)})};
}

test('pendingStart keeps scorecard, ignores keys; watch adds no requests',async()=>{
  const c=await client(true);c.go();c.emit({t:'hello',id:1,room:'AAAAA'});
  c.get('scorecard').hidden=false;
  c.get('again').onclick();c.get('again').onclick();
  c.emit({t:'state',busy:true,players:[{id:2,name:'B',x:0,z:100,racing:true,time:null}]});
  c.game.key('ArrowLeft',true);
  assert.equal(c.get('scorecard').hidden,false);
  assert.equal(c.get('again').disabled,true);
  assert.equal(c.game.getState().mode,'lobby');
  assert.ok(!c.game.keys.ArrowLeft);
  assert.equal(c.calls.filter(x=>String(x[2]).includes('"start"')).length,1);
  const n=c.calls.length;c.get('watch').onclick();
  assert.equal(c.game.getState().watchId,2);
  assert.equal(c.calls.length,n);
  c.emit({t:'state',busy:false,players:[]});
  assert.equal(c.get('again').disabled,false);
  assert.equal(c.get('scorecard').hidden,false);
});

test('solo auto-detect and pause shifts race clock',async()=>{
  const c=await client(false);c.go();
  assert.equal(c.game.getState().mode,'race');
  const a=c.game.getState().raceStartAt;
  c.game.togglePause();await sleep(60);c.game.togglePause();
  assert.ok(c.game.getState().raceStartAt-a>=50);
});

test('backend order, plain URL detect, solo race again',async()=>{
  const v=await client(false,code,'app.vercel.app');
  const r=v.game.resolveBackend;
  assert.equal(r('?backend=https://q/',{hostname:'app.vercel.app'},'https://d'),'https://q');
  assert.equal(r('',{hostname:'app.vercel.app'},'https://d/'),'https://d');
  assert.equal(r('',{hostname:'app.vercel.app'},'https://<X>.onrender.com'),'');
  assert.equal(v.calls.length,0);
  v.go();v.get('again').onclick();
  assert.equal(v.game.getState().mode,'race');
  assert.equal(v.game.getState().pendingStart,false);
  assert.notEqual(v.get('again').textContent,'Waiting for room...');
  assert.equal(v.get('scorecard').hidden,true);
  const m=await client(true,code.replace("const DEFAULT_BACKEND='';","const DEFAULT_BACKEND='https://r.test';"),'app.vercel.app');
  assert.deepEqual(m.calls[0].slice(0,2),['https://r.test/events','HEAD']);
});

test('SSE disconnect integration',{timeout:40000},async()=>{
  await new Promise(r=>server.listen(0,r));
  const port=server.address().port;
  const open=name=>new Promise(res=>{const req=http.get(`http://127.0.0.1:${port}/events?room=TEST1&name=${name}`,r=>{
    const o={req,log:''};r.on('data',d=>{o.log+=d;const m=o.log.match(/"t":"hello","id":(\d+)/);if(m&&!o.id){o.id=+m[1];res(o)}})});});
  const post=b=>fetch(`http://127.0.0.1:${port}/`,{method:'POST',body:JSON.stringify({room:'TEST1',...b})});
  const a=await open('A'),b=await open('B');
  await post({id:a.id,t:'start'});
  await sleep(16000);
  const room=rooms.get('TEST1');
  console.log('heartbeat received:',a.log.includes(': ping'),'registered:',room.players.get(a.id).connected);
  assert.ok(a.log.includes(': ping'));assert.equal(room.players.get(a.id).connected,true);
  a.req.destroy();await sleep(100);
  console.log('after close eliminated:',room.players.get(a.id).eliminated,'busy:',room.busy);
  assert.equal(room.players.get(a.id).eliminated,true);assert.equal(room.busy,true);
  await post({id:b.id,t:'done',time:50,z:30000});
  console.log('after B done busy:',room.busy);
  assert.equal(room.busy,false);
  b.req.destroy();await sleep(100);server.closeAllConnections();server.close();
});

test('solo: no backend, mystery boxes, jump key and EMP slow bot', async () => {
  const c = await client(false); c.go();
  const st = c.game.getState();
  assert.equal(st.mode, 'race');
  assert.ok(st.items.filter(o => o.k === 'mystery').length >= 4);
  assert.ok(st.items.some(o => o.k === 'hurdle'));
  c.game.setState({ me: { x: 0, z: 100, v: 400, nitro: 50, emp: 1, slow: 0, invuln: 0, lives: 2, eliminated: false, score: 0, clean: 0, jump: 0, jumps: 1 }, bot: { ...st.bot, z: 0, slow: 0 } });
  c.game.key(' ' === ' ' ? 'jump' : '', true);
  assert.ok(c.game.getState().me.jump > 0);
  c.game.key('e', true);
  assert.ok(c.game.getState().bot.slow > 0);
});
