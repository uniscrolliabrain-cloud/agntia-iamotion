import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createServer} from 'vite';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_ENTRY).href);
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:4179,strictPort:true},logLevel:'error'});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:800,height:600},reducedMotion:'no-preference'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4179/lab/conversation-browser-fixture.html');
 await page.evaluate(async()=>{
  const {createConversationBrowserAdapter}=await import('/src/factory/graphics/conversation/index.ts');
  const root=document.querySelector('#root'),slot=document.querySelector('#slot');
  window.rafCount=0;const native=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=f=>native(t=>{window.rafCount++;f(t);});
  window.adapter=createConversationBrowserAdapter(root);
  window.input={version:1,family:'editorial',slots:[{id:'a',role:'heading',depth:0}],budgetMs:350,reducedMotion:false};
  if(!window.adapter.admit('scene',1,window.input,new Map([['a',slot]])))throw Error('admission failed');
 });
 const read=()=>page.evaluate(()=>{const s=document.querySelector('#slot'),text=document.querySelector('#semantic'),orn=document.querySelector('#ornament'),input=document.querySelector('#focus');return {progress:s.style.getPropertyValue('--ag-conversation-ornamental-opacity'),opacity:getComputedStyle(text).opacity,visibility:getComputedStyle(text).visibility,ornamentOpacity:Number(getComputedStyle(orn).opacity),text:text.textContent,focus:document.activeElement===input,draft:input.value,selection:[input.selectionStart,input.selectionEnd],raf:window.rafCount};});
 await page.waitForFunction(()=>document.querySelector('#slot').style.getPropertyValue('--ag-conversation-ornamental-opacity')==='1');
 await page.evaluate(()=>{const input=document.querySelector('#focus');input.focus({preventScroll:true});input.setSelectionRange(1,4);document.querySelector('#root').scrollTop=123;});
 await page.waitForFunction(()=>{const p=document.querySelector('#slot').style.getPropertyValue('--ag-conversation-ornamental-opacity');return p!==''&&Number(p)<.1;},{},{timeout:5000});
 await page.waitForTimeout(300);
 const discovered=await read();assert.equal(discovered.opacity,'1');assert.equal(discovered.visibility,'visible');assert.equal(discovered.text,'Texto semántico 👩🏽‍💻');assert.equal(discovered.focus,true);assert.equal(discovered.draft,'borrador');assert.deepEqual(discovered.selection,[1,4]);assert.ok(discovered.ornamentOpacity<1);
 await page.waitForTimeout(250);assert.equal((await read()).raf,discovered.raf,'idle RAF must stop');
 await page.evaluate(()=>{document.querySelector('#root').scrollTop=0;});
 await page.waitForFunction(()=>document.querySelector('#slot').style.getPropertyValue('--ag-conversation-ornamental-opacity')==='1');
 await page.evaluate(()=>{document.querySelector('#root').scrollTop=123;});
 await page.waitForFunction(()=>Number(document.querySelector('#slot').style.getPropertyValue('--ag-conversation-ornamental-opacity'))<.1);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.waitForFunction(()=>document.querySelector('#slot').style.getPropertyValue('--ag-conversation-ornamental-opacity')==='1');
 const reduced=await read();assert.equal(reduced.ornamentOpacity,1);assert.equal(reduced.opacity,'1');
 const cleanup=await page.evaluate(()=>{const a=window.adapter,s=document.querySelector('#slot');const stale=a.remove('scene',0);a.dispose();return {stale,styles:s.style.length};});
 assert.deepEqual(cleanup,{stale:false,styles:0});assert.deepEqual(errors,[]);
 console.log(JSON.stringify({gate:'chromium-conversation-smoke',status:'PASS',browser:browser.version(),assertions:['arrival settles','scroll discovery','reverse scroll','semantic text visible','focus/draft/selection preserved','idle RAF stops','reduced motion','stale generation and disposal'],fixtureOnly:true}));
}finally{await browser?.close();await server.close();}
