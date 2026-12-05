import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import {existsSync,mkdirSync} from 'node:fs';
const server=process.env.GROVE_PREVIEW ? null : await createServer({server:{host:'127.0.0.1',port:0}});
let browser;
try{
 await server?.listen();
 const origin=process.env.GROVE_PREVIEW || 'http://127.0.0.1:'+server.httpServer.address().port;
 const executablePath=[process.env.PAPER_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/chromium'].find(p=>p&&existsSync(p));
 browser=await chromium.launch({executablePath});
 const page=await browser.newPage({viewport:{width:1920,height:1080}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
 mkdirSync('report/painted',{recursive:true});
 for(const view of ['main','rotate','close','stream','board','garden','house']){
  await page.goto(origin+'/?style=painted&capture=1&view='+view);
  await page.waitForSelector('html[data-grove=ready]');
  await page.screenshot({path:'report/painted/'+view+'.jpg',quality:91});
 }
 await page.keyboard.down('ArrowUp');
 try { await page.waitForFunction(()=>window.__grovePosition()[2]<1); }
 finally { await page.keyboard.up('ArrowUp'); }
 if(errors.length)throw Error(errors.join('\n'));
}finally{await browser?.close();await server?.close();}
