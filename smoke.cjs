const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE||undefined,args:['--no-sandbox']});
 try{for(const width of [320,390,768,1440]){
  const p=await b.newPage({viewport:{width,height:900},acceptDownloads:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
  assert.equal(await p.locator('#net').textContent(),'$8.92M');
  assert.equal(await p.locator('#rate').textContent(),'29.84%');
  const comparison=await p.locator('#promotion-note').textContent();
  assert.match(comparison,/864 common cells/);
  await p.getByRole('radio',{name:'+7 days'}).check();
  assert.equal(await p.locator('#net').textContent(),'$9.27M');
  await p.getByLabel('Channel',{exact:true}).selectOption('2');
  assert.notEqual(await p.locator('#net').textContent(),'$9.27M');
  const v=await p.locator('#net').textContent();
  await p.getByLabel('Category',{exact:true}).selectOption('1');
  assert.notEqual(await p.locator('#net').textContent(),v);
  assert.equal(await p.locator('#promotion-note').textContent(),comparison);
  await p.getByRole('button',{name:/Cost recovery/}).press('Enter');
  assert.match(await p.locator('#driver-note').textContent(),/recovered inventory value/);
  const [dl]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Export bridge CSV'}).click()]);
  const rows=fs.readFileSync(await dl.path(),'utf8').trim().split(/\r?\n/).map(x=>x.split(','));
  assert.deepEqual(rows.slice(0,2),[['scope','Marketplace / Apparel'],['cutoff_days','7']]);
  assert.equal(rows.slice(2,-1).reduce((a,[,n])=>a+Number(n),0),Number(rows[10][1]));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow '+width);
  assert.deepEqual(errors,[]);
  if(width===1440){await p.reload();await p.screenshot({path:'/tmp/sales-margin-desktop.png',fullPage:true})}
  await p.close();console.log('PASS viewport '+width);
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
