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
  assert.equal(await p.locator('#scenario-total').textContent(),'$2,662,097.39');
  const base=await p.locator('#margin').textContent();
  await p.getByRole('button',{name:'Test combined trade-offs'}).click();
  assert.equal(await p.locator('#refund-reduction').inputValue(),'15');
  assert.equal(await p.locator('#supplier-rebate').inputValue(),'3');
  assert.equal(await p.locator('#channel-fee').inputValue(),'150');
  assert.notEqual(await p.locator('#scenario-total').textContent(),'$2,662,097.39');
  assert.equal(await p.locator('#margin').textContent(),base);
  await p.locator('#channel-fee').press('End');
  assert.match(await p.locator('#fee-out').textContent(),/500 bps/);
  const [sd]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Export scenario CSV'}).click()]);
  const ss=Object.fromEntries(fs.readFileSync(await sd.path(),'utf8').trim().split(/\r?\n/).map(r=>r.split(',')));
  assert.equal(sd.suggestedFilename(),'sales-planning-scenario.csv');
  assert.equal(ss.input_additional_selling_fee_bps,'500');
  assert.equal(['observed_margin_cents','avoided_refunds_cents','foregone_recovery_cents','supplier_rebate_cents','additional_fee_cents']
   .reduce((a,k)=>a+Number(ss[k]),0),Number(ss.adjusted_contribution_cents));
  await p.getByRole('button',{name:'Reset assumptions'}).click();
  assert.equal(await p.locator('#scenario-total').textContent(),'$2,662,097.39');
  await p.getByRole('radio',{name:'+7 days'}).check();
  assert.equal(await p.locator('#net').textContent(),'$9.27M');
  await p.getByLabel('Channel',{exact:true}).selectOption('2');
  assert.notEqual(await p.locator('#net').textContent(),'$9.27M');
  const v=await p.locator('#net').textContent();
  await p.getByLabel('Category',{exact:true}).selectOption('1');
  assert.notEqual(await p.locator('#net').textContent(),v);
  assert.match(await p.locator('#scenario-scope').textContent(),/Marketplace \/ Apparel · \+7-day/);
  await p.locator('#refund-reduction').press('End');
  await p.locator('#supplier-rebate').press('End');
  assert.match(await p.locator('#refund-out').textContent(),/50%/);
  assert.match(await p.locator('#rebate-out').textContent(),/15%/);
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
